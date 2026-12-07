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
import { fetchDashboard, type DashboardResponse, type RoadmapSummary } from "@/lib/api";

export type RoadmapListStatus = "loading" | "ready" | "error";

interface RoadmapWorkspaceContextValue {
  dashboard: DashboardResponse | null;
  roadmaps: RoadmapSummary[];
  selectedRoadmapId: number | null;
  isComposing: boolean;
  listStatus: RoadmapListStatus;
  listError: string | null;
  selectRoadmap: (roadmapId: number) => void;
  openComposer: () => void;
  closeComposer: () => void;
  retryLoadRoadmaps: () => void;
  refreshDashboard: () => void;
  upsertRoadmapSummary: (summary: RoadmapSummary, options?: { select?: boolean }) => void;
  removeRoadmapSummary: (roadmapId: number) => void;
}

const RoadmapWorkspaceContext = createContext<RoadmapWorkspaceContextValue | undefined>(
  undefined,
);
const EMPTY_ROADMAPS: RoadmapSummary[] = [];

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

  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState<number | null>(null);
  const [isComposing, setIsComposing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const roadmaps = dashboard?.roadmaps ?? EMPTY_ROADMAPS;
  const listStatus: RoadmapListStatus = dashboard ? "ready" : listError ? "error" : "loading";

  useEffect(() => {
    if (authStatus !== "authenticated") {
      return;
    }

    const controller = new AbortController();

    fetchDashboard(controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;

        setDashboard(res);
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

  const refreshDashboard = useCallback(() => setReloadKey((prev) => prev + 1), []);

  const retryLoadRoadmaps = useCallback(() => {
    setListError(null);
    refreshDashboard();
  }, [refreshDashboard]);

  const upsertRoadmapSummary = useCallback(
    (item: RoadmapSummary, options?: { select?: boolean }) => {
      const nextSummary = toSummary(item);
      setDashboard((previous) => {
        if (!previous) return previous;
        const exists = previous.roadmaps.some((existing) => existing.id === nextSummary.id);
        const updated = exists
          ? previous.roadmaps.map((existing) => (existing.id === nextSummary.id ? nextSummary : existing))
          : [nextSummary, ...previous.roadmaps];
        return { ...previous, roadmaps: updated };
      });
      setListError(null);
      refreshDashboard();

      if (options?.select) {
        setSelectedRoadmapId(nextSummary.id);
        setIsComposing(false);
      }
    },
    [refreshDashboard],
  );

  const removeRoadmapSummary = useCallback(
    (roadmapId: number) => {
      const remaining = roadmaps.filter((item) => item.id !== roadmapId);
      setDashboard((previous) => previous && { ...previous, roadmaps: remaining });
      if (selectedRoadmapId === roadmapId) {
        setSelectedRoadmapId(remaining[0]?.id ?? null);
      }
      if (remaining.length === 0) {
        setIsComposing(true);
      }
      refreshDashboard();
    },
    [roadmaps, selectedRoadmapId, refreshDashboard],
  );

  const value = useMemo<RoadmapWorkspaceContextValue>(
    () => ({
      dashboard,
      roadmaps,
      selectedRoadmapId,
      isComposing,
      listStatus,
      listError,
      selectRoadmap,
      openComposer,
      closeComposer,
      retryLoadRoadmaps,
      refreshDashboard,
      upsertRoadmapSummary,
      removeRoadmapSummary,
    }),
    [
      dashboard,
      roadmaps,
      selectedRoadmapId,
      isComposing,
      listStatus,
      listError,
      selectRoadmap,
      openComposer,
      closeComposer,
      retryLoadRoadmaps,
      refreshDashboard,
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
