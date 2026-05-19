import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { getLocalRecentlyViewed, syncWithServer, sendViewToServer } from "../utils/recentlyViewed";

const API_BASE = process.env.API_URL || "http://localhost:5000";

export type RecentItem = { productId: string; viewedAt: string; };

export default function useRecentlyViewed() {
  const { user } = useAuth();
  const [items, setItems] = useState<RecentItem[]>([]);
  const loadLocal = useCallback(() => {
    const local = getLocalRecentlyViewed();
    setItems(local);
  }, []);

  useEffect(() => {
    // initial fast load from local
    loadLocal();

    // if logged in, sync local -> server and refresh canonical list
    (async () => {
      if (user) {
        try {
          const merged = await syncWithServer(user._id, API_BASE);
          if (merged) setItems(merged);
        } catch (e) {
          console.warn("recent sync failed in hook", e);
        }
      }
    })();
  }, [user, loadLocal]);

  const refresh = useCallback(async () => {
    if (user) {
      const merged = await syncWithServer(user._id, API_BASE);
      if (merged) setItems(merged);
    } else {
      loadLocal();
    }
  }, [user, loadLocal]);

  const addView = useCallback(async (productId: string) => {
    // local update is quick (synchronous in util)
    // also send to server if logged-in
    try {
      // update local copy via util side-effects
      // util's addLocalView already updates storage; just refresh
      await refresh();
      if (user) {
        // best-effort
        await sendViewToServer(user._id, productId, API_BASE);
      }
    } catch (e) {
      console.warn("addView failed", e);
    }
  }, [user, refresh]);

  return { items, refresh, addView };
}
