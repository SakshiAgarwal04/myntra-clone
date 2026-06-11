import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import axios from "axios";
import { API_BASE } from "@/utils/api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerPushNotifications(userId?: string) {
  if (Platform.OS === "web") {
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (finalStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== "granted") {
    return null;
  }

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: Constants.expoConfig?.extra?.eas?.projectId,
  });

  const token = tokenData.data;

  if (userId && token) {
    await axios.post(`${API_BASE}/notifications/register`, {
      userId,
      token,
      platform: Platform.OS,
      deviceName: Constants.deviceName || "expo-device",
    });
  }

  return token;
}

export function listenForNotifications() {
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    console.log("Foreground notification:", notification);
  });

  const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
    console.log("Notification response:", response);
  });

  return () => {
    subscription.remove();
    responseSubscription.remove();
  };
}
