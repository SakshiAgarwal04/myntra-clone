import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";

const options = [
  { value: "system", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const;

export function ThemeSwitcher() {
  const { themeMode, setThemeMode, theme } = useAppTheme();

  return (
    <View style={[styles.container, { backgroundColor: theme.surface }]}> 
      <Text style={[styles.title, { color: theme.text }]}>Theme</Text>
      <View style={styles.optionsRow}>
        {options.map((option) => {
          const selected = themeMode === option.value;

          return (
            <Pressable
              key={option.value}
              onPress={() => setThemeMode(option.value)}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? theme.primary : theme.surface,
                  borderColor: selected ? theme.primary : theme.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionLabel,
                  { color: selected ? theme.primaryText : theme.text },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginTop: 20,
    padding: 16,
    borderRadius: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  optionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  option: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 999,
    paddingVertical: 10,
    borderWidth: 1,
  },
  optionLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
});
