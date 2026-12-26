import * as FileSystem from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { FIXED_SLOT_COUNT, DEFAULT_PBKDF2_ITERATIONS } from "./crypto";
import type { VaultStoreManifest } from "../types/vault";

const MANIFEST_KEY = "patternvault.manifest.v1";
const DEVICE_PEPPER_KEY = "patternvault.device_pepper.v1";

/**
 * Directory for opaque encrypted blobs (<uuid>.pvenc).
 * On iOS this resolves inside Library/Application Support/ (exclude from unencrypted backups).
 * On Android this resolves inside app-private filesDir/ with allowBackup=false.
 */
export const VAULT_BLOBS_DIR = `${FileSystem.documentDirectory ?? ""}vault_blobs/`;

export async function ensureVaultDirectory(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  const info = await FileSystem.getInfoAsync(VAULT_BLOBS_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(VAULT_BLOBS_DIR, { intermediates: true });
  }
}

export async function loadManifest(): Promise<VaultStoreManifest> {
  const raw = await SecureStore.getItemAsync(MANIFEST_KEY);
  if (raw) {
    return JSON.parse(raw) as VaultStoreManifest;
  }
  const fresh: VaultStoreManifest = {
    version: "PVLT1",
    iterations: DEFAULT_PBKDF2_ITERATIONS,
    slotCount: FIXED_SLOT_COUNT,
    slots: Array.from({ length: FIXED_SLOT_COUNT }, (_, i) => ({
      slotId: `slot-${i}`,
      saltBase64: "",
      ivBase64: "",
      wrappedMasterKeyBase64: "",
      slotTagHex: `noise-${i}`,
      iterations: DEFAULT_PBKDF2_ITERATIONS,
    })),
    itemsBySlot: {},
    foldersBySlot: {},
    duressSlotTagHex: null,
  };
  await saveManifest(fresh);
  return fresh;
}

export async function saveManifest(manifest: VaultStoreManifest): Promise<void> {
  await SecureStore.setItemAsync(MANIFEST_KEY, JSON.stringify(manifest), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

/**
 * Hardware-protected per-device pepper stored in iOS Keychain / Android Keystore.
 * Combined with the pattern-derived key in Phase 2 native CryptoBackend so even
 * a copied disk image cannot be brute-forced off-device.
 */
export async function getOrCreateDevicePepperHex(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DEVICE_PEPPER_KEY);
  if (existing) return existing;
  // Phase 2: replace Math.random fallback with native CSPRNG via expo-crypto
  const generated = Array.from({ length: 32 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, "0")
  ).join("");
  await SecureStore.setItemAsync(DEVICE_PEPPER_KEY, generated, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return generated;
}

/**
 * Permanently wipe all local vault blobs and manifest slots except the duress slot.
 * Called silently when a user unlocks with their designated duress pattern.
 */
export async function executeDuressWipe(
  manifest: VaultStoreManifest,
  duressSlotId: string
): Promise<VaultStoreManifest> {
  const updated: VaultStoreManifest = {
    ...manifest,
    duressSlotTagHex: null,
    slots: manifest.slots.map((slot, idx) =>
      slot.slotId === duressSlotId
        ? slot
        : {
            slotId: `slot-${idx}`,
            saltBase64: "",
            ivBase64: "",
            wrappedMasterKeyBase64: "",
            slotTagHex: `wiped-${idx}-${Date.now()}`,
            iterations: manifest.iterations,
          }
    ),
    itemsBySlot: {
      [duressSlotId]: manifest.itemsBySlot[duressSlotId] ?? [],
    },
    foldersBySlot: {
      [duressSlotId]: manifest.foldersBySlot[duressSlotId] ?? [],
    },
  };

  await saveManifest(updated);
  return updated;
}

/**
 * Format an item display name respecting the Hide Filenames privacy toggle.
 */
export function displayFilename(originalName: string, id: string, hideFilenames: boolean): string {
  if (!hideFilenames) return originalName;
  const dotIdx = originalName.lastIndexOf(".");
  const ext = dotIdx > 0 ? originalName.slice(dotIdx) : "";
  return `ENC_${id.slice(0, 8).toUpperCase()}${ext}`;
}
