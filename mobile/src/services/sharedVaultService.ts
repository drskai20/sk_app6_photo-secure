/**
 * Shared Vault envelope (create: Pro, open: Free).
 *
 * A shared vault is completely isolated from the owner's main vault:
 * - Generates a fresh random 256-bit shared vault master key.
 * - Wraps that key with a passphrase-derived KEK (PBKDF2-SHA256 / Argon2id).
 * - Owner shares the encrypted bundle + passphrase out-of-band.
 */
export interface SharedVaultEnvelope {
  version: "PVSHARE1";
  shareId: string;
  saltBase64: string;
  ivBase64: string;
  wrappedSharedKeyBase64: string;
  createdAt: string;
  itemCount: number;
}

export async function createSharedVaultStub(passphrase: string): Promise<SharedVaultEnvelope> {
  if (passphrase.trim().length < 8) {
    throw new Error("Shared vault passphrase must be at least 8 characters.");
  }
  return {
    version: "PVSHARE1",
    shareId: `share-${Date.now().toString(36)}`,
    saltBase64: "",
    ivBase64: "",
    wrappedSharedKeyBase64: "",
    createdAt: new Date().toISOString(),
    itemCount: 0,
  };
}
