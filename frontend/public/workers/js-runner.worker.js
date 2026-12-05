"use strict";

const MAX_OUTPUT_LINES = 500;
let emittedLines = 0;
let truncatedNotified = false;

function formatValue(value) {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  if (typeof value === "string") return value;
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint" ||
    typeof value === "symbol"
  ) {
    return String(value);
  }
  if (value instanceof Error) {
    return value.stack || `${value.name}: ${value.message}`;
  }
  if (typeof value === "function") {
    return `[Function ${value.name || "anonymous"}]`;
  }
  if (typeof value === "object") {
    const ancestors = [];
    try {
      return JSON.stringify(value, function (_key, nested) {
        if (typeof nested === "bigint") return `${nested}n`;
        if (typeof nested !== "object" || nested === null) return nested;
        while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
          ancestors.pop();
        }
        if (ancestors.includes(nested)) return "[Circular]";
        ancestors.push(nested);
        return nested;
      });
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  return String(value);
}

function emit(stream, args) {
  if (emittedLines >= MAX_OUTPUT_LINES) {
    if (!truncatedNotified) {
      truncatedNotified = true;
      self.postMessage({
        type: "output",
        stream: "stderr",
        line: `[Output truncated after ${MAX_OUTPUT_LINES} lines]`,
      });
    }
    return;
  }

  emittedLines += 1;
  const line = args.map((item) => formatValue(item)).join(" ");
  self.postMessage({ type: "output", stream, line });
}

console.log = (...args) => emit("stdout", args);
console.info = (...args) => emit("stdout", args);
console.debug = (...args) => emit("stdout", args);
console.warn = (...args) => emit("stderr", args);
console.error = (...args) => emit("stderr", args);

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

self.onmessage = async (event) => {
  const payload = event.data || {};
  if (payload.type !== "run") return;

  emittedLines = 0;
  truncatedNotified = false;

  try {
    const fn = new AsyncFunction(String(payload.code ?? ""));
    const result = await fn();
    if (result !== undefined) {
      emit("stdout", [result]);
    }
    self.postMessage({ type: "done", error: null });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.stack || `${err.name}: ${err.message}`
        : formatValue(err);
    self.postMessage({ type: "done", error: message });
  }
};
