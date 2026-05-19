import axios from "axios";
import { Platform } from "react-native";

const STORAGE_KEY = "recently_viewed";
const isWeb = Platform.OS === "web";

const readLocal = (): Array<{ productId: string; viewedAt: string; product?: any }> => {
  try {
    if (isWeb && typeof window !== "undefined") {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }
  } catch (e) {
    console.warn(e);
  }
  return [];
};

const writeLocal = (items: Array<{ productId: string; viewedAt: string; product?: any }>) => {
  try {
    if (isWeb && typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
  } catch (e) {
    console.warn(e);
  }
};

export const getLocalRecentlyViewed = () => readLocal();

export const addLocalView = (productId: string) => {
  if (!productId) return;
  const now = new Date().toISOString();
  const items = readLocal();
  // remove existing and preserve product snapshot if present
  const existing = items.find((it) => it.productId === productId);
  const filtered = items.filter((it) => it.productId !== productId);
  const entry: { productId: string; viewedAt: string; product?: any } = { productId, viewedAt: now };
  if (existing && existing.product) entry.product = existing.product;
  filtered.unshift(entry);
  const capped = filtered.slice(0, 20);
  writeLocal(capped);
};

export const clearLocal = () => {
  try {
    if (isWeb && typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
};

// Merge local with server and return merged list
export const syncWithServer = async (userId: string, apiBase: string) => {
  if (!userId) return null;
  try {
    const local = readLocal();
    const res = await axios.post(`${apiBase}/recent/merge/${userId}`, { items: local });
    const serverItems = res.data.items || [];
    // update local copy to reflect server canonical list and include populated product snapshot
    const mapped = serverItems.map((it: any) => ({ productId: it.productId?._id || it.productId, viewedAt: it.viewedAt, product: it.productId || null }));
    writeLocal(mapped);
    return mapped;
  } catch (e) {
    console.warn("recent sync failed", e);
    return null;
  }
};

// send a single view to server (merge logic server side)
export const sendViewToServer = async (userId: string, productId: string, apiBase: string) => {
  if (!userId || !productId) return null;
  try {
    const res = await axios.post(`${apiBase}/recent/view/${userId}`, { productId, viewedAt: new Date().toISOString() });
    return res.data.items;
  } catch (e) {
    console.warn("send view failed", e);
    return null;
  }
};
