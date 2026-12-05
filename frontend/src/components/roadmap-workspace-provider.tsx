"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { fetchRoadmaps, type RoadmapSummary } from "@/lib/api";

export type RoadmapListStatus = "loading" | "ready" | "error";

interface RoadmapWorkspaceContextValue {
  roadmaps: RoadmapSummary[];
  selectedRoadmapId: number | null;
  isComposing: boolean;
  listStatus: RoadmapListStatus;
  listError: string | null;
  selectRoadmap: (roadmapId: number) => void;
  openComposer: () => void;
  closeComposer: () => void;
  retryLoadRoadmaps: () => void;
  upsertRoadmapSummary: (summary: RoadmapSummary, options?: { select?: boolean }) => void;
  removeRoadmapSummary: (roadmapId: number) => void;
}

const RoadmapWorkspaceContext = createContext<RoadmapWorkspaceContextValue | undefined>(
  undefined,
);

function toSummary(item: RoadmapSummary): RoadmapSummary {
  return {
    id: item.id,
    title: item.title,
    goal_prompt: item.goal_prompt,
    track: item.track,
    track_label: item.track_label,
    summary: item.summary,
    modules_count: item.modules_count,
    lessons_count: item.lessons_count,
    completed_lessons_count: item.completed_lessons_count,
    created_at: item.created_at,
    updated_at: item.updated_at,
  };
}

export function RoadmapWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status: authStatus } = useAuth();

  const [roadmaps, setRoadmaps] = useState<RoadmapSummary[]>([]);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<number | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [listStatus, setListStatus] = useState<RoadmapListStatus>("loading");
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      return;
    }

    const controller = new AbortController();

    fetchRoadmaps(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;

        setRoadmaps(res.roadmaps);
        setListStatus("ready");
        setListError(null);
        setSelectedRoadmapId((prev) => {
          if (prev !== null && res.roadmaps.some((item) => item.id === prev)) {
            return prev;
          }
          return res.roadmaps[0]?.id ?? null;
        });
        if (res.roadmaps.length === 0) {
          setIsComposing(true);
        }
      })
      .catch((err) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setListError(
          err instanceof Error
            ? err.message
            : "Unable to load your Roadmaps. Please retry.",
        );
        setListStatus("error");
      });

    return () => {
      controller.abort();
    };
  }, [authStatus, reloadKey]);

  const selectRoadmap = useCallback(
    (roadmapId: number) => {
      setSelectedRoadmapId(roadmapId);
      setIsComposing(false);
      if (pathname !== "/dashboard") {
        router.push("/dashboard");
      }
    },
    [pathname, router],
  );

  const openComposer = useCallback(() => {
    setIsComposing(true);
    if (pathname !== "/dashboard") {
      router.push("/dashboard");
    }
  }, [pathname, router]);

  const closeComposer = useCallback(() => {
    setIsComposing(false);
  }, []);

  const retryLoadRoadmaps = useCallback(() => {
    setListStatus("loading");
    setListError(null);
    setReloadKey((prev) => prev + 1);
  }, []);

  const upsertRoadmapSummary = useCallback(
    (item: RoadmapSummary, options?: { select?: boolean }) => {
      const nextSummary = toSummary(item);
      setRoadmaps((prev) => {
        const exists = prev.some((existing) => existing.id === nextSummary.id);
        return exists
          ? prev.map((existing) => (existing.id === nextSummary.id ? nextSummary : existing))
          : [nextSummary, ...prev];
      });
      setListStatus("ready");
      setListError(null);

      if (options?.select) {
        setSelectedRoadmapId(nextSummary.id);
        setIsComposing(false);
      }
    },
    [],
  );

  const removeRoadmapSummary = useCallback(
    (roadmapId: number) => {
      const remaining = roadmaps.filter((item) => item.id !== roadmapId);
      setRoadmaps(remaining);
      if (selectedRoadmapId === roadmapId) {
        setSelectedRoadmapId(remaining[0]?.id ?? null);
      }
      if (remaining.length === 0) {
        setIsComposing(true);
      }
    },
    [roadmaps, selectedRoadmapId],
  );

  const value = useMemo<RoadmapWorkspaceContextValue>(
    () => ({
      roadmaps,
      selectedRoadmapId,
      isComposing,
      listStatus,
      listError,
      selectRoadmap,
      openComposer,
      closeComposer,
      retryLoadRoadmaps,
      upsertRoadmapSummary,
      removeRoadmapSummary,
    }),
    [
      roadmaps,
      selectedRoadmapId,
      isComposing,
      listStatus,
      listError,
      selectRoadmap,
      openComposer,
      closeComposer,
      retryLoadRoadmaps,
      upsertRoadmapSummary,
      removeRoadmapSummary,
    ],
  );

  return (
    <RoadmapWorkspaceContext.Provider value={value}>
      {children}
    </RoadmapWorkspaceContext.Provider>
  );
}

export function useRoadmapWorkspace(): RoadmapWorkspaceContextValue {
  const ctx = useContext(RoadmapWorkspaceContext);
  if (!ctx) {
    throw new Error("useRoadmapWorkspace must be used inside RoadmapWorkspaceProvider");
  }
  return ctx;
}
