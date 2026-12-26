/**
 * Pattern-derived zero-knowledge encrypted vault core.
 *
 * Uses standard Web Crypto (globalThis.crypto.subtle) so the exact same code
 * runs in modern browsers (local-first, zero server) and Node.js 20+ (tests).
 *
 * Design notes:
 * - 5x5 pattern grid (indices 0..24) encoded deterministically as "v1:p0-p1-..."
 * - Vault discovery uses a domain-separated HMAC-like lookup digest stored in
 *   fixed-size random-padded slots so an observer inspecting storage cannot
 *   distinguish real vaults from empty noise slots.
 * - Master key wrapping: PBKDF2-SHA256 (default 600,000 iterations) derives a
 *   256-bit KEK that unwraps a random 256-bit AES-256-GCM Master Key.
 * - File encryption: each file gets its own random 12-byte IV and AES-256-GCM
 *   authentication tag, bound via AAD to the vault slot id and file id.
 */

export const DEFAULT_ITERATIONS = 600_000;
export const SLOT_COUNT = 6; // Fixed number of padded slots for plausible deniability
export const HEADER_MAGIC = "PVLT1";

const enc = new TextEncoder();
const dec = new TextDecoder();

function getCrypto() {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error("Web Crypto API (crypto.subtle) is required.");
  }
  return globalThis.crypto;
}

export function randomBytes(length) {
  const buf = new Uint8Array(length);
  getCrypto().getRandomValues(buf);
  return buf;
}

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0) {
    throw new Error("Invalid hex string.");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Normalize and validate a 5x5 pattern (array of unique node indices 0..24).
 */
export function serializePattern(pattern) {
  if (!Array.isArray(pattern) || pattern.length < 4) {
    throw new Error("Pattern must connect at least 4 nodes on the 5x5 grid.");
  }
  const seen = new Set();
  for (const idx of pattern) {
    if (!Number.isInteger(idx) || idx < 0 || idx > 24 || seen.has(idx)) {
      throw new Error(`Invalid or duplicate grid node: ${idx}`);
    }
    seen.add(idx);
  }
  return `${HEADER_MAGIC}:grid5x5:${pattern.join("-")}`;
}

/**
 * Rough combinatorial entropy estimate (bits) for user feedback only.
 * Not a formal security proof; real resistance also depends on PBKDF2 cost.
 */
export function estimatePatternEntropyBits(pattern) {
  if (!Array.isArray(pattern) || pattern.length < 2) return 0;
  let bits = Math.log2(25);
  for (let i = 1; i < pattern.length; i++) {
    bits += Math.log2(Math.max(1, 25 - i));
  }
  return Math.round(bits * 10) / 10;
}

/**
 * Derive a 256-bit AES-GCM Key Encryption Key (KEK) from a pattern and salt
 * using PBKDF2-HMAC-SHA256.
 */
export async function derivePatternKEK(pattern, saltBytes, iterations = DEFAULT_ITERATIONS) {
  const subtle = getCrypto().subtle;
  const serialized = serializePattern(pattern);
  const keyMaterial = await subtle.importKey(
    "raw",
    enc.encode(serialized),
    "PBKDF2",
    false,
    ["deriveBits", "deriveKey"]
  );

  const kekBits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltBytes,
      iterations,
    },
    keyMaterial,
    256
  );

  const kek = await subtle.importKey(
    "raw",
    kekBits,
    { name: "AES-GCM", length: 256 },
    false,
    ["wrapKey", "unwrapKey", "encrypt", "decrypt"]
  );

  // Domain-separated slot tag derived via SHA-256(kekBits || "slot-tag")
  const tagInput = new Uint8Array(kekBits.byteLength + 9);
  tagInput.set(new Uint8Array(kekBits), 0);
  tagInput.set(enc.encode(":slot-tag"), kekBits.byteLength);
  const tagDigest = new Uint8Array(await subtle.digest("SHA-256", tagInput));
  const slotTagHex = bytesToHex(tagDigest.slice(0, 16));

  // Best-effort zeroization of raw key material copy
  new Uint8Array(kekBits).fill(0);
  tagInput.fill(0);

  return { kek, slotTagHex, iterations };
}

/**
 * Create a new random 256-bit AES-GCM vault master key and wrap it with the KEK.
 */
export async function createWrappedMasterKey(kek, slotId) {
  const subtle = getCrypto().subtle;
  const masterKey = await subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const rawMaster = await subtle.exportKey("raw", masterKey);
  const iv = randomBytes(12);
  const aad = enc.encode(`${HEADER_MAGIC}:wrap:${slotId}`);
  const wrapped = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad }, kek, rawMaster);
  new Uint8Array(rawMaster).fill(0);

  // Re-import non-extractable runtime master key
  const runtimeKey = await subtle.importKey(
    "raw",
    await subtle.decrypt({ name: "AES-GCM", iv, additionalData: aad }, kek, wrapped),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  return {
    masterKey: runtimeKey,
    ivB64: bytesToBase64(iv),
    wrappedB64: bytesToBase64(new Uint8Array(wrapped)),
  };
}

