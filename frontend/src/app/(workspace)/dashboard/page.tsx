"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { GoalPromptComposer } from "@/components/goal-prompt-composer";
import { RoadmapSkeleton, RoadmapView } from "@/components/roadmap-view";
import {
  ApiError,
  fetchRoadmap,
  fetchRoadmaps,
  generateRoadmap,
  type RoadmapDetail,
} from "@/lib/api";
import type { TrackValue } from "@/lib/tracks";

interface LoadState {
  status: "loading" | "ready" | "error";
  error: string | null;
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

  const [activeRoadmap, setActiveRoadmap] = useState<RoadmapDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>({
    status: "loading",
    error: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const [isComposing, setIsComposing] = useState(false);
  const [goalPrompt, setGoalPrompt] = useState("");
  const [selectedTrack, setSelectedTrack] = useState<TrackValue | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [goalFieldErrors, setGoalFieldErrors] = useState<string[] | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialRoadmap() {
      try {
        const list = await fetchRoadmaps(controller.signal);
        if (controller.signal.aborted) return;

        if (list.roadmaps.length === 0) {
          setActiveRoadmap(null);
          setIsComposing(true);
          setLoadState({ status: "ready", error: null });
          return;
        }

        const detail = await fetchRoadmap(list.roadmaps[0].id, controller.signal);
        if (controller.signal.aborted) return;

        setActiveRoadmap(detail.roadmap);
        setLoadState({ status: "ready", error: null });
      } catch (err) {
        if (isAbortError(err, controller.signal)) return;
        setLoadState({
          status: "error",
          error:
            err instanceof Error
              ? err.message
              : "Unable to load your Roadmap. Please retry.",
        });
      }
    }

    void loadInitialRoadmap();

    return () => {
      controller.abort();
    };
  }, [reloadKey]);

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
      setLoadState({ status: "ready", error: null });
      setIsComposing(false);
      setGoalPrompt("");
      setSelectedTrack(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setGoalFieldErrors(err.errors?.goal_prompt);
        setGenerateError(err.message);
      } else {
        setGenerateError("Unable to generate your Roadmap right now. Please retry.");
      }
      setIsComposing(true);
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-col gap-4 border-b border-surface-2 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-surface-6">
            {learner ? `${learner.name}'s Roadmaps` : "Roadmaps"}
          </h1>
          <p className="mt-1 text-sm text-surface-5">
            Turn one learning goal into a structured multi-phase curriculum of Modules and Lesson stubs.
          </p>
        </div>

        {loadState.status === "ready" && activeRoadmap && !isComposing && !isGenerating && (
          <button
            type="button"
            onClick={() => {
              setGenerateError(null);
              setGoalFieldErrors(undefined);
              setIsComposing(true);
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-[5px] bg-surface-6 px-4 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
          >
            New Roadmap
          </button>
        )}
      </div>

      {loadState.status === "loading" && (
        <RoadmapSkeleton label="Loading Roadmaps…" />
      )}

      {loadState.status === "error" && loadState.error && (
        <RetryAlert
          message={loadState.error}
          onRetry={() => {
            setLoadState({ status: "loading", error: null });
            setReloadKey((prev) => prev + 1);
          }}
        />
      )}

      {loadState.status === "ready" && isGenerating && (
        <RoadmapSkeleton label="Generating your multi-phase Roadmap…" />
      )}

      {loadState.status === "ready" && !isGenerating && (isComposing || !activeRoadmap) && (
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
            activeRoadmap
              ? () => {
                  setIsComposing(false);
                  setGenerateError(null);
                  setGoalFieldErrors(undefined);
                }
              : undefined
          }
        />
      )}

      {loadState.status === "ready" && !isGenerating && !isComposing && activeRoadmap && (
        <RoadmapView roadmap={activeRoadmap} />
      )}
    </div>
  );
}
