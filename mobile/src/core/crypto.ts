/**
 * Platform-agnostic cryptographic contract for PatternVault Mobile.
 *
 * Production native binding targets:
 * - iOS: Apple CryptoKit (AES.GCM) + CommonCrypto PBKDF2-SHA256 + Secure Enclave wrap
 * - Android: javax.crypto AES/GCM/NoPadding + PBKDF2WithHmacSHA256 + Android Keystore
 *
 * Pattern serialization & entropy helpers are ready to use directly across
 * iOS and Android UI layers; native AEAD primitives plug into CryptoBackend.
 */

export const DEFAULT_PBKDF2_ITERATIONS = 600_000;
export const CHUNK_SIZE_BYTES = 4 * 1024 * 1024; // 4 MiB streaming chunks for large videos
export const FIXED_SLOT_COUNT = 6;

export interface CryptoBackend {
  name: string;
  randomBytes(length: number): Promise<Uint8Array>;
  pbkdf2Sha256(password: string, salt: Uint8Array, iterations: number, keyBytes: number): Promise<Uint8Array>;
  aesGcmEncrypt(key: Uint8Array, iv: Uint8Array, plaintext: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  aesGcmDecrypt(key: Uint8Array, iv: Uint8Array, ciphertextWithTag: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  sha256Hex(input: Uint8Array): Promise<string>;
}

/**
 * Normalize a 5x5 pattern into a canonical domain-separated string.
 */
export function serializePattern(pattern: number[]): string {
  if (pattern.length < 4) {
    throw new Error("Pattern must connect at least 4 nodes.");
  }
  const seen = new Set<number>();
  for (const idx of pattern) {
    if (!Number.isInteger(idx) || idx < 0 || idx > 24 || seen.has(idx)) {
      throw new Error(`Invalid pattern node: ${idx}`);
    }
    seen.add(idx);
  }
  return `PVLT1:grid5x5:${pattern.join("-")}`;
}

/**
 * Heuristic entropy estimate (bits) displayed while drawing a pattern.
 */
export function estimatePatternEntropyBits(pattern: number[]): number {
  if (pattern.length < 2) return 0;
  let bits = Math.log2(25);
  for (let i = 1; i < pattern.length; i++) {
    bits += Math.log2(Math.max(1, 25 - i));
  }
  return Math.round(bits * 10) / 10;
}

/**
 * Build Additional Authenticated Data (AAD) binding ciphertext to its vault slot and item ID
 * so encrypted blobs cannot be silently swapped across vaults or records.
 */
export function buildItemAad(slotId: string, itemId: string, chunkIndex?: number): string {
  return chunkIndex === undefined
    ? `PVLT1:item:${slotId}:${itemId}`
    : `PVLT1:item:${slotId}:${itemId}:chunk:${chunkIndex}`;
}

/**
 * Derive a deterministic per-chunk 12-byte nonce from a random base IV and chunk index.
 * Avoids IV reuse across 4 MiB chunks of large encrypted videos.
 */
export function deriveChunkIv(baseIv: Uint8Array, chunkIndex: number): Uint8Array {
  if (baseIv.length !== 12) {
    throw new Error("AES-GCM base IV must be exactly 12 bytes.");
  }
  const iv = new Uint8Array(baseIv);
  // XOR 32-bit big-endian chunk counter into the last 4 bytes
  const view = new DataView(iv.buffer);
  const current = view.getUint32(8, false);
  view.setUint32(8, (current ^ chunkIndex) >>> 0, false);
  return iv;
}

/**
 * Best-effort memory wipe for sensitive key byte buffers on Lock / Auto-Lock.
 */
export function zeroize(buffer: Uint8Array | null | undefined): void {
  if (buffer) {
    buffer.fill(0);
  }
}

/**
 * Placeholder JS-only digest for scaffold UI previews (never used for real secrets).
 * Replace with a native CryptoBackend in Phase 2 before shipping.
 */
export function previewSlotTag(pattern: number[]): string {
  const input = serializePattern(pattern);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}0000000000000000`;
}
