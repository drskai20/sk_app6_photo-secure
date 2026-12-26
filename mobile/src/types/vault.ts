export type PlanTier = "free" | "pro";

export type AutoLockMinutes = 1 | 2 | 5;

export type VaultItemKind = "photo" | "video" | "audio" | "document" | "note";

export interface VaultFolder {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: string;
}

export interface EncryptedItemMetadata {
  kind: VaultItemKind;
  originalName: string; // Stored only inside encrypted metadata blob
  mimeType: string;
  folderId: string | null;
  sortOrder: number;
  byteSize: number;
  durationSec?: number;
  createdAt: string;
}

export interface EncryptedItemRecord {
  id: string;
  /** Disk filename is always opaque UUID + .pvenc so Hide Filenames is enforced at rest */
  blobPath: string;
  ivBase64: string;
  metaIvBase64: string;
  metaCipherBase64: string;
  chunkCount: number;
  authTagHex: string;
  byteSize: number;
}

export interface VaultSlot {
  slotId: string;
  saltBase64: string;
  ivBase64: string;
  wrappedMasterKeyBase64: string;
  /** Opaque 16-byte tag; indistinguishable from random noise on unused slots */
  slotTagHex: string;
  iterations: number;
}

export interface VaultStoreManifest {
  version: "PVLT1";
  iterations: number;
  slotCount: number;
  slots: VaultSlot[];
  itemsBySlot: Record<string, EncryptedItemRecord[]>;
  foldersBySlot: Record<string, EncryptedItemMetadata[]>;
  /** Optional opaque 16-byte tag designating a duress vault; never stores plaintext pattern */
  duressSlotTagHex: string | null;
}

export interface DecryptedVaultItem {
  record: EncryptedItemRecord;
  meta: EncryptedItemMetadata;
}

export interface VaultSession {
  mode: "existing" | "created" | "empty-decoy";
  duressTriggered: boolean;
  slotId: string;
  slotTagHex: string;
  iterations: number;
  unlockedAt: number;
  items: DecryptedVaultItem[];
}

export interface AppSettings {
  autoLockMinutes: AutoLockMinutes;
  hideFilenames: boolean;
  backupEnabled: boolean; // On by default per product spec
  alternateIconId: "default" | "calculator" | "notes" | "minimal";
  planTier: PlanTier;
}

export interface BackupProgress {
  phase: "idle" | "encrypting" | "uploading" | "downloading" | "complete" | "error";
  completedBytes: number;
  totalBytes: number;
  message: string;
  lastSyncedAt?: string;
}

export interface TransferSession {
  role: "sender" | "receiver";
  state: "idle" | "advertising" | "discovering" | "pairing" | "transferring" | "done" | "error";
  pairingCode?: string;
  peerName?: string;
  progressPercent: number;
  error?: string;
}
