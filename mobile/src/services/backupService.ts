import type { BackupProgress } from "../types/vault";

/**
 * Encrypted cloud backup interface (on by default on Free & Pro).
 *
 * All files and manifests MUST be encrypted on-device before calling upload.
 * Cloud provider adapters:
 * - iOS: CloudKit private database / private iCloud container
 * - Android: Google Drive appDataFolder (or user-supplied S3/R2 bucket)
 */
export interface CloudBackupAdapter {
  provider: "icloud" | "google-drive-appdata" | "s3-compatible";
  isAvailable(): Promise<boolean>;
  backupEncryptedVault(
    slotId: string,
    onProgress: (progress: BackupProgress) => void
  ): Promise<BackupProgress>;
  restoreEncryptedVault(
    recoveryToken: string,
    onProgress: (progress: BackupProgress) => void
  ): Promise<BackupProgress>;
}

export function createStubBackupAdapter(
  provider: CloudBackupAdapter["provider"]
): CloudBackupAdapter {
  return {
    provider,
    async isAvailable() {
      return false; // Enabled in Phase 3 native plugin integration
    },
    async backupEncryptedVault(_slotId, onProgress) {
      const done: BackupProgress = {
        phase: "complete",
        completedBytes: 0,
        totalBytes: 0,
        message: `Scaffold stub (${provider}): wire native CloudKit / Drive AppData adapter in Phase 3.`,
        lastSyncedAt: new Date().toISOString(),
      };
      onProgress(done);
      return done;
    },
    async restoreEncryptedVault(_recoveryToken, onProgress) {
      const status: BackupProgress = {
        phase: "idle",
        completedBytes: 0,
        totalBytes: 0,
        message: `Restore requires native ${provider} adapter + recovery token.`,
      };
      onProgress(status);
      return status;
    },
  };
}
