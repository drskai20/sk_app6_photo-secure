import React, { useState } from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { PatternGrid } from "../components/PatternGrid";
import { estimatePatternEntropyBits } from "../core/crypto";

interface LockScreenProps {
  onUnlock: (pattern: number[]) => void;
  statusMessage?: string;
}

export function LockScreen({ onUnlock, statusMessage }: LockScreenProps) {
  const [pattern, setPattern] = useState<number[]>([]);
  const entropy = estimatePatternEntropyBits(pattern);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>PatternVault</Text>
        <Text style={styles.subtitle}>
          AES-256-GCM local vault · No accounts · No servers
        </Text>
      </View>

      <View style={styles.center}>
        <Text style={styles.prompt}>Draw your 5×5 pattern</Text>
        <Text style={styles.hint}>
          Any different pattern opens a separate empty vault. No vault list or wrong-password error is ever shown.
        </Text>

        <PatternGrid
          onPatternChange={setPattern}
          onPatternComplete={(completed) => {
            onUnlock(completed);
          }}
        />

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>Nodes: {pattern.length}</Text>
          <Text style={styles.metaText}>Est. Entropy: {entropy} bits</Text>
        </View>

        <TouchableOpacity
          style={[styles.button, pattern.length < 4 && styles.buttonDisabled]}
          disabled={pattern.length < 4}
          onPress={() => onUnlock(pattern)}
        >
          <Text style={styles.buttonText}>Derive Key &amp; Open</Text>
        </TouchableOpacity>

        {statusMessage ? <Text style={styles.status}>{statusMessage}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b0e14", paddingHorizontal: 20 },
  header: { marginTop: 28, alignItems: "center" },
  title: { color: "#e6ecf5", fontSize: 26, fontWeight: "700", letterSpacing: -0.4 },
  subtitle: { color: "#8b9bb4", fontSize: 13, marginTop: 6 },
  center: { flex: 1, justifyContent: "center", gap: 16 },
  prompt: { color: "#e6ecf5", fontSize: 18, fontWeight: "600", textAlign: "center" },
  hint: { color: "#8b9bb4", fontSize: 13, textAlign: "center", lineHeight: 19, paddingHorizontal: 8 },
  metaRow: { flexDirection: "row", justifyContent: "center", gap: 22 },
  metaText: { color: "#9ecbff", fontSize: 12, fontFamily: "Courier" },
  button: {
    backgroundColor: "#4f9cf9",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: "#08111f", fontWeight: "700", fontSize: 15 },
  status: { color: "#8b9bb4", fontSize: 12, textAlign: "center" },
});
