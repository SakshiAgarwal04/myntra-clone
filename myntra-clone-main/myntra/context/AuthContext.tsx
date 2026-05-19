import { createContext, useContext, useEffect, useState } from "react";
import { getUserData, saveUserData, clearUserData } from "@/utils/storage";
import React from "react";
import axios from "axios";
import { syncWithServer } from "@/app/utils/recentlyViewed";
// Base API URL — prefer an environment variable, fallback to localhost
const API_BASE = process.env.API_URL || "http://localhost:5000";
type AuthContextType = {
  isAuthenticated: boolean;
  user: { _id: string; name: string; email: string } | null;
  Signup: (fullName: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState<{
    _id: string;
    name: string;
    email: string;
  } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await getUserData();
        if (data._id && data.name && data.email) {
          setUser({ _id: data._id, name: data.name, email: data.email });
          setIsAuthenticated(true);
        }
      } catch (error) {
        console.warn("Failed to restore user data", error);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await axios.post(`${API_BASE}/user/login`, {
        email: email.toLowerCase().trim(),
        password,
      });
      const data = res.data.user;
      if (data && data.fullName) {
        await saveUserData(data._id, data.fullName, data.email);
        setUser({ _id: data._id, name: data.fullName, email: data.email });
        setIsAuthenticated(true);
        // sync recently viewed (merge local -> server) in background
        (async () => {
          try {
            await syncWithServer(data._id, API_BASE);
          } catch (e) {
            console.warn("recent sync failed after login", e);
          }
        })();
      } else {
        throw new Error(res.data.message || "Login failed");
      }
    } catch (err: any) {
      // Re-throw so callers can handle/display the error
      throw new Error(err?.response?.data?.message || err?.message || "Login failed");
    }
  };
  const Signup = async (fullName: string, email: string, password: string) => {
    try {
      const res = await axios.post(`${API_BASE}/user/signup`, {
        fullName,
        email: email.toLowerCase().trim(),
        password,
      });
      const data = res.data.user;
      if (data && data.fullName) {
        await saveUserData(data._id, data.fullName, data.email);
        setUser({ _id: data._id, name: data.fullName, email: data.email });
        setIsAuthenticated(true);
      } else {
        throw new Error(res.data.message || "Signup failed");
      }
    } catch (err: any) {
      throw new Error(err?.response?.data?.message || err?.message || "Signup failed");
    }
  };
  const logout = async () => {
    await clearUserData();
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, user, Signup, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext)!;
