import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import api, { saveToken, removeToken } from "../services/api";

export type User = {
  _id: string;
  name: string;
  email: string;
  role: "student" | "admin" | "staff";
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(async () => {
    await removeToken();
    setUser(null);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const response = await api.get("/auth/me");

        if (response.data?.success && response.data?.user) {
          setUser(response.data.user);
        } else {
          await removeToken();
        }
      } catch {
        await removeToken();
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (email: string, password: string) => {
    const response = await api.post("/auth/login", {
      email: email.trim().toLowerCase(),
      password,
    });

    const token = response.data?.token;
    const loggedInUser = response.data?.user;

    if (!token || !loggedInUser) {
      throw new Error("Invalid login response from server.");
    }

    await saveToken(token);
    setUser(loggedInUser);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
