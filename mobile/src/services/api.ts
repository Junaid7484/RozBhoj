import axios from "axios";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

// API URL configuration:
// Web browser: localhost
// Expo Go on mobile: computer's local network IP

const API_URL =
  Platform.OS === "web"
    ? "http://localhost:5000/api"
    : process.env.EXPO_PUBLIC_API_URL || "http://10.231.90.34:5000/api";

const TOKEN_KEY = "rozbhojToken";

// Save authentication token
export const saveToken = async (token: string): Promise<void> => {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(TOKEN_KEY, token);
      }
      return;
    }

    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    console.error("Token save error:", error);
    throw error;
  }
};

// Read authentication token
export const getToken = async (): Promise<string | null> => {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        return localStorage.getItem(TOKEN_KEY);
      }
      return null;
    }

    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error("Token read error:", error);
    return null;
  }
};

// Remove authentication token
export const removeToken = async (): Promise<void> => {
  try {
    if (Platform.OS === "web") {
      if (typeof localStorage !== "undefined") {
        localStorage.removeItem(TOKEN_KEY);
      }
      return;
    }

    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    console.error("Token removal error:", error);
    throw error;
  }
};

// Axios instance
const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach authentication token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await getToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Handle unauthorized responses
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url || "";

      // Don't remove token for failed login attempts.
      if (!requestUrl.includes("/auth/login")) {
        await removeToken();
      }
    }

    return Promise.reject(error);
  },
);

export default api;
