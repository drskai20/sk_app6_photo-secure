import React, { useEffect, useRef, useState } from "react";
import { Alert, AppState, type AppStateStatus } from "react-native";
import { StatusBar } from "expo-status-bar";
import { DEFAULT_PBKDF2_ITERATIONS, previewSlotTag } from "./src/core/crypto";
import { LockScreen } from "./src/screens/LockScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { VaultScreen } from "./src/screens/VaultScreen";
import type { AppSettings, VaultSession } from "./src/types/vault";

type Screen = "lock" | "vault" | "settings";

export default function App() {
  const [screen, setScreen] = useState<Screen>("lock");
  const [session, setSession] = useState<VaultSession | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>(
    "Ready. Pattern stays on device."
  );
  const [settings, setSettings] = useState<AppSettings>({
    autoLockMinutes: 2,
    hideFilenames: false,
    backupEnabled: true,
    alternateIconId: "default",
    planTier: "free",
  });

  const backgroundedAtRef = useRef<number | null>(null);

  const lockVault = (reason = "Vault locked. In-memory key cleared.") => {
    setSession(null);
    setScreen("lock");
    setStatusMessage(reason);
  };

  // Enforce 1/2/5-minute Auto-Lock when app returns from background
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "background" || nextState === "inactive") {
        backgroundedAtRef.current = Date.now();
      } else if (nextState === "active" && backgroundedAtRef.current && session) {
        const elapsedMs = Date.now() - backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (elapsedMs >= settings.autoLockMinutes * 60_000) {
          lockVault(`Auto-locked after ${settings.autoLockMinutes} min in background.`);
        }
      }
    });
    return () => sub.remove();
  }, [session, settings.autoLockMinutes]);

  const handleUnlock = (pattern: number[]) => {
    const tag = previewSlotTag(pattern);
    setSession({
      mode: "existing",
      duressTriggered: false,
      slotId: `slot-${parseInt(tag.slice(0, 2), 16) % 6}`,
      slotTagHex: tag,
      iterations: DEFAULT_PBKDF2_ITERATIONS,
      unlockedAt: Date.now(),
      items: [],
    });
    setScreen("vault");
  };

  const handleQuickAction = (action: "camera" | "import" | "folder" | "wifi" | "share") => {
    const descriptions: Record<typeof action, string> = {
      camera: "Direct vault capture connects via expo-camera (never saves to Camera Roll).",
      import: "Recursive folder/file import connects via expo-image-picker & expo-document-picker.",
      folder: "Encrypted folder creation writes folder metadata inside the AES-GCM manifest.",
      wifi: "Direct Wi-Fi transfer uses Bonjour (iOS) / NSD (Android) + ephemeral X25519 pairing.",
      share: "Shared Vault creates an isolated passphrase-wrapped vault bundle (Pro to create, Free to open).",
    };
    Alert.alert("Scaffold Module Ready", descriptions[action]);
  };

  return (
    <>
      <StatusBar style="light" />
      {screen === "lock" && (
        <LockScreen onUnlock={handleUnlock} statusMessage={statusMessage} />
      )}
      {screen === "vault" && session && (
        <VaultScreen
          session={session}
          settings={settings}
          onLock={() => lockVault()}
          onOpenSettings={() => setScreen("settings")}
          onQuickAction={handleQuickAction}
        />
      )}
      {screen === "settings" && (
        <SettingsScreen
          settings={settings}
          onChange={setSettings}
          onBack={() => setScreen(session ? "vault" : "lock")}
          onArmDuress={() =>
            Alert.alert(
              "Duress Armed (Scaffold)",
              "In Phase 2 native storage, unlocking with this pattern wipes all other local slots seamlessly."
            )
          }
        />
      )}
    </>
  );
}
