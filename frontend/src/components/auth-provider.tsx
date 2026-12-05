"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  clearStoredToken,
  fetchCurrentLearner,
  getStoredToken,
  logoutLearner,
  setStoredToken,
  type Learner,
} from "@/lib/api";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  learner: Learner | null;
  status: AuthStatus;
  setSession: (token: string, learner: Learner) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [learner, setLearner] = useState<Learner | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  useEffect(() => {
    let active = true;
    const token = getStoredToken();

    if (!token) {
      queueMicrotask(() => {
        if (active) {
          setStatus("unauthenticated");
        }
      });
      return () => {
        active = false;
      };
    }

    fetchCurrentLearner()
      .then((res) => {
        if (!active) return;
        setLearner(res.learner);
        setStatus("authenticated");
      })
      .catch(() => {
        if (!active) return;
        clearStoredToken();
        setLearner(null);
        setStatus("unauthenticated");
      });

    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((token: string, nextLearner: Learner) => {
    setStoredToken(token);
    setLearner(nextLearner);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutLearner();
      }
    } catch {
      // Token may already be expired or revoked; always clear client session.
    } finally {
      clearStoredToken();
      setLearner(null);
      setStatus("unauthenticated");
      router.replace("/login");
    }
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({ learner, status, setSession, logout }),
    [learner, status, setSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
