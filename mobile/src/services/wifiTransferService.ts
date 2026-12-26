import type { TransferSession } from "../types/vault";

/**
 * Direct local Wi-Fi phone-to-phone transfer (no cloud required).
 *
 * Phase 3 native implementation plan:
 * - Discovery: iOS Bonjour (`NSBonjourServices`) / Android NSD (`NsdManager`)
 * - Pairing: 6-digit SAS code or QR code encoding ephemeral X25519 public key
 * - Transport: Direct TCP/WebSocket stream encrypted with ephemeral session key
 * - Streams raw `.pvenc` encrypted blobs directly to the target device
 */
export interface WifiTransferService {
  startSender(slotId: string, onUpdate: (s: TransferSession) => void): Promise<void>;
  startReceiver(onUpdate: (s: TransferSession) => void): Promise<void>;
  cancel(): Promise<void>;
}

export function createStubWifiTransferService(): WifiTransferService {
  return {
    async startSender(_slotId, onUpdate) {
      onUpdate({
        role: "sender",
        state: "advertising",
        pairingCode: "482-915",
        progressPercent: 0,
      });
    },
    async startReceiver(onUpdate) {
      onUpdate({
        role: "receiver",
        state: "discovering",
        progressPercent: 0,
      });
    },
    async cancel() {
      // Phase 3: close Bonjour/NSD socket & wipe ephemeral session key
    },
  };
}
