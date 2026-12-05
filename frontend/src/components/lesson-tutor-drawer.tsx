"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LessonMarkdown } from "@/components/lesson-markdown";
import { fetchTutorMessages, sendTutorMessage, type TutorMessage } from "@/lib/api";

type HistoryState =
  | { status: "idle" | "loading" | "ready" }
  | { status: "error"; message: string };

const questionClass = "ml-auto w-fit max-w-[90%] rounded-lg bg-surface-1 px-3.5 py-2.5 text-sm leading-6 whitespace-pre-wrap wrap-anywhere";
const secondaryButtonClass = "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[5px] border border-surface-3 bg-surface-white px-3 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1";
const fullWidthViewport = "(width < 48rem)";

function showDrawer(panel: HTMLDialogElement, fullWidth: boolean) {
  if (fullWidth) {
    panel.showModal();
  } else {
    panel.show();
  }
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function LessonTutorDrawer({
  lessonId,
  lessonTitle,
}: {
  lessonId: number;
  lessonTitle: string;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<HistoryState>({ status: "idle" });
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const canSend = history.status === "ready" && !pendingQuestion && draft.trim() !== "";

  async function loadHistory() {
    setHistory({ status: "loading" });

    try {
      const response = await fetchTutorMessages(lessonId);
      setMessages(response.messages);
      setHistory({ status: "ready" });
    } catch (error) {
      setHistory({
        status: "error",
        message: errorMessage(error, "Unable to load the conversation."),
      });
    }
  }

  function closeDrawer() {
    drawer.current?.close();
    setIsOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function openDrawer() {
    if (!drawer.current) return;
    showDrawer(drawer.current, window.matchMedia(fullWidthViewport).matches);
    setIsOpen(true);
    if (history.status === "idle") void loadHistory();
  }

  useEffect(() => {
    if (!isOpen) return;

    const viewport = window.matchMedia(fullWidthViewport);
    composer.current?.focus({ preventScroll: true });

    function handleViewportChange(event: MediaQueryListEvent) {
      const panel = drawer.current;
      if (!panel?.open) return;

      panel.close();
      showDrawer(panel, event.matches);
      composer.current?.focus({ preventScroll: true });
    }

    function handleEscape(event: KeyboardEvent) {
      if (viewport.matches || event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      closeDrawer();
    }

    viewport.addEventListener("change", handleViewportChange);
    document.addEventListener("keydown", handleEscape);
    return () => {
      viewport.removeEventListener("change", handleViewportChange);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && scrollArea.current) {
      scrollArea.current.scrollTop = scrollArea.current.scrollHeight;
    }
  }, [isOpen, messages, pendingQuestion]);

  async function sendQuestion() {
    if (!canSend) return;

    const question = draft.trim();
    composer.current?.focus({ preventScroll: true });
    setPendingQuestion(question);
    setSendError(null);

    try {
      const response = await sendTutorMessage(lessonId, question);
      setMessages((previous) => [...previous, ...response.messages]);
      setDraft("");
    } catch (error) {
      setSendError(errorMessage(error, "Unable to send your question."));
    } finally {
      setPendingQuestion(null);
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={isOpen ? closeDrawer : openDrawer}
        className={secondaryButtonClass}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 2.75h10a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H7l-3.5 2.5v-2.5H3a1 1 0 0 1-1-1v-6.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        Ask Tutor
      </button>

      <dialog
        ref={drawer}
        id={id}
        data-lesson-tutor=""
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-lesson`}
        inert={!isOpen}
        onCancel={(event) => {
          event.preventDefault();
          closeDrawer();
        }}
        className="fixed inset-y-0 right-0 left-auto z-30 m-0 h-dvh max-h-none w-full max-w-none translate-x-full overflow-hidden bg-surface-white text-surface-6 shadow-[-12px_0_32px_-16px_#11111140] transition-[translate,display,overlay] transition-discrete duration-200 ease-out open:translate-x-0 backdrop:bg-transparent md:w-(--tutor-width) starting:open:translate-x-full"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-surface-2 px-5 py-4">
            <div className="min-w-0">
              <h2 id={`${id}-title`} className="text-base font-semibold">AI Personal Tutor</h2>
              <p id={`${id}-lesson`} className="mt-1 text-sm wrap-anywhere text-surface-5">{lessonTitle}</p>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close tutor"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-[5px] text-surface-5 transition-colors duration-150 hover:bg-surface-1 hover:text-surface-6"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <div ref={scrollArea} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5">
            {history.status === "loading" && (
              <p role="status" className="text-sm text-surface-5">Loading conversation…</p>
            )}
            {history.status === "error" && (
              <div className="space-y-2 rounded-[6px] border border-weak-border bg-weak-bg p-3 text-sm text-weak">
                <p role="alert">{history.message}</p>
                <button
                  type="button"
                  className={secondaryButtonClass}
                  onClick={() => {
                    composer.current?.focus({ preventScroll: true });
                    void loadHistory();
                  }}
                >
                  Retry loading
                </button>
              </div>
            )}
            {history.status === "ready" && messages.length === 0 && !pendingQuestion && (
              <p className="text-sm leading-6 text-surface-5">
                Ask a follow-up about this Lesson or try “Can you explain this with a simpler analogy?”
              </p>
            )}
            <div role="log" aria-label="Tutor conversation" className="space-y-4">
              {messages.map((message) => (
                <div key={message.id} className={message.role === "user" ? questionClass : "min-w-0 wrap-anywhere"}>
                  <span className="sr-only">{message.role === "user" ? "You: " : "Tutor: "}</span>
                  {message.role === "user" ? message.content : <LessonMarkdown content={message.content} />}
                </div>
              ))}
              {pendingQuestion && <div className={questionClass}><span className="sr-only">You: </span>{pendingQuestion}</div>}
            </div>
            {pendingQuestion && (
              <p role="status" className="flex items-center gap-2 text-sm text-surface-5">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
                Tutor is typing…
              </p>
            )}
          </div>

          <form
            className="space-y-3 border-t border-surface-2 bg-surface-0 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            onSubmit={(event) => {
              event.preventDefault();
              void sendQuestion();
            }}
          >
            {sendError && (
              <div className="flex flex-wrap items-center gap-2 rounded-[6px] border border-weak-border bg-weak-bg p-3 text-sm text-weak">
                <p role="alert" className="min-w-0 flex-1">{sendError}</p>
                <button type="button" onClick={() => void sendQuestion()} className={secondaryButtonClass}>Retry sending</button>
              </div>
            )}
            <label htmlFor={`${id}-question`} className="block text-sm font-medium">Your question</label>
            <textarea
              id={`${id}-question`}
              ref={composer}
              rows={3}
              maxLength={4000}
              value={draft}
              readOnly={pendingQuestion !== null}
              onChange={(event) => {
                setDraft(event.target.value);
                setSendError(null);
              }}
              placeholder="Ask about this Lesson…"
              className="block w-full resize-none rounded-[5px] border border-surface-3 bg-surface-white px-3 py-2 text-base leading-6 placeholder:text-surface-5 sm:text-sm"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!canSend}
                className="min-h-9 cursor-pointer rounded-[5px] bg-surface-6 px-3.5 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
