import type { PlaygroundLanguage } from "@/lib/api";

export const EXECUTION_TIMEOUT_MS = 4000;
export const PYODIDE_LOAD_TIMEOUT_MS = 60000;

const TIMEOUT_ERROR_MESSAGE =
  "Execution timed out after 4.0 seconds. Check for infinite loops or long-running operations.";
const ABORT_ERROR_MESSAGE = "Execution stopped by Learner.";

export type RunnerPhase = "idle" | "loading-python" | "running";

export interface PlaygroundRunResult {
  stdout: string;
  stderr: string;
  error: string | null;
  timedOut: boolean;
  durationMs: number;
}

export interface RunPlaygroundOptions {
  language: PlaygroundLanguage;
  code: string;
  signal?: AbortSignal;
  onPhase?: (phase: RunnerPhase, statusMessage?: string) => void;
}

type WorkerInboundMessage =
  | { type: "status"; stage: string; message: string }
  | { type: "ready" }
  | { type: "running" }
  | { type: "output"; stream: "stdout" | "stderr"; line: string }
  | { type: "done"; error: string | null };

let cachedPythonWorker: Worker | null = null;
let pythonRuntimeReady = false;

function disposePythonWorker(): void {
  if (cachedPythonWorker) {
    cachedPythonWorker.terminate();
    cachedPythonWorker = null;
  }
  pythonRuntimeReady = false;
}

export function terminatePlaygroundRunners(): void {
  disposePythonWorker();
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

function createWorkerRunSession(
  worker: Worker,
  options: RunPlaygroundOptions,
  resolve: (result: PlaygroundRunResult) => void,
  onCleanup: (terminateWorker: boolean) => void,
) {
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];
  let startedAt = nowMs();
  let settled = false;

  const finish = (
    error: string | null,
    timedOut: boolean,
    terminateWorker: boolean,
  ) => {
    if (settled) return;
    settled = true;
    options.signal?.removeEventListener("abort", handleAbort);
    worker.onmessage = null;
    worker.onerror = null;
    onCleanup(terminateWorker);
    options.onPhase?.("idle");
    resolve({
      stdout: stdoutLines.join("\n"),
      stderr: stderrLines.join("\n"),
      error,
      timedOut,
      durationMs: Math.round(nowMs() - startedAt),
    });
  };

  const handleAbort = () => {
    finish(ABORT_ERROR_MESSAGE, false, true);
  };

  if (options.signal?.aborted) {
    finish(ABORT_ERROR_MESSAGE, false, false);
    return null;
  }

  options.signal?.addEventListener("abort", handleAbort, { once: true });

  return {
    resetClock() {
      startedAt = nowMs();
    },
    pushOutput(stream: "stdout" | "stderr", line: string) {
      if (stream === "stderr") {
        stderrLines.push(line);
      } else {
        stdoutLines.push(line);
      }
    },
    finish,
  };
}

function runJavaScriptInWorker(
  options: RunPlaygroundOptions,
): Promise<PlaygroundRunResult> {
  return new Promise((resolve) => {
    const worker = new Worker("/workers/js-runner.worker.js");
    let timerId: number | null = null;

    const session = createWorkerRunSession(worker, options, resolve, () => {
      if (timerId !== null) window.clearTimeout(timerId);
      worker.terminate();
    });

    if (!session) {
      worker.terminate();
      return;
    }

    options.onPhase?.("running", "Running JavaScript...");
    timerId = window.setTimeout(() => {
      session.finish(TIMEOUT_ERROR_MESSAGE, true, true);
    }, EXECUTION_TIMEOUT_MS);

    worker.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
      const msg = event.data;
      if (msg.type === "output") {
        session.pushOutput(msg.stream, msg.line);
      } else if (msg.type === "done") {
        session.finish(msg.error ?? null, false, true);
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      session.finish(
        event.message || "JavaScript Web Worker encountered an error.",
        false,
        true,
      );
    };

    worker.postMessage({ type: "run", code: options.code });
  });
}

function runPythonInWorker(
  options: RunPlaygroundOptions,
): Promise<PlaygroundRunResult> {
  return new Promise((resolve) => {
    if (!cachedPythonWorker) {
      cachedPythonWorker = new Worker("/workers/py-runner.worker.js");
      pythonRuntimeReady = false;
    }

    const worker = cachedPythonWorker;
    let loadTimerId: number | null = null;
    let execTimerId: number | null = null;

    const session = createWorkerRunSession(
      worker,
      options,
      resolve,
      (terminateWorker) => {
        if (loadTimerId !== null) window.clearTimeout(loadTimerId);
        if (execTimerId !== null) window.clearTimeout(execTimerId);
        if (terminateWorker) disposePythonWorker();
      },
    );

    if (!session) return;

    const startExecutionTimer = () => {
      if (loadTimerId !== null) {
        window.clearTimeout(loadTimerId);
        loadTimerId = null;
      }
      session.resetClock();
      options.onPhase?.("running", "Running Python...");
      if (execTimerId === null) {
        execTimerId = window.setTimeout(() => {
          session.finish(TIMEOUT_ERROR_MESSAGE, true, true);
        }, EXECUTION_TIMEOUT_MS);
      }
    };

    if (!pythonRuntimeReady) {
      options.onPhase?.(
        "loading-python",
        "Loading Python runtime (Pyodide ~10 MB)...",
      );
      loadTimerId = window.setTimeout(() => {
        session.finish(
          "Timed out while loading the Python (Pyodide) runtime. Check your network connection and retry.",
          true,
          true,
        );
      }, PYODIDE_LOAD_TIMEOUT_MS);
    } else {
      options.onPhase?.("running", "Running Python...");
    }

    worker.onmessage = (event: MessageEvent<WorkerInboundMessage>) => {
      const msg = event.data;
      if (msg.type === "status") {
        options.onPhase?.("loading-python", msg.message);
      } else if (msg.type === "ready") {
        pythonRuntimeReady = true;
      } else if (msg.type === "running") {
        pythonRuntimeReady = true;
        startExecutionTimer();
      } else if (msg.type === "output") {
        session.pushOutput(msg.stream, msg.line);
      } else if (msg.type === "done") {
        session.finish(msg.error ?? null, false, false);
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      session.finish(
        event.message || "Python Web Worker encountered an unexpected error.",
        false,
        true,
      );
    };

    worker.postMessage({ type: "run", code: options.code });
  });
}

export async function runPlaygroundCode(
  options: RunPlaygroundOptions,
): Promise<PlaygroundRunResult> {
  if (typeof Worker === "undefined") {
    return {
      stdout: "",
      stderr: "",
      error: "Web Workers are not supported in this browser.",
      timedOut: false,
      durationMs: 0,
    };
  }

  return options.language === "python"
    ? runPythonInWorker(options)
    : runJavaScriptInWorker(options);
}
