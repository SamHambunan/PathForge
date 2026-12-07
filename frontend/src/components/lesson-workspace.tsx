"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CodingPlayground } from "@/components/coding-playground";
import { LessonMarkdown } from "@/components/lesson-markdown";
import { LessonQuickCheck } from "@/components/lesson-quick-check";
import { LessonTutorDrawer } from "@/components/lesson-tutor-drawer";
import { MermaidDiagram } from "@/components/mermaid-diagram";
import { useRoadmapWorkspace } from "@/components/roadmap-workspace-provider";
import {
  ApiError,
  PLAYGROUND_LANGUAGE_LABELS,
  fetchLesson,
  updateLessonCompletion,
  type LessonDetail,
} from "@/lib/api";

interface LoadState {
  status: "loading" | "ready" | "error";
  error: string | null;
  errorStatus: number | null;
}

function isAbortError(err: unknown, signal: AbortSignal): boolean {
  return (
    signal.aborted ||
    (err instanceof DOMException && err.name === "AbortError")
  );
}

export function LessonHydrationSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="mx-auto max-w-[70ch] space-y-6"
    >
      <div className="flex items-center justify-between gap-4 border-b border-surface-2 pb-5">
        <div className="space-y-2.5">
          <div className="h-4 w-44 animate-pulse rounded bg-surface-1" />
          <div className="h-7 w-72 max-w-full animate-pulse rounded bg-surface-2" />
        </div>
        <span className="shrink-0 font-mono text-xs text-surface-5">
          Hydrating your bite-sized Lesson…
        </span>
      </div>

      <div className="space-y-3 rounded-[6px] border border-surface-2 bg-surface-0 p-5">
        <div className="h-4 w-32 animate-pulse rounded bg-surface-2" />
        <div className="h-4 w-full animate-pulse rounded bg-surface-1" />
        <div className="h-4 w-5/6 animate-pulse rounded bg-surface-1" />
      </div>

      <div className="space-y-3">
        <div className="h-5 w-40 animate-pulse rounded bg-surface-2" />
        <div className="h-4 w-full animate-pulse rounded bg-surface-1" />
        <div className="h-4 w-full animate-pulse rounded bg-surface-1" />
        <div className="h-4 w-3/4 animate-pulse rounded bg-surface-1" />
      </div>

      <div className="h-48 w-full animate-pulse rounded-[6px] border border-surface-2 bg-surface-0" />
    </div>
  );
}