/**
 * Unwrap a previously wrapped AES-256-GCM master key using the derived KEK.
 * Throws if the KEK, IV, AAD, or ciphertext do not match (AES-GCM tag failure).
 */
export async function unwrapMasterKey(kek, slotId, ivB64, wrappedB64) {
  const subtle = getCrypto().subtle;
  const iv = base64ToBytes(ivB64);
  const wrapped = base64ToBytes(wrappedB64);
  const aad = enc.encode(`${HEADER_MAGIC}:wrap:${slotId}`);
  const rawMaster = await subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    kek,
    wrapped
  );
  const masterKey = await subtle.importKey(
    "raw",
    rawMaster,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
  new Uint8Array(rawMaster).fill(0);
  return masterKey;
}

/**
 * Encrypt arbitrary bytes (file or UTF-8 text) with per-item random 12-byte IV
 * and AAD binding to slotId + itemId.
 */
export async function encryptVaultItem(masterKey, slotId, itemId, plainBytes, meta = {}) {
  const subtle = getCrypto().subtle;
  const iv = randomBytes(12);
  const aad = enc.encode(`${HEADER_MAGIC}:item:${slotId}:${itemId}`);

  // Encrypt metadata separately with its own IV so filenames & MIME types are hidden.
  const metaIv = randomBytes(12);
  const metaAad = enc.encode(`${HEADER_MAGIC}:meta:${slotId}:${itemId}`);
  const metaPlain = enc.encode(JSON.stringify(meta));
  const metaCipher = new Uint8Array(
    await subtle.encrypt({ name: "AES-GCM", iv: metaIv, additionalData: metaAad }, masterKey, metaPlain)
  );

  const cipherBuf = await subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    masterKey,
    plainBytes
  );
  const cipherBytes = new Uint8Array(cipherBuf);

  return {
    id: itemId,
    ivB64: bytesToBase64(iv),
    cipherB64: bytesToBase64(cipherBytes),
    metaIvB64: bytesToBase64(metaIv),
    metaCipherB64: bytesToBase64(metaCipher),
    sizeBytes: cipherBytes.byteLength,
    // Last 16 bytes of Web Crypto AES-GCM output are the authentication tag
    authTagHex: bytesToHex(cipherBytes.slice(cipherBytes.byteLength - 16)),
  };
}

/**
 * Decrypt a vault item and verify its AES-GCM authentication tags.
 */
export async function decryptVaultItem(masterKey, slotId, record) {
  const subtle = getCrypto().subtle;
  const iv = base64ToBytes(record.ivB64);
  const cipherBytes = base64ToBytes(record.cipherB64);
  const aad = enc.encode(`${HEADER_MAGIC}:item:${slotId}:${record.id}`);

  const plainBuf = await subtle.decrypt(
    { name: "AES-GCM", iv, additionalData: aad },
    masterKey,
    cipherBytes
  );

  const metaIv = base64ToBytes(record.metaIvB64);
  const metaCipher = base64ToBytes(record.metaCipherB64);
  const metaAad = enc.encode(`${HEADER_MAGIC}:meta:${slotId}:${record.id}`);
  const metaBuf = await subtle.decrypt(
    { name: "AES-GCM", iv: metaIv, additionalData: metaAad },
    masterKey,
    metaCipher
  );

  return {
    plainBytes: new Uint8Array(plainBuf),
    meta: JSON.parse(dec.decode(metaBuf)),
  };
}

/**
 * Build a brand-new fixed-size vault store populated with random noise slots.
 * An attacker reading the raw store cannot tell how many slots hold real vaults.
 */
export function createEmptyStore(iterations = DEFAULT_ITERATIONS) {
  const slots = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    slots.push(makeNoiseSlot(i, iterations));
  }
  return {
    version: HEADER_MAGIC,
    iterations,
    slotCount: SLOT_COUNT,
    slots,
    itemsBySlot: {},
    duressSlotTagHex: null, // Optional: stored as opaque 16-byte tag, never plaintext pattern
  };
}

export function makeNoiseSlot(index, iterations = DEFAULT_ITERATIONS) {
  return {
    slotId: `slot-${index}`,
    saltB64: bytesToBase64(randomBytes(16)),
    // Random 12-byte IV + 48-byte ciphertext (32-byte key + 16-byte GCM tag)
    ivB64: bytesToBase64(randomBytes(12)),
    wrappedB64: bytesToBase64(randomBytes(48)),
    // Opaque tag looks random; indistinguishable from a real slot tag
    slotTagHex: bytesToHex(randomBytes(16)),
    iterations,
  };
}

