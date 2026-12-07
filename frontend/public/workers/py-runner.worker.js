/* global importScripts, loadPyodide */
"use strict";

const PYODIDE_BASE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/";
const MAX_OUTPUT_LINES = 500;

let pyodidePromise = null;

function createLineEmitter(stream, state) {
  return (text) => {
    const lines = String(text).split(/\r?\n/);
    for (const line of lines) {
      if (state.count >= MAX_OUTPUT_LINES) {
        if (!state.truncated) {
          state.truncated = true;
          self.postMessage({
            type: "output",
            stream: "stderr",
            line: `[Output truncated after ${MAX_OUTPUT_LINES} lines]`,
          });
        }
        return;
      }
      state.count += 1;
      self.postMessage({ type: "output", stream, line });
    }
  };
}

async function ensurePyodide() {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      self.postMessage({
        type: "status",
        stage: "downloading",
        message: "Downloading Python runtime (Pyodide ~10 MB)...",
      });
      importScripts(`${PYODIDE_BASE_URL}pyodide.js`);

      self.postMessage({
        type: "status",
        stage: "initializing",
        message: "Initializing Python interpreter...",
      });
      const instance = await loadPyodide({ indexURL: PYODIDE_BASE_URL });
      self.postMessage({ type: "ready" });
      return instance;
    })().catch((err) => {
      pyodidePromise = null;
      throw err;
    });
  }

  return pyodidePromise;
}

self.onmessage = async (event) => {
  const payload = event.data || {};
  if (payload.type !== "run") return;

  let pyodide;
  try {
    pyodide = await ensurePyodide();
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load Python runtime.";
    self.postMessage({
      type: "done",
      error: `Unable to load Pyodide runtime: ${message}`,
    });
    return;
  }

  const outputState = { count: 0, truncated: false };
  pyodide.setStdout({ batched: createLineEmitter("stdout", outputState) });
  pyodide.setStderr({ batched: createLineEmitter("stderr", outputState) });

  self.postMessage({ type: "running" });

  // Run each snippet in a fresh Python dict namespace so globals never leak across runs.
  const globals = pyodide.globals.get("dict")();
  try {
    await pyodide.runPythonAsync(String(payload.code ?? ""), { globals });
    self.postMessage({ type: "done", error: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    self.postMessage({ type: "done", error: message });
  } finally {
    globals.destroy();
  }
};
