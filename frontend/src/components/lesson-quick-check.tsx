"use client";

import { useRef, useState } from "react";
import {
  submitQuickCheck,
  type LessonDetail,
  type LessonQuickCheckItem,
  type QuickCheckAttempt,
  type QuickCheckQuestionResult,
} from "@/lib/api";

interface LessonQuickCheckProps {
  lessonId: number;
  questions: LessonQuickCheckItem[];
  initialAttempt: QuickCheckAttempt | null;
  isLessonCompleted: boolean;
  onAttemptGraded: (updatedLesson: LessonDetail) => void;
}

export function LessonQuickCheck({
  lessonId,
  questions,
  initialAttempt,
  isLessonCompleted,
  onAttemptGraded,
}: LessonQuickCheckProps) {
  const [activeAttempt, setActiveAttempt] = useState<QuickCheckAttempt | null>(
    initialAttempt,
  );
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const firstRadioRef = useRef<HTMLInputElement | null>(null);

  if (questions.length === 0) {
    return null;
  }

  const answeredCount = questions.reduce(
    (count, item) => (selectedAnswers[item.id] !== undefined ? count + 1 : count),
    0,
  );
  const allAnswered = answeredCount === questions.length;

  function handleSelectOption(questionId: string, optionIndex: number) {
    if (isSubmitting) return;
    setSubmitError(null);
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!allAnswered || isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await submitQuickCheck(lessonId, selectedAnswers);
      setActiveAttempt(response.attempt);
      onAttemptGraded(response.lesson);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to grade your QuickCheck right now. Please retry.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleRetake() {
    setActiveAttempt(null);
    setSelectedAnswers({});
    setSubmitError(null);
    window.requestAnimationFrame(() => {
      firstRadioRef.current?.focus();
    });
  }

  const resultsByQuestionId = new Map<string, QuickCheckQuestionResult>();
  if (activeAttempt) {
    for (const result of activeAttempt.results) {
      resultsByQuestionId.set(result.id, result);
    }
  }

  return (
    <section
      aria-labelledby="quickcheck-heading"
      className="space-y-4 rounded-[6px] border border-surface-2 bg-surface-0 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-surface-2 pb-3.5">
        <div className="space-y-1">
          <h2
            id="quickcheck-heading"
            className="text-lg font-semibold tracking-[-0.015em] text-surface-6"
          >
            QuickCheck
          </h2>
          <p className="text-[13px] leading-5 text-surface-5">
            Score 70% or higher to complete this Lesson automatically. Scores
            below 70% flag a WeakTopic for review.
          </p>
        </div>

        <span className="shrink-0 font-mono text-xs text-surface-5 tabular-nums">
          {activeAttempt
            ? `${activeAttempt.correct_count}/${activeAttempt.total_questions} correct`
            : `${answeredCount}/${questions.length} answered`}
        </span>
      </div>

      {activeAttempt ? (
        <div className="animate-qc-reveal space-y-5">
          <div
            aria-live="polite"
            className="flex flex-col gap-4 rounded-[6px] border border-surface-2 bg-surface-white p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-2xl font-semibold tracking-[-0.02em] text-surface-6 tabular-nums">
                  {activeAttempt.score_percent}%
                </span>

                {activeAttempt.is_weak_topic ? (
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-weak-topic/45 bg-surface-white px-2.5 py-0.5 text-xs font-semibold text-weak-topic">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M8 2.25L14 13H2L8 2.25Z"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M8 6.25V9.25"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                      <circle cx="8" cy="11.25" r="0.75" fill="currentColor" />
                    </svg>
                    WeakTopic · Below 70%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-pass/35 bg-pass/10 px-2.5 py-0.5 text-xs font-semibold text-pass">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    {isLessonCompleted
                      ? "Passed · Lesson completed"
                      : "Passed"}
                  </span>
                )}
              </div>

              <p className="text-[13px] leading-5 text-surface-5">
                {activeAttempt.is_weak_topic
                  ? "Review the explanations below, then retake this QuickCheck and score 70% or higher to clear the WeakTopic."
                  : "Strong mastery on this Lesson. Your WeakTopic status is clear."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRetake}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-surface-3 bg-surface-white px-3.5 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
            >
              Retake QuickCheck
            </button>
          </div>

          <ol className="space-y-4">
            {questions.map((item, qIdx) => {
              const result = resultsByQuestionId.get(item.id);
              const selectedIdx = result?.selected_index ?? -1;
              const correctIdx = result?.correct_index ?? -1;
              const isCorrect = result?.is_correct ?? false;

              return (
                <li
                  key={item.id}
                  className="rounded-[6px] border border-surface-2 bg-surface-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium leading-6 text-surface-6">
                      <span className="mr-2 font-mono text-xs text-surface-5 tabular-nums">
                        {String(qIdx + 1).padStart(2, "0")}
                      </span>
                      {item.question}
                    </p>
                    <span
                      className={`shrink-0 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                        isCorrect
                          ? "border-pass/35 bg-pass/10 text-pass"
                          : activeAttempt.is_weak_topic
                            ? "border-weak-topic/45 bg-surface-white text-weak-topic"
                            : "border-surface-3 bg-surface-1 text-surface-6"
                      }`}
                    >
                      {isCorrect ? "Correct" : "Incorrect"}
                    </span>
                  </div>

                  <ul className="space-y-1.5">
                    {item.options.map((optionText, optionIdx) => {
                      const isOptionCorrect = optionIdx === correctIdx;
                      const isOptionSelected = optionIdx === selectedIdx;

                      let rowClasses =
                        "border-surface-2 bg-surface-0 text-surface-5";
                      if (isOptionCorrect) {
                        rowClasses =
                          "border-pass/40 bg-pass/5 text-surface-6 font-medium";
                      } else if (isOptionSelected) {
                        rowClasses = activeAttempt.is_weak_topic
                          ? "border-weak-topic/45 bg-surface-white text-weak-topic"
                          : "border-surface-3 bg-surface-1 text-surface-6";
                      }

                      return (
                        <li
                          key={optionIdx}
                          className={`flex items-center justify-between gap-3 rounded-[5px] border px-3 py-2 text-[13px] leading-5 ${rowClasses}`}
                        >
                          <span>{optionText}</span>
                          <span className="shrink-0 font-mono text-[11px]">
                            {isOptionCorrect
                              ? isOptionSelected
                                ? "Your choice · Correct"
                                : "Correct answer"
                              : isOptionSelected
                                ? "Your choice"
                                : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {result?.explanation && (
                    <p className="rounded-[5px] border border-surface-2 bg-surface-0 px-3.5 py-2.5 text-[13px] leading-5 text-surface-6">
                      <span className="font-medium">Explanation: </span>
                      <span className="text-surface-5">{result.explanation}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          aria-busy={isSubmitting}
          className="space-y-5"
        >
          {submitError && (
            <div
              role="alert"
              className="rounded-[5px] border border-weak-border bg-weak-bg px-3.5 py-2.5 text-xs font-medium text-weak"
            >
              {submitError}
            </div>
          )}

          <div className="space-y-4">
            {questions.map((item, qIdx) => {
              const selectedIdx = selectedAnswers[item.id];
              const groupName = `quickcheck-${lessonId}-${item.id}`;

              return (
                <fieldset
                  key={item.id}
                  disabled={isSubmitting}
                  className="rounded-[6px] border border-surface-2 bg-surface-white p-4 space-y-3"
                >
                  <legend className="px-1 text-sm font-medium leading-6 text-surface-6">
                    <span className="mr-2 font-mono text-xs text-surface-5 tabular-nums">
                      {String(qIdx + 1).padStart(2, "0")}
                    </span>
                    {item.question}
                  </legend>

                  <div className="space-y-2">
                    {item.options.map((optionText, optionIdx) => {
                      const isChecked = selectedIdx === optionIdx;
                      const optionId = `${groupName}-${optionIdx}`;

                      return (
                        <label
                          key={optionIdx}
                          htmlFor={optionId}
                          className={`flex cursor-pointer items-start gap-3 rounded-[5px] border px-3 py-2.5 text-[13px] leading-5 transition-colors duration-150 ${
                            isChecked
                              ? "border-surface-6 bg-surface-0 font-medium text-surface-6"
                              : "border-surface-2 bg-surface-white text-surface-6 hover:bg-surface-0"
                          } ${isSubmitting ? "cursor-not-allowed opacity-70" : ""}`}
                        >
                          <input
                            ref={
                              qIdx === 0 && optionIdx === 0
                                ? firstRadioRef
                                : undefined
                            }
                            id={optionId}
                            type="radio"
                            name={groupName}
                            value={optionIdx}
                            checked={isChecked}
                            disabled={isSubmitting}
                            onChange={() =>
                              handleSelectOption(item.id, optionIdx)
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-surface-6"
                          />
                          <span>{optionText}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-surface-5">
              {allAnswered
                ? "All questions answered. Ready to grade."
                : `Select an option for all ${questions.length} questions to submit.`}
            </span>

            <button
              type="submit"
              disabled={!allAnswered || isSubmitting}
              className="inline-flex h-9 cursor-pointer items-center rounded-[5px] bg-surface-6 px-4 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Grading QuickCheck…" : "Submit QuickCheck"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
