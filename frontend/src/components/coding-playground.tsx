"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CodeEditor } from "@/components/code-editor";
import {
  CodeReviewPanel,
  ConsolePane,
  PanelTabBar,
  SubmissionHistoryPanel,
} from "@/components/playground-panels";
import {
  ApiError,
  PLAYGROUND_LANGUAGE_LABELS,
  fetchPlaygroundSubmissions,
  submitPlaygroundReview,
  type CodeReview,
  type PlaygroundLanguage,
  type PlaygroundSubmission,
} from "@/lib/api";
import {
  runPlaygroundCode,
  terminatePlaygroundRunners,
  type PlaygroundRunResult,
  type RunnerPhase,
} from "@/lib/playground-runner";

const STANDALONE_STARTERS: Record<PlaygroundLanguage, string> = {
  javascript: [
    "function groupByTrack(items) {",
    "  const grouped = new Map();",
    "  for (const item of items) {",
    "    const list = grouped.get(item.track) ?? [];",
    "    list.push(item.title);",
    "    grouped.set(item.track, list);",
    "  }",
    "  return Object.fromEntries(grouped);",
    "}",
    "",
    "console.log(groupByTrack([",
    '  { track: "backend", title: "Idempotency Keys" },',
    '  { track: "databases", title: "B-Tree Indexes" },',
    '  { track: "backend", title: "Rate Limiting" },',
    "]));",
  ].join("\n"),
  python: [
    "def summarize_scores(scores):",
    "    if not scores:",
    "        return {'count': 0, 'average': 0.0}",
    "    total = sum(scores)",
    "    return {'count': len(scores), 'average': round(total / len(scores), 1)}",
    "",
    "print(summarize_scores([85, 90, 72]))",
  ].join("\n"),
};

type SplitTab = "console" | "review" | "history";
type StandaloneTab = "review" | "history";

interface RunSnapshot {
  language: PlaygroundLanguage;
  code: string;
  result: PlaygroundRunResult;
}

function buildInitialDrafts(
  initialLanguage: PlaygroundLanguage,
  initialCode?: string,
): Record<PlaygroundLanguage, string> {
  return {
    javascript:
      initialLanguage === "javascript" && initialCode !== undefined
        ? initialCode
        : STANDALONE_STARTERS.javascript,
    python:
      initialLanguage === "python" && initialCode !== undefined
        ? initialCode
        : STANDALONE_STARTERS.python,
  };
}

function combineExecutionOutput(result: PlaygroundRunResult): string | null {
  const parts = [result.stdout.trim(), result.stderr.trim()].filter(
    (part) => part.length > 0,
  );
  return parts.length > 0 ? parts.join("\n") : null;
}

