import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const isWeb = Platform.OS === "web";

const storageApi = {
  setItemAsync: async (key: string, value: string) => {
    if (isWeb && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
    return SecureStore.setItemAsync(key, value);
  },
  getItemAsync: async (key: string) => {
    if (isWeb && typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  },
  deleteItemAsync: async (key: string) => {
    if (isWeb && typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(key);
      return;
    }
    return SecureStore.deleteItemAsync(key);
  },
};

export const saveUserData = async (
  _id: string,
  name: string,
  email: string
) => {
  await storageApi.setItemAsync("userid", _id);
  await storageApi.setItemAsync("userName", name);
  await storageApi.setItemAsync("userEmail", email);
};

export const getUserData = async () => {
  const _id = await storageApi.getItemAsync("userid");
  const name = await storageApi.getItemAsync("userName");
  const email = await storageApi.getItemAsync("userEmail");
  return { _id, name, email };
};

export const clearUserData = async () => {
  await storageApi.deleteItemAsync("userid");
  await storageApi.deleteItemAsync("userName");
  await storageApi.deleteItemAsync("userEmail");
};
