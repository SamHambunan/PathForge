"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  ApiError,
  clearStoredToken,
  fetchCurrentLearner,
  getStoredToken,
  logoutLearner,
  setStoredToken,
  type Learner,
} from "@/lib/api";

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextValue {
  learner: Learner | null;
  status: AuthStatus;
  setSession: (token: string, learner: Learner) => void;
  logout: () => Promise<void>;
  retryBootstrap: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [learner, setLearner] = useState<Learner | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const sessionVersionRef = useRef(0);
  const bootstrapAbortRef = useRef<AbortController | null>(null);

  const startBootstrap = useCallback(() => {
    bootstrapAbortRef.current?.abort();
    const controller = new AbortController();
    bootstrapAbortRef.current = controller;
    const version = sessionVersionRef.current;

    const token = getStoredToken();
    if (!token) {
      queueMicrotask(() => {
        if (!controller.signal.aborted && sessionVersionRef.current === version) {
          setStatus("unauthenticated");
        }
      });
      return controller;
    }

    fetchCurrentLearner(controller.signal)
      .then((res) => {
        if (controller.signal.aborted || sessionVersionRef.current !== version) {
          return;
        }
        setLearner(res.learner);
        setStatus("authenticated");
      })
      .catch((err) => {
        if (
          (err instanceof DOMException && err.name === "AbortError") ||
          controller.signal.aborted ||
          sessionVersionRef.current !== version
        ) {
          return;
        }

        if (err instanceof ApiError && err.status === 401) {
          clearStoredToken();
          setLearner(null);
          setStatus("unauthenticated");
          return;
        }

        // Keep stored token intact on transient network/5xx errors so Learners can retry.
        setStatus("error");
      });

    return controller;
  }, []);

  useEffect(() => {
    const controller = startBootstrap();
    return () => {
      controller.abort();
    };
  }, [startBootstrap]);

  const setSession = useCallback((token: string, nextLearner: Learner) => {
    sessionVersionRef.current += 1;
    bootstrapAbortRef.current?.abort();
    setStoredToken(token);
    setLearner(nextLearner);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    sessionVersionRef.current += 1;
    bootstrapAbortRef.current?.abort();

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

  const retryBootstrap = useCallback(() => {
    setStatus("loading");
    startBootstrap();
  }, [startBootstrap]);

  const value = useMemo<AuthContextValue>(
    () => ({ learner, status, setSession, logout, retryBootstrap }),
    [learner, status, setSession, logout, retryBootstrap],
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