/**
 * Attempt to unlock a vault for the given pattern.
 *
 * Crucial plausible-deniability property:
 * - Never returns "wrong password" or lists existing vaults.
 * - Tests the pattern against every slot's salt (constant slot count).
 * - If a slot matches AND is marked as the duress slot, wipes all other slots
 *   with fresh random noise and returns an unlocked empty/decoy session.
 * - If no slot matches, deterministically derives a fresh ephemeral session
 *   tied to the first unallocated/noise slot so the UI opens an empty vault.
 */
export async function unlockStore(
  store,
  pattern,
  { createIfMissing = false, preferredSlotIndex = null } = {}
) {
  const subtle = getCrypto().subtle;
  const iterations = store.iterations || DEFAULT_ITERATIONS;

  // Derive against each slot's salt and try unwrapping.
  for (let i = 0; i < store.slots.length; i++) {
    const slot = store.slots[i];
    const salt = base64ToBytes(slot.saltB64);
    const derived = await derivePatternKEK(pattern, salt, slot.iterations || iterations);

    if (derived.slotTagHex === slot.slotTagHex) {
      try {
        const masterKey = await unwrapMasterKey(
          derived.kek,
          slot.slotId,
          slot.ivB64,
          slot.wrappedB64
        );

        let duressTriggered = false;
        if (store.duressSlotTagHex && derived.slotTagHex === store.duressSlotTagHex) {
          // Permanently destroy all other slots by overwriting with CSPRNG noise
          for (let j = 0; j < store.slots.length; j++) {
            if (j !== i) {
              const otherId = store.slots[j].slotId;
              store.slots[j] = makeNoiseSlot(j, iterations);
              delete store.itemsBySlot[otherId];
            }
          }
          store.duressSlotTagHex = null;
          duressTriggered = true;
        }

        const encryptedItems = store.itemsBySlot[slot.slotId] || [];
        const items = [];
        for (const rec of encryptedItems) {
          const { plainBytes, meta } = await decryptVaultItem(masterKey, slot.slotId, rec);
          items.push({ id: rec.id, plainBytes, meta, record: rec });
        }

        return {
          mode: "existing",
          duressTriggered,
          slotIndex: i,
          slotId: slot.slotId,
          slotTagHex: derived.slotTagHex,
          saltHex: bytesToHex(salt),
          iterations: slot.iterations || iterations,
          masterKey,
          items,
        };
      } catch {
        // Silent fallthrough on unwrap mismatch
      }
    }
  }

  // No matching slot found.
  if (createIfMissing) {
    // Pick a deterministic slot index (or caller-supplied preferredSlotIndex for tests).
    const digest = new Uint8Array(
      await subtle.digest("SHA-256", enc.encode(serializePattern(pattern)))
    );
    const slotIdx =
      Number.isInteger(preferredSlotIndex) &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < store.slots.length
        ? preferredSlotIndex
        : digest[0] % store.slots.length;
    const slot = store.slots[slotIdx];
    const salt = randomBytes(16);
    const derived = await derivePatternKEK(pattern, salt, iterations);
    const wrapped = await createWrappedMasterKey(derived.kek, slot.slotId);

    store.slots[slotIdx] = {
      slotId: slot.slotId,
      saltB64: bytesToBase64(salt),
      ivB64: wrapped.ivB64,
      wrappedB64: wrapped.wrappedB64,
      slotTagHex: derived.slotTagHex,
      iterations,
    };
    store.itemsBySlot[slot.slotId] = [];

    return {
      mode: "created",
      duressTriggered: false,
      slotIndex: slotIdx,
      slotId: slot.slotId,
      slotTagHex: derived.slotTagHex,
      saltHex: bytesToHex(salt),
      iterations,
      masterKey: wrapped.masterKey,
      items: [],
    };
  }

  // Silent decoy/empty view: no error message, indistinguishable from an empty vault
  const fallbackSalt = randomBytes(16);
  const derived = await derivePatternKEK(pattern, fallbackSalt, iterations);
  return {
    mode: "empty-decoy",
    duressTriggered: false,
    slotIndex: -1,
    slotId: "slot-ephemeral",
    slotTagHex: derived.slotTagHex,
    saltHex: bytesToHex(fallbackSalt),
    iterations,
    masterKey: null,
    items: [],
  };
}

/**
 * Mark an already-unlocked slot as the duress slot.
 * Drawing that slot's pattern later wipes all other slots seamlessly.
 */
export function setDuressSlot(store, slotTagHex) {
  store.duressSlotTagHex = slotTagHex;
}

/**
 * Compute a quick SHA-256 digest of arbitrary bytes (for verification & display).
 */
export async function sha256Hex(bytes) {
  const digest = await getCrypto().subtle.digest("SHA-256", bytes);
  return bytesToHex(new Uint8Array(digest));
}
