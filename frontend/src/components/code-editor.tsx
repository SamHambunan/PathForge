"use client";

import { useId, useMemo, useRef } from "react";
import type { PlaygroundLanguage } from "@/lib/api";

type TokenKind =
  | "plain"
  | "comment"
  | "string"
  | "keyword"
  | "builtin"
  | "number";

interface Token {
  kind: TokenKind;
  value: string;
}

const JS_KEYWORDS = new Set([
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "default",
  "delete",
  "do",
  "else",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "let",
  "new",
  "null",
  "of",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "yield",
]);

const JS_BUILTINS = new Set([
  "Array",
  "Boolean",
  "console",
  "Date",
  "Error",
  "JSON",
  "Map",
  "Math",
  "Number",
  "Object",
  "Promise",
  "Set",
  "String",
]);

const PY_KEYWORDS = new Set([
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "False",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "None",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "True",
  "try",
  "while",
  "with",
  "yield",
]);

const PY_BUILTINS = new Set([
  "abs",
  "all",
  "any",
  "bool",
  "dict",
  "enumerate",
  "float",
  "int",
  "len",
  "list",
  "max",
  "min",
  "print",
  "range",
  "set",
  "sorted",
  "str",
  "sum",
  "tuple",
  "type",
  "ValueError",
  "zip",
]);

function tokenizeLine(line: string, language: PlaygroundLanguage): Token[] {
  const keywords = language === "python" ? PY_KEYWORDS : JS_KEYWORDS;
  const builtins = language === "python" ? PY_BUILTINS : JS_BUILTINS;
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    const next = line[i + 1];

    if (
      (language === "python" && ch === "#") ||
      (language === "javascript" && ch === "/" && next === "/")
    ) {
      tokens.push({ kind: "comment", value: line.slice(i) });
      break;
    }

    if (
      language === "python" &&
      (ch === '"' || ch === "'") &&
      line.slice(i, i + 3) === ch.repeat(3)
    ) {
      const quote = ch.repeat(3);
      const end = line.indexOf(quote, i + 3);
      if (end !== -1) {
        tokens.push({ kind: "string", value: line.slice(i, end + 3) });
        i = end + 3;
        continue;
      }
      tokens.push({ kind: "string", value: line.slice(i) });
      break;
    }

    if (
      ch === '"' ||
      ch === "'" ||
      (language === "javascript" && ch === "`")
    ) {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === "\\") {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      tokens.push({ kind: "string", value: line.slice(i, j) });
      i = j;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9a-fA-FxXoObB._]/.test(line[j])) {
        j += 1;
      }
      tokens.push({ kind: "number", value: line.slice(i, j) });
      i = j;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_$]/.test(line[j])) {
        j += 1;
      }
      const word = line.slice(i, j);
      const kind: TokenKind = keywords.has(word)
        ? "keyword"
        : builtins.has(word)
          ? "builtin"
          : "plain";
      tokens.push({ kind, value: word });
      i = j;
      continue;
    }

    let j = i + 1;
    while (
      j < line.length &&
      !/[A-Za-z0-9_$"'`#/]/.test(line[j])
    ) {
      j += 1;
    }
    tokens.push({ kind: "plain", value: line.slice(i, j) });
    i = j;
  }

  return tokens;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: "text-surface-6",
  comment: "italic text-surface-5",
  string: "text-pass",
  keyword: "font-semibold text-surface-6",
  builtin: "font-medium text-[#3f3f46]",
  number: "text-[#0f766e]",
};

export function CodeEditor({
  id,
  label,
  language,
  value,
  onChange,
  onRun,
  disabled = false,
  minHeightClass = "min-h-[260px]",
}: {
  id: string;
  label: string;
  language: PlaygroundLanguage;
  value: string;
  onChange: (nextValue: string) => void;
  onRun?: () => void;
  disabled?: boolean;
  minHeightClass?: string;
}) {
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const lines = useMemo(() => {
    const split = value.split("\n");
    return split.length > 0 ? split : [""];
  }, [value]);

  const highlightedLines = useMemo(
    () => lines.map((line) => tokenizeLine(line, language)),
    [lines, language],
  );

  function handleScroll(event: React.UIEvent<HTMLTextAreaElement>) {
    const target = event.currentTarget;
    if (preRef.current) {
      preRef.current.scrollTop = target.scrollTop;
      preRef.current.scrollLeft = target.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = target.scrollTop;
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      event.currentTarget.blur();
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      onRun?.();
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange(nextValue);

      window.requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  }

  return (
    <div className="overflow-hidden rounded-[6px] border border-surface-2 bg-surface-white focus-within:border-surface-6">
      <div className={`relative flex ${minHeightClass}`}>
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-11 shrink-0 select-none overflow-hidden border-r border-surface-2 bg-surface-0 py-3 pr-2.5 text-right font-mono text-[12px] leading-6 text-surface-5 tabular-nums"
        >
          {lines.map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        <div className="relative min-w-0 flex-1 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-3 font-mono text-[13px] leading-6 text-surface-6"
          >
            <code>
              {highlightedLines.map((tokens, lineIdx) => (
                <div key={lineIdx} className="min-h-[24px]">
                  {tokens.length === 0 ? (
                    " "
                  ) : (
                    tokens.map((token, tokenIdx) => (
                      <span key={tokenIdx} className={TOKEN_CLASSES[token.kind]}>
                        {token.value}
                      </span>
                    ))
                  )}
                </div>
              ))}
            </code>
          </pre>

          <textarea
            id={id}
            aria-label={label}
            aria-describedby={hintId}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            className="relative z-10 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-3 font-mono text-[13px] leading-6 text-transparent caret-surface-6 selection:bg-surface-6/15 focus:outline-none disabled:cursor-not-allowed"
          />
        </div>
      </div>

      <p
        id={hintId}
        className="border-t border-surface-2 bg-surface-0 px-3 py-1.5 font-mono text-[11px] text-surface-5"
      >
        Tab inserts 2 spaces · Esc exits editor · Ctrl/Cmd + Enter runs
      </p>
    </div>
  );
}
