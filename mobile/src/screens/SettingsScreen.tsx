import React from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  FREE_PLAN_LIMITS,
  PRO_PRICING_PLANS,
  canUseAlternateAppIcon,
  canUseDuressVault,
} from "../core/entitlements";
import type { AppSettings, AutoLockMinutes } from "../types/vault";

interface SettingsScreenProps {
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onBack: () => void;
  onArmDuress: () => void;
}

const AUTO_LOCK_OPTIONS: AutoLockMinutes[] = [1, 2, 5];

export function SettingsScreen({
  settings,
  onChange,
  onBack,
  onArmDuress,
}: SettingsScreenProps) {
  const duressGate = canUseDuressVault(settings.planTier);
  const iconGate = canUseAlternateAppIcon(settings.planTier);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings &amp; Security</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>Done</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Auto-Lock Timer</Text>
          <View style={styles.row}>
            {AUTO_LOCK_OPTIONS.map((mins) => (
              <TouchableOpacity
                key={mins}
                style={[
                  styles.segment,
                  settings.autoLockMinutes === mins && styles.segmentActive,
                ]}
                onPress={() => onChange({ ...settings, autoLockMinutes: mins })}
              >
                <Text
                  style={[
                    styles.segmentText,
                    settings.autoLockMinutes === mins && styles.segmentTextActive,
                  ]}
                >
                  {mins} min
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Hide Filenames</Text>
              <Text style={styles.sub}>Display opaque encrypted IDs instead of real filenames.</Text>
            </View>
            <Switch
              value={settings.hideFilenames}
              onValueChange={(v) => onChange({ ...settings, hideFilenames: v })}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Encrypted Cloud Backup</Text>
              <Text style={styles.sub}>
                On by default (Free &amp; Pro). iOS: iCloud · Android: Google Drive AppData.
              </Text>
            </View>
            <Switch
              value={settings.backupEnabled}
              onValueChange={(v) => onChange({ ...settings, backupEnabled: v })}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Duress Vault (Pro)</Text>
          <Text style={styles.sub}>
            {duressGate.allowed
              ? "Drawing this vault's pattern will wipe other local vault slots silently."
              : duressGate.reason}
          </Text>
          <TouchableOpacity
            style={[styles.dangerBtn, !duressGate.allowed && { opacity: 0.4 }]}
            disabled={!duressGate.allowed}
            onPress={onArmDuress}
          >
            <Text style={styles.dangerText}>Set Current Vault as Duress</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Alternate App Icons (Pro)</Text>
          <Text style={styles.sub}>
            {iconGate.allowed
              ? `Active icon: ${settings.alternateIconId}`
              : iconGate.reason}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Plan: {settings.planTier.toUpperCase()}</Text>
          <Text style={styles.sub}>
            Free: {FREE_PLAN_LIMITS.maxVaults} vaults, {FREE_PLAN_LIMITS.maxPhotosTotal} photos,{" "}
            {FREE_PLAN_LIMITS.maxVideosTotal} videos, encrypted backup included.
          </Text>
          <Text style={styles.sub}>
            Pro options: {PRO_PRICING_PLANS.map((p) => (p.trialDays ? `${p.label} (${p.trialDays}d trial)` : p.label)).join(" · ")}
          </Text>
          <TouchableOpacity
            style={styles.togglePlanBtn}
            onPress={() =>
              onChange({
                ...settings,
                planTier: settings.planTier === "free" ? "pro" : "free",
              })
            }
          >
            <Text style={styles.togglePlanText}>
              Demo Toggle → Switch to {settings.planTier === "free" ? "PRO" : "FREE"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
    marginBottom: 14,
  },
  title: { color: "#e6ecf5", fontSize: 20, fontWeight: "700" },
  backBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: "#4f9cf9",
    borderRadius: 9,
  },
  backText: { color: "#08111f", fontWeight: "700", fontSize: 13 },
  scroll: { gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: "#121722",
    borderWidth: 1,
    borderColor: "#253046",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  cardTitle: { color: "#e6ecf5", fontSize: 15, fontWeight: "600" },
  sub: { color: "#8b9bb4", fontSize: 12, lineHeight: 18 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", gap: 8 },
  segment: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: "#1a2335",
    borderWidth: 1,
    borderColor: "#2a3752",
    alignItems: "center",
  },
  segmentActive: { backgroundColor: "#4f9cf9", borderColor: "#6bb0ff" },
  segmentText: { color: "#c9d6e8", fontSize: 13, fontWeight: "600" },
  segmentTextActive: { color: "#08111f" },
  dangerBtn: {
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: "rgba(229,83,83,0.16)",
    borderWidth: 1,
    borderColor: "rgba(229,83,83,0.5)",
    alignItems: "center",
  },
  dangerText: { color: "#ff9c9c", fontWeight: "600", fontSize: 13 },
  togglePlanBtn: {
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 9,
    backgroundColor: "#1d273b",
    borderWidth: 1,
    borderColor: "#394a6b",
    alignItems: "center",
  },
  togglePlanText: { color: "#9ecbff", fontWeight: "600", fontSize: 13 },
});
