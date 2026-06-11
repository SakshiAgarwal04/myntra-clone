import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo } from "react";
import "react-native-reanimated";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ThemeProvider as AppThemeProvider, useAppTheme } from "@/context/ThemeContext";
import { listenForNotifications, registerPushNotifications } from "@/utils/notifications";

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

function NotificationBootstrap() {
  const { user } = useAuth();

  useEffect(() => {
    let unsubscribe = () => {};

    const setupNotifications = async () => {
      try {
        await registerPushNotifications(user?._id);
        unsubscribe = listenForNotifications();
      } catch (error) {
        console.warn("Notification setup failed", error);
      }
    };

    if (user?._id) {
      setupNotifications();
    }

    return () => unsubscribe();
  }, [user]);

  return null;
}

function AppShell() {
  const { resolvedTheme, isReady, theme } = useAppTheme();
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  const navigationTheme = useMemo(
    () =>
      resolvedTheme === "dark"
        ? {
            ...DarkTheme,
            colors: {
              ...DarkTheme.colors,
              background: theme.background,
              card: theme.surface,
              border: theme.border,
              text: theme.text,
              primary: theme.primary,
            },
          }
        : {
            ...DefaultTheme,
            colors: {
              ...DefaultTheme.colors,
              background: theme.background,
              card: theme.surface,
              border: theme.border,
              text: theme.text,
              primary: theme.primary,
            },
          },
    [resolvedTheme, theme]
  );

  if (!loaded || !isReady) {
    return null;
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthProvider>
        <NotificationBootstrap />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)" />
        </Stack>
        <StatusBar style={resolvedTheme === "dark" ? "light" : "dark"} />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <AppShell />
    </AppThemeProvider>
  );
}
