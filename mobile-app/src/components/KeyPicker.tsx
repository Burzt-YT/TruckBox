import React, { useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  visible: boolean;
  initialKey: string;
  onConfirm: (key: string) => void;
  onCancel: () => void;
}

const MODIFIERS = [
  { token: "left_ctrl", label: "Ctrl" },
  { token: "left_shift", label: "Shift" },
  { token: "left_alt", label: "Alt" },
];

const KEY_GROUPS: { title: string; keys: { token: string; label: string }[] }[] = [
  {
    title: "Letters",
    keys: "abcdefghijklmnopqrstuvwxyz".split("").map((c) => ({ token: c, label: c.toUpperCase() })),
  },
  {
    title: "Numbers",
    keys: "0123456789".split("").map((c) => ({ token: c, label: c })),
  },
  {
    title: "Function",
    keys: Array.from({ length: 12 }, (_, i) => ({ token: `f${i + 1}`, label: `F${i + 1}` })),
  },
  {
    title: "Arrows",
    keys: [
      { token: "up", label: "↑" },
      { token: "down", label: "↓" },
      { token: "left", label: "←" },
      { token: "right", label: "→" },
    ],
  },
  {
    title: "Other",
    keys: [
      { token: "space", label: "Space" },
      { token: "enter", label: "Enter" },
      { token: "tab", label: "Tab" },
      { token: "escape", label: "Esc" },
      { token: "comma", label: "," },
      { token: "period", label: "." },
      { token: "page_up", label: "Page Up" },
      { token: "page_down", label: "Page Down" },
      { token: "home", label: "Home" },
      { token: "end", label: "End" },
      { token: "minus", label: "-" },
      { token: "equals", label: "=" },
    ],
  },
];

function parseKey(key: string): { modifiers: Set<string>; base: string } {
  const parts = key.split("+").filter(Boolean);
  const modifiers = new Set<string>();
  let base = "";
  for (const part of parts) {
    if (MODIFIERS.some((m) => m.token === part)) {
      modifiers.add(part);
    } else {
      base = part;
    }
  }
  return { modifiers, base };
}

function formatKeyLabel(key: string): string {
  const { modifiers, base } = parseKey(key);
  const modLabels = MODIFIERS.filter((m) => modifiers.has(m.token)).map((m) => m.label);
  const baseLabel =
    KEY_GROUPS.flatMap((g) => g.keys).find((k) => k.token === base)?.label ?? base.toUpperCase();
  return [...modLabels, baseLabel].filter(Boolean).join(" + ") || "None";
}

export function KeyPicker({ visible, initialKey, onConfirm, onCancel }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const initial = useMemo(() => parseKey(initialKey), [initialKey]);
  const [modifiers, setModifiers] = useState<Set<string>>(initial.modifiers);
  const [base, setBase] = useState<string>(initial.base);
  const [search, setSearch] = useState("");

  const toggleModifier = (token: string) => {
    setModifiers((current) => {
      const next = new Set(current);
      if (next.has(token)) next.delete(token);
      else next.add(token);
      return next;
    });
  };

  const currentCombo = [...MODIFIERS.filter((m) => modifiers.has(m.token)).map((m) => m.token), base]
    .filter(Boolean)
    .join("+");

  const filteredGroups = useMemo(() => {
    if (!search.trim()) return KEY_GROUPS;
    const query = search.trim().toLowerCase();
    return KEY_GROUPS.map((group) => ({
      ...group,
      keys: group.keys.filter(
        (k) => k.label.toLowerCase().includes(query) || k.token.includes(query)
      ),
    })).filter((group) => group.keys.length > 0);
  }, [search]);

  const handleConfirm = () => {
    if (!base) return;
    onConfirm(currentCombo);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Choose a key</Text>

          <View style={styles.previewBox}>
            <Text style={styles.previewText}>{formatKeyLabel(currentCombo || base)}</Text>
          </View>

          <View style={styles.modifierRow}>
            {MODIFIERS.map((m) => {
              const active = modifiers.has(m.token);
              return (
                <TouchableOpacity
                  key={m.token}
                  style={[styles.modifierChip, active && styles.modifierChipActive]}
                  onPress={() => toggleModifier(m.token)}
                >
                  <Text style={[styles.modifierLabel, active && styles.modifierLabelActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={styles.search}
            placeholder="Search keys…"
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            autoCorrect={false}
            value={search}
            onChangeText={setSearch}
          />

          <ScrollView style={styles.keyScroll} contentContainerStyle={styles.keyScrollContent}>
            {filteredGroups.map((group) => (
              <View key={group.title} style={styles.group}>
                <Text style={styles.groupTitle}>{group.title}</Text>
                <View style={styles.keyGrid}>
                  {group.keys.map((k) => {
                    const active = base === k.token;
                    return (
                      <TouchableOpacity
                        key={k.token}
                        style={[styles.keyButton, active && styles.keyButtonActive]}
                        onPress={() => setBase(k.token)}
                      >
                        <Text style={[styles.keyButtonLabel, active && styles.keyButtonLabelActive]}>
                          {k.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}
            {filteredGroups.length === 0 && (
              <Text style={styles.noResults}>No keys match "{search}"</Text>
            )}
          </ScrollView>

          <View style={styles.actions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={onCancel}>
              <Text style={styles.secondaryButtonLabel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, !base && styles.buttonDisabled]}
              onPress={handleConfirm}
              disabled={!base}
            >
              <Text style={styles.primaryButtonLabel}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: "center",
      padding: 20,
    },
    card: {
      backgroundColor: colors.surfaceRaised,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      maxHeight: "85%",
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 12,
    },
    previewBox: {
      backgroundColor: colors.background,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      alignItems: "center",
      marginBottom: 16,
    },
    previewText: {
      color: colors.accent,
      fontSize: 18,
      fontWeight: "700",
    },
    modifierRow: {
      flexDirection: "row",
      marginBottom: 12,
      gap: 8,
    },
    modifierChip: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: "center",
      backgroundColor: colors.surface,
    },
    modifierChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    modifierLabel: {
      color: colors.textMuted,
      fontWeight: "600",
      fontSize: 13,
    },
    modifierLabelActive: {

      color: colors.inkOnAccent,
    },
    search: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      color: colors.text,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginBottom: 12,
      fontSize: 14,
    },
    keyScroll: {
      maxHeight: 320,
    },
    keyScrollContent: {
      paddingBottom: 8,
    },
    group: {
      marginBottom: 14,
    },
    groupTitle: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 8,
    },
    keyGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    keyButton: {
      minWidth: 44,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 8,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
    },
    keyButtonActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    keyButtonLabel: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "600",
    },
    keyButtonLabelActive: {

      color: colors.inkOnAccent,
    },
    noResults: {
      color: colors.textFaint,
      fontSize: 13,
      textAlign: "center",
      marginTop: 20,
    },
    actions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 16,
    },
    secondaryButton: {
      flex: 1,
      paddingVertical: 12,
      alignItems: "center",
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryButtonLabel: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: "600",
    },
    primaryButton: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    buttonDisabled: {
      opacity: 0.4,
    },
    primaryButtonLabel: {

      color: colors.inkOnAccent,
      fontWeight: "700",
      fontSize: 14,
    },
  });
}

export { formatKeyLabel };