function CompletionToggleButton({
  isCompleted,
  isUpdating,
  onToggle,
}: {
  isCompleted: boolean;
  isUpdating: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isCompleted}
      disabled={isUpdating}
      onClick={onToggle}
      className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-[5px] border px-3.5 text-[13px] font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
        isCompleted
          ? "border-pass/40 bg-pass/10 text-pass hover:bg-pass/15"
          : "border-surface-6 bg-surface-6 text-surface-white hover:bg-[#27272a]"
      }`}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
      >
        {isCompleted ? (
          <path
            d="M3.5 8.5L6.5 11.5L12.5 4.5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <circle
            cx="8"
            cy="8"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        )}
      </svg>
      <span>
        {isUpdating
          ? "Saving…"
          : isCompleted
            ? "Completed"
            : "Mark Complete"}
      </span>
    </button>
  );
}

export function LessonWorkspace({ lessonId }: { lessonId: number }) {
  const { refreshDashboard } = useRoadmapWorkspace();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [loadState, setLoadState] = useState<LoadState>({
    status: "loading",
    error: null,
    errorStatus: null,
  });
  const [reloadKey, setReloadKey] = useState(0);

  const [isUpdatingCompletion, setIsUpdatingCompletion] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isPlaygroundOpen, setIsPlaygroundOpen] = useState(false);
  const [hasOpenedPlayground, setHasOpenedPlayground] = useState(false);

  function togglePlayground() {
    setIsPlaygroundOpen((prev) => {
      const next = !prev;
      if (next) setHasOpenedPlayground(true);
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadLesson() {
      try {
        const response = await fetchLesson(lessonId, controller.signal);
        if (controller.signal.aborted) return;

        setLesson(response.lesson);
        setLoadState({ status: "ready", error: null, errorStatus: null });
      } catch (err) {
        if (isAbortError(err, controller.signal)) return;

        const status = err instanceof ApiError ? err.status : null;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load this Lesson. Please retry.";

        setLoadState({
          status: "error",
          error: message,
          errorStatus: status,
        });
      }
    }

    void loadLesson();

    return () => {
      controller.abort();
    };
  }, [lessonId, reloadKey]);

  async function handleToggleCompletion() {
    if (!lesson || isUpdatingCompletion) return;

    setIsUpdatingCompletion(true);
    setCompletionError(null);

    try {
      const response = await updateLessonCompletion(
        lesson.id,
        !lesson.is_completed,
      );
      setLesson(response.lesson);
      refreshDashboard();
    } catch (err) {
      setCompletionError(
        err instanceof Error
          ? err.message
          : "Unable to update Lesson completion right now.",
      );
    } finally {
      setIsUpdatingCompletion(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      setCopiedCode(false);
    }
  }

  if (loadState.status === "loading") {
    return <LessonHydrationSkeleton />;
  }

  if (loadState.status === "error") {
    const isForbiddenOrMissing =
      loadState.errorStatus === 403 || loadState.errorStatus === 404;

    return (
      <div className="mx-auto max-w-[70ch]">
        <div
          role="alert"
          className="rounded-[6px] border border-weak-border bg-weak-bg p-6 text-weak"
        >
          <h1 className="text-base font-semibold">
            {loadState.errorStatus === 403
              ? "You do not have access to this Lesson"
              : loadState.errorStatus === 404
                ? "Lesson not found"
                : "Unable to load Lesson"}
          </h1>
          <p className="mt-1.5 text-sm leading-6">
            {loadState.error ?? "Please check your connection and try again."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {!isForbiddenOrMissing && (
              <button
                type="button"
                onClick={() => {
                  setLoadState({ status: "loading", error: null, errorStatus: null });
                  setReloadKey((prev) => prev + 1);
                }}
                className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-weak-border bg-surface-white px-3 text-xs font-medium text-weak transition-colors duration-150 hover:bg-weak-bg"
              >
                Retry
              </button>
            )}
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!lesson || !lesson.content) {
    return (
      <div className="mx-auto max-w-[70ch]">
        <div className="rounded-[6px] border border-surface-2 bg-surface-0 p-6">
          <p className="text-sm text-surface-6">
            Lesson content is currently unavailable.
          </p>
          <Link
            href="/dashboard"
            className="mt-3 inline-flex h-8 items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 hover:bg-surface-1"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { content } = lesson;

  return (
    <div
      className={`mx-auto transition-[max-width,grid-template-columns,gap] duration-200 ease-out lg:grid lg:items-start ${
        isPlaygroundOpen
          ? "max-w-[72rem] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:max-xl:has-[[data-lesson-tutor][open]]:grid-cols-1"
          : "max-w-[44rem] gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(0,0fr)]"
      }`}
    >
      <article className="min-w-0 space-y-8 pb-8">
      <nav
        aria-label="Lesson breadcrumb"
        className="flex flex-wrap items-center gap-1.5 text-xs text-surface-5"
      >
        <Link
          href="/dashboard"
          className="font-medium text-surface-6 underline-offset-4 hover:underline"
        >
          Roadmaps
        </Link>
        {lesson.roadmap && (
          <>
            <span aria-hidden="true">/</span>
            <span className="truncate max-w-[26ch]">{lesson.roadmap.title}</span>
          </>
        )}
        {lesson.module && (
          <>
            <span aria-hidden="true">/</span>
            <span className="truncate max-w-[26ch]">{lesson.module.title}</span>
          </>
        )}
      </nav>

      <header className="space-y-4 border-b border-surface-2 pb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-surface-6">
              {lesson.title}
            </h1>
            <p className="text-sm leading-6 text-surface-5">{lesson.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={isPlaygroundOpen}
              onClick={togglePlayground}
              className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[5px] border px-3 text-[13px] font-medium transition-colors duration-150 ${
                isPlaygroundOpen
                  ? "border-surface-6 bg-surface-1 text-surface-6"
                  : "border-surface-3 bg-surface-white text-surface-6 hover:bg-surface-1"
              }`}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5.5 4.5L2 8L5.5 11.5M10.5 4.5L14 8L10.5 11.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>
                {isPlaygroundOpen ? "Close Playground" : "Open Playground"}
              </span>
            </button>

            <LessonTutorDrawer key={lesson.id} lessonId={lesson.id} lessonTitle={lesson.title} />

            <CompletionToggleButton
              isCompleted={lesson.is_completed}
              isUpdating={isUpdatingCompletion}
              onToggle={handleToggleCompletion}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-surface-5">
          {lesson.roadmap && (
            <span className="inline-flex items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 py-0.5 font-medium text-surface-6">
              {lesson.roadmap.track_label}
            </span>
          )}
          {lesson.estimated_minutes !== null && (
            <span className="font-mono tabular-nums">
              {lesson.estimated_minutes} min read
            </span>
          )}
          {lesson.is_completed && lesson.completed_at && (
            <span className="font-mono text-pass">
              Marked complete
            </span>
          )}
          {lesson.is_weak_topic && (
            <span className="inline-flex items-center gap-1 rounded-[4px] border border-weak-topic/45 bg-surface-white px-2 py-0.5 font-medium text-weak-topic">
              WeakTopic
              {lesson.latest_score_percent !== null && (
                <span className="font-mono tabular-nums">
                  · {lesson.latest_score_percent}%
                </span>
              )}
            </span>
          )}
        </div>

        {completionError && (
          <div
            role="alert"
            className="rounded-[5px] border border-weak-border bg-weak-bg px-3.5 py-2.5 text-xs font-medium text-weak"
          >
            {completionError}
          </div>
        )}
      </header>

      <section aria-labelledby="objectives-heading" className="space-y-3">
        <h2
          id="objectives-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
        >
          Learning Objectives
        </h2>
        <ul className="divide-y divide-surface-2 rounded-[6px] border border-surface-2 bg-surface-0">
          {content.objectives.map((objective, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 px-4 py-3 text-sm leading-6 text-surface-6"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="mt-1 shrink-0 text-pass"
              >
                <path
                  d="M3.5 8.5L6.5 11.5L12.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{objective}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="explanation-heading" className="space-y-3">
        <h2
          id="explanation-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
        >
          Core Explanation
        </h2>
        <LessonMarkdown content={content.explanation_markdown} />
      </section>

      <section aria-labelledby="diagram-heading" className="space-y-3">
        <h2
          id="diagram-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
        >
          System Diagram
        </h2>
        <MermaidDiagram definition={content.mermaid_diagram} />
      </section>

      <section aria-labelledby="code-heading" className="space-y-3">
        <h2
          id="code-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
        >
          Annotated Code Example
        </h2>

        <div className="overflow-hidden rounded-[6px] border border-surface-2 bg-surface-0">
          <div className="flex items-center justify-between border-b border-surface-2 bg-surface-white px-4 py-2">
            <span className="font-mono text-xs font-medium text-surface-5">
              {content.annotated_code.language}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyCode(content.annotated_code.code)}
              className="inline-flex h-7 cursor-pointer items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
            >
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-surface-6">
            <code>
              {content.annotated_code.code.split("\n").map((lineText, idx) => (
                <span key={idx} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="w-6 shrink-0 select-none text-right text-surface-4 tabular-nums"
                  >
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre">
                    {lineText === "" ? " " : lineText}
                  </span>
                </span>
              ))}
            </code>
          </pre>
        </div>

        <ol className="divide-y divide-surface-2 rounded-[6px] border border-surface-2 bg-surface-white">
          {content.annotated_code.annotations.map((annotation, idx) => (
            <li
              key={idx}
              className="flex flex-col gap-1 px-4 py-3 text-sm leading-6 sm:flex-row sm:items-baseline sm:gap-3"
            >
              <span className="shrink-0 font-mono text-xs font-medium text-surface-5 tabular-nums">
                Line {annotation.line}
              </span>
              <span className="text-surface-6">{annotation.note}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="pitfalls-heading" className="space-y-3">
        <h2
          id="pitfalls-heading"
          className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
        >
          Common Pitfalls
        </h2>
        <ul className="divide-y divide-surface-2 rounded-[6px] border border-surface-2 bg-surface-white">
          {content.common_pitfalls.map((pitfall, idx) => (
            <li key={idx} className="flex items-start gap-3 px-4 py-3.5">
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="mt-1 shrink-0 text-surface-5"
              >
                <path
                  d="M8 2.25L14 13H2L8 2.25Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M8 6.25V9.25"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="11.25" r="0.75" fill="currentColor" />
              </svg>
              <div className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-surface-6">
                  {pitfall.title}
                </h3>
                <p className="text-sm leading-6 text-surface-5">
                  {pitfall.explanation}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="exercise-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="exercise-heading"
            className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
          >
            Coding Exercise
          </h2>
          <span className="rounded-[4px] border border-surface-2 bg-surface-0 px-2 py-0.5 font-mono text-xs font-medium text-surface-6">
            {PLAYGROUND_LANGUAGE_LABELS[content.playground_exercise.language]}
          </span>
        </div>

        <div className="rounded-[6px] border border-surface-2 bg-surface-0 p-4 space-y-3">
          <p className="text-sm leading-6 text-surface-6">
            {content.playground_exercise.prompt}
          </p>
          <button
            type="button"
            onClick={togglePlayground}
            className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
          >
            {isPlaygroundOpen
              ? "Hide Split Playground"
              : "Practice in Split Playground"}
          </button>
        </div>
      </section>

      <LessonQuickCheck
        key={lesson.id}
        lessonId={lesson.id}
        questions={content.quick_check}
        initialAttempt={lesson.latest_quick_check_attempt ?? null}
        isLessonCompleted={lesson.is_completed}
        onAttemptGraded={(updatedLesson) => {
          setLesson(updatedLesson);
          refreshDashboard();
        }}
      />

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-surface-2 pt-6">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center rounded-[5px] border border-surface-3 bg-surface-white px-3.5 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
        >
          Back to Roadmap
        </Link>

        <CompletionToggleButton
          isCompleted={lesson.is_completed}
          isUpdating={isUpdatingCompletion}
          onToggle={handleToggleCompletion}
        />
      </footer>
    </article>

      <div
        aria-hidden={!isPlaygroundOpen}
        inert={isPlaygroundOpen ? undefined : true}
        className={`min-w-0 overflow-hidden transition-opacity duration-200 ease-out lg:sticky lg:top-20 ${
          isPlaygroundOpen
            ? "mt-6 opacity-100 lg:mt-0"
            : "pointer-events-none max-h-0 opacity-0"
        }`}
      >
        {hasOpenedPlayground && (
          <CodingPlayground
            variant="split"
            lessonId={lesson.id}
            lessonTitle={lesson.title}
            exercisePrompt={content.playground_exercise.prompt}
            initialLanguage={content.playground_exercise.language}
            initialCode={content.playground_exercise.starter_code}
            onClose={() => setIsPlaygroundOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
