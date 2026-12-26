import assert from "node:assert/strict";
import {
  SLOT_COUNT,
  createEmptyStore,
  decryptVaultItem,
  encryptVaultItem,
  setDuressSlot,
  sha256Hex,
  unlockStore,
  bytesToBase64,
  base64ToBytes,
} from "./crypto-core.js";

const enc = new TextEncoder();
const dec = new TextDecoder();

// Use 100,000 iterations in the test runner so all tests finish quickly;
// crypto-core defaults to 600,000 for the app.
const TEST_ITERATIONS = 100_000;

async function run() {
  console.log("Running PatternVault cryptographic verification...\n");

  const store = createEmptyStore(TEST_ITERATIONS);
  assert.equal(store.slots.length, SLOT_COUNT, "Store must allocate fixed padded slots");

  const realPattern = [0, 1, 2, 7, 12, 17, 22];
  const decoyPattern = [4, 3, 8, 13, 18];
  const unknownPattern = [20, 21, 16, 11, 6, 1];

  // 1. Create real vault and store encrypted item
  const realVault = await unlockStore(store, realPattern, {
    createIfMissing: true,
    preferredSlotIndex: 0,
  });
  assert.equal(realVault.mode, "created");

  const secretText = "Top secret recovery code: 9F4A-72B1-C8E0";
  const secretBytes = enc.encode(secretText);
  const originalHash = await sha256Hex(secretBytes);
  const record = await encryptVaultItem(
    realVault.masterKey,
    realVault.slotId,
    "item-1",
    secretBytes,
    { kind: "note", name: "Recovery Code", mime: "text/plain" }
  );
  store.itemsBySlot[realVault.slotId].push(record);

  // Confirm ciphertext does not contain plaintext note or title
  assert.equal(
    dec.decode(base64ToBytes(record.cipherB64)).includes("9F4A-72B1-C8E0"),
    false,
    "Ciphertext must not expose plaintext body"
  );
  assert.equal(
    dec.decode(base64ToBytes(record.metaCipherB64)).includes("Recovery Code"),
    false,
    "Encrypted metadata must not expose note title"
  );
  console.log("✓ 1. Real vault created; plaintext & metadata hidden in AES-256-GCM ciphertext");

  // 2. Re-unlock real vault and verify exact decryption
  const reopened = await unlockStore(store, realPattern);
  assert.equal(reopened.mode, "existing");
  assert.equal(reopened.items.length, 1);
  assert.equal(await sha256Hex(reopened.items[0].plainBytes), originalHash);
  assert.equal(dec.decode(reopened.items[0].plainBytes), secretText);
  assert.equal(reopened.items[0].meta.name, "Recovery Code");
  console.log("✓ 2. Correct pattern unwraps master key & decrypts exact bytes + metadata");

  // 3. Wrong pattern silently opens an empty view (no error thrown)
  const wrongView = await unlockStore(store, unknownPattern, { createIfMissing: false });
  assert.equal(wrongView.mode, "empty-decoy");
  assert.equal(wrongView.items.length, 0);
  console.log("✓ 3. Wrong pattern silently returns empty decoy view (no wrong-password error)");

  // 4. Tampering with 1 byte of ciphertext fails AES-GCM authentication
  const tamperedRecord = { ...record };
  const tamperedBytes = base64ToBytes(record.cipherB64);
  tamperedBytes[0] ^= 0xff;
  tamperedRecord.cipherB64 = bytesToBase64(tamperedBytes);
  await assert.rejects(
    () => decryptVaultItem(reopened.masterKey, reopened.slotId, tamperedRecord),
    "AES-GCM must reject tampered ciphertext"
  );
  console.log("✓ 4. Single-byte ciphertext tamper rejected by AES-256-GCM auth tag");

  // 5. Create decoy vault, mark it as duress, trigger duress wipe
  const decoyVault = await unlockStore(store, decoyPattern, {
    createIfMissing: true,
    preferredSlotIndex: 3,
  });
  assert.equal(decoyVault.mode, "created");
  const decoyRec = await encryptVaultItem(
    decoyVault.masterKey,
    decoyVault.slotId,
    "decoy-1",
    enc.encode("Grocery list: milk, eggs, bread"),
    { kind: "note", name: "Shopping", mime: "text/plain" }
  );
  store.itemsBySlot[decoyVault.slotId].push(decoyRec);
  setDuressSlot(store, decoyVault.slotTagHex);

  const afterDuress = await unlockStore(store, decoyPattern);
  assert.equal(afterDuress.duressTriggered, true);
  assert.equal(afterDuress.items.length, 1);
  assert.equal(afterDuress.items[0].meta.name, "Shopping");

  // Real vault must now be unrecoverable (overwritten with random noise)
  const realAfterDuress = await unlockStore(store, realPattern, { createIfMissing: false });
  assert.equal(realAfterDuress.mode, "empty-decoy");
  assert.equal(realAfterDuress.items.length, 0);
  console.log("✓ 5. Duress pattern opens harmless vault and destroys real vault slots");

  console.log("\nAll 5 cryptographic verification checks passed.");
}

run().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
