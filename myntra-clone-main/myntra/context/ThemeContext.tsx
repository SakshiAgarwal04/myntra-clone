import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

import { Colors, type ThemeColorKey } from "@/constants/Colors";

export type ThemeMode = "system" | "light" | "dark";

export type ThemeContextValue = {
  themeMode: ThemeMode;
  resolvedTheme: "light" | "dark";
  setThemeMode: (mode: ThemeMode) => void;
  isReady: boolean;
  theme: (typeof Colors.light) | (typeof Colors.dark);
};

const STORAGE_KEY = "myntra-theme-mode";

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemTheme = useColorScheme() ?? "light";
  const [themeMode, setThemeModeState] = useState<ThemeMode>("system");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const hydrateTheme = async () => {
      try {
        const storedMode = await AsyncStorage.getItem(STORAGE_KEY);

        if (!storedMode) {
          await AsyncStorage.setItem(STORAGE_KEY, "system");
        }

        if (isMounted) {
          setThemeModeState(storedMode === "light" || storedMode === "dark" ? storedMode : "system");
          setIsReady(true);
        }
      } catch (error) {
        if (isMounted) {
          setIsReady(true);
        }
      }
    };

    hydrateTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeMode = async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await AsyncStorage.setItem(STORAGE_KEY, mode);
  };

  const resolvedTheme = useMemo(
    () => (themeMode === "system" ? systemTheme : themeMode),
    [systemTheme, themeMode]
  ) as "light" | "dark";

  const theme = useMemo(() => Colors[resolvedTheme], [resolvedTheme]);

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedTheme,
        setThemeMode,
        isReady,
        theme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useAppTheme must be used within a ThemeProvider");
  }

  return context;
}

export type { ThemeColorKey };
