import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from "react";
import { apiRequest } from "../lib/api";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  createdAt: string;
  avatar?: string;
  bio?: string;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signUp: (input: { name: string; email: string; password: string }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const result = await apiRequest<User>("/auth/me");
      setUser(result.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const signUp = useCallback(async (input: {
    name: string;
    email: string;
    password: string;
  }) => {
    const result = await apiRequest<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input)
    });
    if (!result.user) throw new Error("Account created, but user details were not returned.");
    setUser(result.user);
  }, []);

  const signIn = useCallback(async (input: {
    email: string;
    password: string;
  }) => {
    const result = await apiRequest<User>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input)
    });
    if (!result.user) throw new Error("Login succeeded, but user details were not returned.");
    setUser(result.user);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiRequest<never>("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({ updateUser: setUser, user, loading, signUp, signIn, signOut }),
    [user, loading, signUp, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}
