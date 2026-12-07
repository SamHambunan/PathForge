"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { DashboardProgress, RecentQuickChecks } from "@/components/dashboard-progress";
import { GoalPromptComposer } from "@/components/goal-prompt-composer";
import { useRoadmapWorkspace } from "@/components/roadmap-workspace-provider";
import { RoadmapSkeleton, RoadmapView } from "@/components/roadmap-view";
import { WeakTopicsList } from "@/components/workspace-shell";
import {
  ApiError,
  fetchRoadmap,
  generateRoadmap,
  type RoadmapDetail,
} from "@/lib/api";
import type { TrackValue } from "@/lib/tracks";

interface DetailErrorState {
  roadmapId: number;
  message: string;
}

function isAbortError(err: unknown, signal: AbortSignal): boolean {
  return (
    signal.aborted ||
    (err instanceof DOMException && err.name === "AbortError")
  );
}

function RetryAlert({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[6px] border border-weak-border bg-weak-bg p-5 text-weak"
    >
      <p className="text-sm font-medium">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-weak-border bg-surface-white px-3 text-xs font-medium text-weak transition-colors duration-150 hover:bg-weak-bg"
      >
        Retry
      </button>
    </div>
  );
}

export default function DashboardPage() {
  const { learner } = useAuth();
  const {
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
    upsertRoadmapSummary,
    removeRoadmapSummary,
  } = useRoadmapWorkspace();

  const [activeRoadmap, setActiveRoadmap] = useState<RoadmapDetail | null>(null);
  const [detailError, setDetailError] = useState<DetailErrorState | null>(null);
  const [detailReloadKey, setDetailReloadKey] = useState(0);

  const [goalPrompt, setGoalPrompt] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<TrackValue | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [goalFieldErrors, setGoalFieldErrors] = useState<string[] | undefined>(undefined);

  useEffect(() => {
    if (listStatus !== "ready" || selectedRoadmapId === null) {
      return;
    }

    if (activeRoadmap?.id === selectedRoadmapId) {
      return;
    }

    const controller = new AbortController();

    fetchRoadmap(selectedRoadmapId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setActiveRoadmap(res.roadmap);
        setDetailError(null);
      })
      .catch((err) => {
        if (isAbortError(err, controller.signal)) return;
        setDetailError({
          roadmapId: selectedRoadmapId,
          message:
            err instanceof Error
              ? err.message
              : "Unable to load your Roadmap. Please retry.",
        });
      });

    return () => {
      controller.abort();
    };
  }, [listStatus, selectedRoadmapId, activeRoadmap?.id, detailReloadKey]);

  async function handleGenerateRoadmap() {
    const trimmedPrompt = goalPrompt.trim();
    if (trimmedPrompt.length < 5) {
      setGoalFieldErrors(["Enter at least 5 characters describing your learning goal."]);
      setGenerateError("Please enter a slightly more detailed learning goal.");
      return;
    }

    setIsGenerating(true);
    setGenerateError(null);
    setGoalFieldErrors(undefined);

    try {
      const response = await generateRoadmap({
        goal_prompt: trimmedPrompt,
        track: selectedTrack,
      });

      setActiveRoadmap(response.roadmap);
      setDetailError(null);
      upsertRoadmapSummary(response.roadmap, { select: true });
      setGoalPrompt("");
      setSelectedTrack(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setGoalFieldErrors(err.errors?.goal_prompt);
        setGenerateError(err.message);
      } else {
        setGenerateError("Unable to generate your Roadmap right now. Please retry.");
      }
      openComposer();
    } finally {
      setIsGenerating(false);
    }
  }

  function handleRoadmapChange(updated: RoadmapDetail) {
    setActiveRoadmap(updated);
    upsertRoadmapSummary(updated);
  }

  function handleRoadmapDeleted(roadmapId: number) {
    if (activeRoadmap?.id === roadmapId) {
      setActiveRoadmap(null);
    }
    setDetailError(null);
    removeRoadmapSummary(roadmapId);
  }

  const activeDetailError =
    selectedRoadmapId !== null && detailError?.roadmapId === selectedRoadmapId
      ? detailError.message
      : null;

  const isLoadingDetail =
    listStatus === "ready" &&
    selectedRoadmapId !== null &&
    !isComposing &&
    !isGenerating &&
    activeRoadmap?.id !== selectedRoadmapId &&
    activeDetailError === null;

  const showingComposer =
    listStatus === "ready" &&
    !isGenerating &&
    (isComposing || roadmaps.length === 0 || selectedRoadmapId === null);

  const showingRoadmap =
    listStatus === "ready" &&
    !isGenerating &&
    !showingComposer &&
    !isLoadingDetail &&
    activeDetailError === null &&
    activeRoadmap !== null &&
    activeRoadmap.id === selectedRoadmapId;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-surface-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-surface-6">
            Learner Dashboard
          </h1>
          <p className="mt-1 text-sm text-surface-5">
            {learner?.name}
          </p>
        </div>

        {listStatus === "ready" && roadmaps.length > 0 && !showingComposer && !isGenerating && (
          <button
            type="button"
            onClick={() => {
              setGenerateError(null);
              setGoalFieldErrors(undefined);
              openComposer();
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-[5px] bg-surface-6 px-4 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
          >
            New Roadmap
          </button>
        )}
      </div>

      {listStatus === "ready" && roadmaps.length > 0 && !isGenerating && (
        <div className="md:hidden">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-surface-5">
            Switch Roadmap
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {roadmaps.map((item) => {
              const isSelected = !showingComposer && selectedRoadmapId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => selectRoadmap(item.id)}
                  className={`inline-flex max-w-full cursor-pointer items-center gap-2 rounded-[5px] border px-3 py-1.5 text-xs transition-colors duration-150 ${
                    isSelected
                      ? "border-surface-6 bg-surface-6 font-medium text-surface-white"
                      : "border-surface-2 bg-surface-0 text-surface-6 hover:border-surface-4 hover:bg-surface-1"
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  <span className="shrink-0 font-mono text-[11px] opacity-80 tabular-nums">
                    {item.completed_lessons_count}/{item.lessons_count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {listStatus === "loading" && <RoadmapSkeleton label="Loading Roadmaps…" />}

      {listError && (
        <RetryAlert
          message={listStatus === "ready"
            ? "Unable to refresh progress. Your Roadmaps are still available."
            : listError}
          onRetry={retryLoadRoadmaps}
        />
      )}

      {isGenerating && (
        <RoadmapSkeleton label="Generating your multi-phase Roadmap…" />
      )}

      {isLoadingDetail && <RoadmapSkeleton label="Loading Roadmap…" />}

      {listStatus === "ready" && !isComposing && activeDetailError && (
        <RetryAlert
          message={activeDetailError}
          onRetry={() => {
            setDetailError(null);
            setDetailReloadKey((prev) => prev + 1);
          }}
        />
      )}

      {showingComposer && (
        <GoalPromptComposer
          goalPrompt={goalPrompt}
          selectedTrack={selectedTrack}
          isGenerating={isGenerating}
          errorMessage={generateError}
          fieldErrors={goalFieldErrors}
          onGoalPromptChange={(value) => {
            setGoalPrompt(value);
            if (goalFieldErrors) setGoalFieldErrors(undefined);
          }}
          onSelectTrack={setSelectedTrack}
          onSubmit={handleGenerateRoadmap}
          onCancel={
            roadmaps.length > 0 && selectedRoadmapId !== null
              ? () => {
                  closeComposer();
                  setGenerateError(null);
                  setGoalFieldErrors(undefined);
                }
              : undefined
          }
        />
      )}

      {listStatus === "ready" && dashboard && (
        <DashboardProgress
          dashboard={dashboard}
          roadmap={activeRoadmap?.id === selectedRoadmapId ? activeRoadmap : null}
        />
      )}

      <div className="md:hidden">
        <WeakTopicsList />
      </div>

      {showingRoadmap && activeRoadmap && (
        <RoadmapView
          key={activeRoadmap.id}
          roadmap={activeRoadmap}
          onRoadmapChange={handleRoadmapChange}
          onRoadmapDeleted={handleRoadmapDeleted}
        />
      )}

      {listStatus === "ready" && dashboard && (
        <RecentQuickChecks attempts={dashboard.recent_quick_checks} />
      )}
    </div>
  );
}
