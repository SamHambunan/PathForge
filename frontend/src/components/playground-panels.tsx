"use client";

import type {
  CodeReview,
  CodeReviewBug,
  PlaygroundSubmission,
} from "@/lib/api";
import type { PlaygroundRunResult, RunnerPhase } from "@/lib/playground-runner";

const SEVERITY_CLASSES: Record<CodeReviewBug["severity"], string> = {
  critical: "border-weak-border bg-weak-bg text-weak",
  high: "border-weak-border bg-weak-bg text-weak",
  medium: "border-surface-3 bg-surface-1 text-surface-6",
  low: "border-surface-2 bg-surface-0 text-surface-5",
};

function scoreClasses(score: number): string {
  return score >= 70
    ? "border-pass/40 bg-pass/10 text-pass"
    : "border-weak-border bg-weak-bg text-weak";
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PanelTabBar<T extends string>({
  ariaLabel,
  tabs,
  activeTab,
  onSelect,
}: {
  ariaLabel: string;
  tabs: ReadonlyArray<{ id: T; label: string }>;
  activeTab: T;
  onSelect: (tabId: T) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 border-b border-surface-2"
    >
      {tabs.map((tab) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(tab.id)}
            className={`cursor-pointer border-b-2 px-3 py-2 text-xs font-medium transition-colors duration-150 ${
              selected
                ? "border-surface-6 text-surface-6"
                : "border-transparent text-surface-5 hover:text-surface-6"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function ConsolePane({
  runnerPhase,
  statusMessage,
  runResult,
  isStale,
  onClear,
}: {
  runnerPhase: RunnerPhase;
  statusMessage: string | null;
  runResult: PlaygroundRunResult | null;
  isStale: boolean;
  onClear: () => void;
}) {
  const hasOutput =
    runResult !== null &&
    (runResult.stdout.length > 0 ||
      runResult.stderr.length > 0 ||
      runResult.error !== null);

  const badge =
    runnerPhase === "loading-python"
      ? {
          label: "Loading Pyodide",
          cls: "border-surface-3 bg-surface-1 text-surface-6",
        }
      : runnerPhase === "running"
        ? {
            label: "Running",
            cls: "border-surface-3 bg-surface-1 text-surface-6",
          }
        : runResult === null
          ? {
              label: "Ready",
              cls: "border-surface-2 bg-surface-0 text-surface-5",
            }
          : runResult.timedOut
            ? {
                label: "Timed Out",
                cls: "border-weak-border bg-weak-bg text-weak",
              }
            : runResult.error
              ? {
                  label: "Runtime Error",
                  cls: "border-weak-border bg-weak-bg text-weak",
                }
              : {
                  label: "Passed",
                  cls: "border-pass/40 bg-pass/10 text-pass",
                };

  return (
    <div
      data-testid="playground-console"
      className="rounded-[6px] border border-surface-2 bg-surface-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-2 bg-surface-white px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold text-surface-6">Console</span>
          <span
            className={`inline-flex items-center rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium ${badge.cls}`}
          >
            {badge.label}
          </span>
          {runResult !== null && runnerPhase === "idle" && (
            <span className="font-mono text-[11px] text-surface-5 tabular-nums">
              {runResult.durationMs} ms
            </span>
          )}
          {isStale && runResult !== null && runnerPhase === "idle" && (
            <span className="text-[11px] text-surface-5">
              Edited since last run
            </span>
          )}
        </div>

        {runResult !== null && runnerPhase === "idle" && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-6 cursor-pointer items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2 text-[11px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
          >
            Clear
          </button>
        )}
      </div>

      <div
        aria-live="polite"
        data-testid="playground-console-output"
        className="max-h-[240px] min-h-[120px] overflow-auto p-3.5 font-mono text-[12.5px] leading-6"
      >
        {runnerPhase === "loading-python" && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs text-surface-6">
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-surface-3 border-t-surface-6"
              />
              <span>
                {statusMessage ??
                  "Downloading Python runtime (Pyodide ~10 MB) on first run..."}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-surface-6" />
            </div>
          </div>
        )}

        {runnerPhase === "running" && (
          <div className="flex items-center gap-2 text-xs text-surface-6">
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-surface-3 border-t-surface-6"
            />
            <span>{statusMessage ?? "Executing inside Web Worker..."}</span>
          </div>
        )}

        {runnerPhase === "idle" && runResult === null && (
          <p className="text-xs text-surface-5">
            Run JavaScript or Python in an isolated browser Web Worker (4s hard timeout).
          </p>
        )}

        {runnerPhase === "idle" && runResult !== null && !hasOutput && (
          <p className="text-xs text-surface-5">
            Execution finished with no stdout output.
          </p>
        )}

        {runnerPhase === "idle" && runResult !== null && (
          <div className="space-y-2">
            {runResult.stdout.length > 0 && (
              <pre className="whitespace-pre-wrap break-words text-surface-6">
                {runResult.stdout}
              </pre>
            )}
            {runResult.stderr.length > 0 && (
              <pre className="whitespace-pre-wrap break-words text-weak">
                {runResult.stderr}
              </pre>
            )}
            {runResult.error !== null && (
              <pre className="rounded-[4px] border border-weak-border bg-weak-bg p-2.5 whitespace-pre-wrap break-words text-weak">
                {runResult.error}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function CodeReviewPanel({
  review,
  isSubmitting,
}: {
  review: CodeReview | null;
  isSubmitting: boolean;
}) {
  if (isSubmitting) {
    return (
      <div
        aria-busy="true"
        className="space-y-3 rounded-[6px] border border-surface-2 bg-surface-0 p-4"
      >
        <div className="flex items-center justify-between">
          <div className="h-5 w-36 animate-pulse rounded bg-surface-2" />
          <div className="h-6 w-16 animate-pulse rounded bg-surface-2" />
        </div>
        <div className="h-4 w-full animate-pulse rounded bg-surface-1" />
        <div className="h-4 w-4/5 animate-pulse rounded bg-surface-1" />
        <div className="h-20 w-full animate-pulse rounded bg-surface-1" />
      </div>
    );
  }

  if (!review) {
    return (
      <div className="rounded-[6px] border border-surface-2 bg-surface-0 p-5">
        <h3 className="text-sm font-semibold text-surface-6">
          Structured AI CodeReview
        </h3>
        <p className="mt-1.5 text-sm leading-6 text-surface-5">
          Run your code and request a CodeReview to receive rubric scores for correctness, readability, and maintainability along with bug findings and next steps.
        </p>
      </div>
    );
  }

  const dimensions: Array<{ label: string; score: number; feedback: string }> = [
    { label: "Correctness", ...review.correctness },
    { label: "Readability", ...review.readability },
    { label: "Maintainability", ...review.maintainability },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-[6px] border border-surface-2 bg-surface-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-surface-6">
            CodeReview Summary
          </h3>
          <span
            className={`inline-flex items-center rounded-[4px] border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums ${scoreClasses(review.overall_score)}`}
          >
            {review.overall_score}/100
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-surface-6">{review.summary}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {dimensions.map((dimension) => (
          <div
            key={dimension.label}
            className="rounded-[6px] border border-surface-2 bg-surface-0 p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-surface-6">
                {dimension.label}
              </span>
              <span className="font-mono text-xs font-semibold text-surface-6 tabular-nums">
                {dimension.score}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-5 text-surface-5">
              {dimension.feedback}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-2 rounded-[6px] border border-surface-2 bg-surface-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold text-surface-6">
            Bugs &amp; Edge Cases
          </h4>
          <span className="font-mono text-[11px] text-surface-5 tabular-nums">
            {review.bugs.length} found
          </span>
        </div>

        {review.bugs.length === 0 ? (
          <p className="text-xs leading-5 text-pass">
            No blocking bugs identified in this snapshot.
          </p>
        ) : (
          <ul className="divide-y divide-surface-2">
            {review.bugs.map((bug, idx) => (
              <li key={idx} className="space-y-1.5 py-2.5 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${SEVERITY_CLASSES[bug.severity]}`}
                  >
                    {bug.severity}
                  </span>
                  {bug.line_hint && (
                    <span className="font-mono text-[11px] text-surface-5">
                      {bug.line_hint}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-5 text-surface-6">
                  {bug.description}
                </p>
                <p className="text-xs leading-5 text-surface-5">
                  <span className="font-medium text-surface-6">Fix: </span>
                  {bug.fix_suggestion}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 rounded-[6px] border border-surface-2 bg-surface-0 p-4">
        <h4 className="text-xs font-semibold text-surface-6">Next Steps</h4>
        <ul className="space-y-1.5">
          {review.next_steps.map((step, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-xs leading-5 text-surface-6"
            >
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-surface-6" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SubmissionHistoryPanel({
  submissions,
  status,
  error,
  activeSubmissionId,
  onSelect,
  onRetry,
}: {
  submissions: PlaygroundSubmission[];
  status: "loading" | "ready" | "error";
  error: string | null;
  activeSubmissionId: number | null;
  onSelect: (submission: PlaygroundSubmission) => void;
  onRetry: () => void;
}) {
  if (status === "loading") {
    return (
      <div className="space-y-2" aria-busy="true">
        <div className="h-16 w-full animate-pulse rounded-[6px] bg-surface-1" />
        <div className="h-16 w-full animate-pulse rounded-[6px] bg-surface-1" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        role="alert"
        className="rounded-[6px] border border-weak-border bg-weak-bg p-4 text-xs text-weak"
      >
        <p>{error ?? "Unable to load Playground history."}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 cursor-pointer font-medium underline underline-offset-4"
        >
          Retry
        </button>
      </div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="rounded-[6px] border border-surface-2 bg-surface-0 p-5 text-xs leading-5 text-surface-5">
        No saved PlaygroundSubmissions yet. Request a CodeReview to save a snapshot and review score.
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {submissions.map((item) => {
        const isSelected = activeSubmissionId === item.id;
        const score = item.review?.overall_score ?? null;

        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              aria-current={isSelected ? "true" : undefined}
              className={`w-full cursor-pointer rounded-[6px] border px-3.5 py-2.5 text-left transition-colors duration-150 ${
                isSelected
                  ? "border-surface-6 bg-surface-white"
                  : "border-surface-2 bg-surface-0 hover:bg-surface-white"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded-[4px] border border-surface-2 bg-surface-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-surface-6">
                    {item.language_label}
                  </span>
                  <span className="truncate text-xs font-medium text-surface-6">
                    {item.lesson ? item.lesson.title : "Standalone practice"}
                  </span>
                </div>
                {score !== null && (
                  <span
                    className={`shrink-0 rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${scoreClasses(score)}`}
                  >
                    {score}/100
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-surface-5">
                <span className="truncate font-mono">
                  {item.code.split("\n")[0]?.trim() || "(empty)"}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatTimestamp(item.created_at)}
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
