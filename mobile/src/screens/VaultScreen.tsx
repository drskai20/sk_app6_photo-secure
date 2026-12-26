import React from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { displayFilename } from "../core/storage";
import type { AppSettings, VaultSession } from "../types/vault";

interface VaultScreenProps {
  session: VaultSession;
  settings: AppSettings;
  onLock: () => void;
  onOpenSettings: () => void;
  onQuickAction: (action: "camera" | "import" | "folder" | "wifi" | "share") => void;
}

export function VaultScreen({
  session,
  settings,
  onLock,
  onOpenSettings,
  onQuickAction,
}: VaultScreenProps) {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>
            {session.mode === "empty-decoy" ? "Vault (Empty)" : "Vault Unlocked"}
          </Text>
          <Text style={styles.subtitle}>
            Slot {session.slotId} · Auto-Lock: {settings.autoLockMinutes}m ·{" "}
            {settings.planTier.toUpperCase()}
          </Text>
        </View>
        <View style={styles.headerBtns}>
          <TouchableOpacity style={styles.chipBtn} onPress={onOpenSettings}>
            <Text style={styles.chipText}>Settings</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.chipBtn, styles.lockBtn]} onPress={onLock}>
            <Text style={styles.chipText}>Lock</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={() => onQuickAction("camera")}>
          <Text style={styles.actionTitle}>Capture</Text>
          <Text style={styles.actionSub}>Photo / Video straight to vault</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => onQuickAction("import")}>
          <Text style={styles.actionTitle}>Import</Text>
          <Text style={styles.actionSub}>Photos, Files &amp; Subfolders</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => onQuickAction("folder")}>
          <Text style={styles.actionTitle}>New Folder</Text>
          <Text style={styles.actionSub}>Custom file order</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => onQuickAction("wifi")}>
          <Text style={styles.actionTitle}>Wi-Fi Move</Text>
          <Text style={styles.actionSub}>Direct phone-to-phone</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>
        Encrypted Items ({session.items.length})
        {settings.hideFilenames ? " · Filenames Hidden" : ""}
      </Text>

      <FlatList
        data={session.items}
        keyExtractor={(item) => item.record.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>This vault is empty</Text>
            <Text style={styles.emptySub}>
              Files added here are encrypted with AES-256-GCM (4 MiB chunked AEAD for large videos) and stored under opaque UUID names.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>
                {displayFilename(item.meta.originalName, item.record.id, settings.hideFilenames)}
              </Text>
              <Text style={styles.itemMeta}>
                {item.meta.kind.toUpperCase()} · {item.record.byteSize} B · tag{" "}
                {item.record.authTagHex.slice(0, 10)}…
              </Text>
            </View>
            <TouchableOpacity style={styles.chipBtn} onPress={() => onQuickAction("share")}>
              <Text style={styles.chipText}>Share</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0e14", paddingHorizontal: 18 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    marginBottom: 16,
  },
  title: { color: "#e6ecf5", fontSize: 20, fontWeight: "700" },
  subtitle: { color: "#8b9bb4", fontSize: 12, marginTop: 2 },
  headerBtns: { flexDirection: "row", gap: 8 },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: "#192233",
    borderWidth: 1,
    borderColor: "#29354d",
  },
  lockBtn: { borderColor: "#4f9cf9" },
  chipText: { color: "#e6ecf5", fontSize: 12, fontWeight: "600" },
  actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 18 },
  actionCard: {
    width: "48.4%",
    backgroundColor: "#121722",
    borderWidth: 1,
    borderColor: "#253046",
    borderRadius: 12,
    padding: 13,
  },
  actionTitle: { color: "#e6ecf5", fontSize: 14, fontWeight: "700" },
  actionSub: { color: "#8b9bb4", fontSize: 11, marginTop: 4 },
  sectionTitle: { color: "#9ecbff", fontSize: 13, fontWeight: "600", marginBottom: 10 },
  listContent: { gap: 10, paddingBottom: 24 },
  emptyCard: {
    backgroundColor: "#121722",
    borderWidth: 1,
    borderColor: "#253046",
    borderRadius: 12,
    padding: 18,
  },
  emptyTitle: { color: "#e6ecf5", fontSize: 15, fontWeight: "600" },
  emptySub: { color: "#8b9bb4", fontSize: 13, marginTop: 6, lineHeight: 19 },
  itemRow: {
    backgroundColor: "#121722",
    borderWidth: 1,
    borderColor: "#253046",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  itemName: { color: "#e6ecf5", fontSize: 14, fontWeight: "600" },
  itemMeta: { color: "#8b9bb4", fontSize: 11, marginTop: 3, fontFamily: "Courier" },
});