export function CodingPlayground({
  variant,
  lessonId,
  lessonTitle,
  exercisePrompt,
  initialLanguage = "javascript",
  initialCode,
  onClose,
}: {
  variant: "split" | "standalone";
  lessonId?: number;
  lessonTitle?: string;
  exercisePrompt?: string;
  initialLanguage?: PlaygroundLanguage;
  initialCode?: string;
  onClose?: () => void;
}) {
  const editorId = useId();
  const [language, setLanguage] = useState<PlaygroundLanguage>(initialLanguage);
  const [drafts, setDrafts] = useState<Record<PlaygroundLanguage, string>>(() =>
    buildInitialDrafts(initialLanguage, initialCode),
  );

  const [runnerPhase, setRunnerPhase] = useState<RunnerPhase>("idle");
  const [runnerStatusMessage, setRunnerStatusMessage] = useState<string | null>(
    null,
  );
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);
  const runAbortRef = useRef<AbortController | null>(null);

  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [activeReview, setActiveReview] = useState<CodeReview | null>(null);
  const [activeSubmissionId, setActiveSubmissionId] = useState<number | null>(
    null,
  );

  const [submissions, setSubmissions] = useState<PlaygroundSubmission[]>([]);
  const [historyStatus, setHistoryStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyReloadKey, setHistoryReloadKey] = useState(0);

  const [splitTab, setSplitTab] = useState<SplitTab>("console");
  const [standaloneTab, setStandaloneTab] = useState<StandaloneTab>("review");

  const code = drafts[language];
  const isBusyRunning = runnerPhase !== "idle";
  const isSplit = variant === "split";
  const hasFreshRun =
    runSnapshot !== null &&
    runSnapshot.language === language &&
    runSnapshot.code === code;
  const visibleRunResult =
    runSnapshot !== null && runSnapshot.language === language
      ? runSnapshot.result
      : null;

  useEffect(() => {
    return () => {
      runAbortRef.current?.abort();
      terminatePlaygroundRunners();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadHistory() {
      try {
        const response = await fetchPlaygroundSubmissions(
          lessonId,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        setSubmissions(response.submissions);
        setHistoryStatus("ready");
        setHistoryError(null);
      } catch (err) {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        setHistoryStatus("error");
        setHistoryError(
          err instanceof Error
            ? err.message
            : "Unable to load Playground submissions.",
        );
      }
    }

    void loadHistory();

    return () => {
      controller.abort();
    };
  }, [lessonId, historyReloadKey]);

  function selectReviewTab() {
    if (isSplit) {
      setSplitTab("review");
    } else {
      setStandaloneTab("review");
    }
  }

  function handleLanguageSwitch(nextLanguage: PlaygroundLanguage) {
    if (nextLanguage === language || isBusyRunning) return;
    setLanguage(nextLanguage);
    setRunSnapshot(null);
    setReviewError(null);
  }

  function handleCodeChange(nextCode: string) {
    setDrafts((prev) => ({ ...prev, [language]: nextCode }));
  }

  function handleResetStarter() {
    const starter =
      initialCode !== undefined && language === initialLanguage
        ? initialCode
        : STANDALONE_STARTERS[language];
    setDrafts((prev) => ({ ...prev, [language]: starter }));
    setRunSnapshot(null);
    setReviewError(null);
  }

  async function handleRun() {
    if (isBusyRunning) return;
    setReviewError(null);

    if (isSplit) {
      setSplitTab("console");
    }

    const runLanguage = language;
    const runCode = code;
    const controller = new AbortController();
    runAbortRef.current = controller;

    const result = await runPlaygroundCode({
      language: runLanguage,
      code: runCode,
      signal: controller.signal,
      onPhase: (phase, message) => {
        setRunnerPhase(phase);
        setRunnerStatusMessage(message ?? null);
      },
    });

    if (runAbortRef.current === controller) {
      runAbortRef.current = null;
    }

    setRunnerPhase("idle");
    setRunnerStatusMessage(null);
    setRunSnapshot({ language: runLanguage, code: runCode, result });
  }

  function handleStop() {
    runAbortRef.current?.abort();
  }

  async function handleRequestReview() {
    if (isReviewing || code.trim() === "") {
      if (code.trim() === "") {
        setReviewError("Write some code before requesting a CodeReview.");
      }
      return;
    }

    setIsReviewing(true);
    setReviewError(null);

    const freshResult = hasFreshRun && runSnapshot ? runSnapshot.result : null;

    try {
      const response = await submitPlaygroundReview({
        language,
        code,
        lesson_id: lessonId ?? null,
        execution_output: freshResult
          ? combineExecutionOutput(freshResult)
          : null,
        execution_error: freshResult?.error ?? null,
      });

      const created = response.submission;
      setActiveReview(created.review);
      setActiveSubmissionId(created.id);
      setSubmissions((prev) => [created, ...prev]);
      selectReviewTab();
    } catch (err) {
      if (err instanceof ApiError) {
        setReviewError(err.message);
      } else {
        setReviewError("Unable to complete CodeReview right now. Please retry.");
      }
    } finally {
      setIsReviewing(false);
    }
  }

  function handleSelectSubmission(submission: PlaygroundSubmission) {
    setLanguage(submission.language);
    setDrafts((prev) => ({ ...prev, [submission.language]: submission.code }));
    setActiveSubmissionId(submission.id);
    setActiveReview(submission.review);
    setReviewError(null);

    if (
      submission.execution_output !== null ||
      submission.execution_error !== null
    ) {
      setRunSnapshot({
        language: submission.language,
        code: submission.code,
        result: {
          stdout: submission.execution_output ?? "",
          stderr: "",
          error: submission.execution_error,
          timedOut: false,
          durationMs: 0,
        },
      });
    } else {
      setRunSnapshot(null);
    }

    selectReviewTab();
  }

  const toolbar = (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[6px] border border-surface-2 bg-surface-white px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Playground language"
          className="inline-flex rounded-[5px] border border-surface-2 bg-surface-0 p-0.5"
        >
          {(["javascript", "python"] as const).map((lang) => {
            const active = language === lang;
            return (
              <button
                key={lang}
                type="button"
                aria-pressed={active}
                disabled={isBusyRunning}
                onClick={() => handleLanguageSwitch(lang)}
                className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                  active
                    ? "bg-surface-6 text-surface-white"
                    : "text-surface-5 hover:text-surface-6"
                }`}
              >
                {PLAYGROUND_LANGUAGE_LABELS[lang]}
              </button>
            );
          })}
        </div>

        {(isSplit || initialCode !== undefined) && (
          <button
            type="button"
            disabled={isBusyRunning}
            onClick={handleResetStarter}
            className="inline-flex h-7 cursor-pointer items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:opacity-50"
          >
            Reset starter
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isBusyRunning ? (
          <button
            type="button"
            onClick={handleStop}
            className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-weak-border bg-weak-bg px-3 text-xs font-medium text-weak transition-colors duration-150 hover:bg-surface-white"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleRun()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <path d="M3 2.25L9.5 6L3 9.75V2.25Z" fill="currentColor" />
            </svg>
            Run
          </button>
        )}

        <button
          type="button"
          disabled={isReviewing || isBusyRunning}
          onClick={() => void handleRequestReview()}
          className="inline-flex h-8 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3.5 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isReviewing ? "Reviewing..." : "Request CodeReview"}
        </button>

        {isSplit && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-surface-2 bg-surface-0 px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
          >
            Close
          </button>
        )}
      </div>
    </div>
  );

  const errorBanner = reviewError ? (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-weak-border bg-weak-bg px-3.5 py-2.5 text-xs text-weak"
    >
      <span>{reviewError}</span>
      <button
        type="button"
        onClick={() => void handleRequestReview()}
        className="cursor-pointer font-semibold underline underline-offset-4"
      >
        Retry
      </button>
    </div>
  ) : null;

  const consolePane = (
    <ConsolePane
      runnerPhase={runnerPhase}
      statusMessage={runnerStatusMessage}
      runResult={visibleRunResult}
      isStale={visibleRunResult !== null && !hasFreshRun}
      onClear={() => setRunSnapshot(null)}
    />
  );

  const reviewPanel = (
    <CodeReviewPanel review={activeReview} isSubmitting={isReviewing} />
  );

  const historyPanel = (
    <SubmissionHistoryPanel
      submissions={submissions}
      status={historyStatus}
      error={historyError}
      activeSubmissionId={activeSubmissionId}
      onSelect={handleSelectSubmission}
      onRetry={() => {
        setHistoryStatus("loading");
        setHistoryReloadKey((k) => k + 1);
      }}
    />
  );

  const editor = (
    <CodeEditor
      id={editorId}
      label={`${PLAYGROUND_LANGUAGE_LABELS[language]} code editor`}
      language={language}
      value={code}
      onChange={handleCodeChange}
      onRun={() => void handleRun()}
      minHeightClass={isSplit ? "min-h-[250px]" : "min-h-[340px]"}
    />
  );

  if (isSplit) {
    return (
      <section
        aria-label="Lesson Coding Playground"
        className="flex flex-col gap-3 rounded-[6px] border border-surface-2 bg-surface-0 p-4"
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-surface-6">
              Coding Playground
            </h2>
            {lessonTitle && (
              <span className="truncate font-mono text-[11px] text-surface-5">
                {lessonTitle}
              </span>
            )}
          </div>
          {exercisePrompt && (
            <p className="text-xs leading-5 text-surface-5">{exercisePrompt}</p>
          )}
        </div>

        {toolbar}
        {errorBanner}
        {editor}

        <div className="space-y-2.5">
          <PanelTabBar
            ariaLabel="Playground output panels"
            tabs={[
              { id: "console", label: "Console" },
              { id: "review", label: "CodeReview" },
              { id: "history", label: `History (${submissions.length})` },
            ]}
            activeTab={splitTab}
            onSelect={setSplitTab}
          />

          {splitTab === "console" && consolePane}
          {splitTab === "review" && reviewPanel}
          {splitTab === "history" && historyPanel}
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="border-b border-surface-2 pb-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-surface-6">
          Coding Playground
        </h1>
        <p className="mt-1 text-sm text-surface-5">
          Run JavaScript and Python locally in isolated browser Web Workers, then request a structured Gemini CodeReview.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
        <div className="space-y-3">
          {toolbar}
          {errorBanner}
          {editor}
          {consolePane}
        </div>

        <aside className="space-y-3">
          <PanelTabBar
            ariaLabel="Review and submission history"
            tabs={[
              { id: "review", label: "CodeReview" },
              { id: "history", label: `History (${submissions.length})` },
            ]}
            activeTab={standaloneTab}
            onSelect={setStandaloneTab}
          />

          {standaloneTab === "review" ? reviewPanel : historyPanel}
        </aside>
      </div>
    </div>
  );
}
