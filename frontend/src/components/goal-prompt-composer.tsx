"use client";

import { CANONICAL_TRACKS, SAMPLE_PROMPTS, type TrackValue } from "@/lib/tracks";

interface GoalPromptComposerProps {
  goalPrompt: string;
  selectedTrack: TrackValue | null;
  isGenerating: boolean;
  errorMessage: string | null;
  fieldErrors?: string[];
  onGoalPromptChange: (value: string) => void;
  onSelectTrack: (track: TrackValue | null) => void;
  onSubmit: () => void;
  onCancel?: () => void;
}

export function GoalPromptComposer({
  goalPrompt,
  selectedTrack,
  isGenerating,
  errorMessage,
  fieldErrors,
  onGoalPromptChange,
  onSelectTrack,
  onSubmit,
  onCancel,
}: GoalPromptComposerProps) {
  const canSubmit = !isGenerating && goalPrompt.trim().length >= 5;

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmit) {
      onSubmit();
    }
  }

  return (
    <section
      aria-labelledby="goal-composer-heading"
      className="rounded-[6px] border border-surface-2 bg-surface-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 border-b border-surface-2 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="goal-composer-heading"
            className="text-xl font-semibold tracking-[-0.02em] text-surface-6"
          >
            Create a Roadmap
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm leading-6 text-surface-5">
            Describe what you want to learn in plain language. Pathforge will structure it
            into ordered Modules and bite-sized Lesson stubs ready for study.
          </p>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={isGenerating}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Back to Roadmap
          </button>
        )}
      </div>

      <form onSubmit={handleFormSubmit} className="mt-5 space-y-5" noValidate>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label
              htmlFor="goal-prompt-input"
              className="text-[13px] font-medium text-surface-6"
            >
              Learning goal prompt
            </label>
            <span className="font-mono text-[11px] text-surface-5 tabular-nums">
              {goalPrompt.trim().length}/1000
            </span>
          </div>

          <textarea
            id="goal-prompt-input"
            name="goal_prompt"
            rows={4}
            maxLength={1000}
            value={goalPrompt}
            onChange={(event) => onGoalPromptChange(event.target.value)}
            disabled={isGenerating}
            aria-invalid={Boolean(fieldErrors?.length || errorMessage)}
            placeholder="Example: Take me from SQL basics to designing PostgreSQL indexes, reading EXPLAIN plans, and writing safe database migrations."
            className="mt-2 block w-full rounded-[5px] border border-surface-3 bg-surface-white px-3.5 py-2.5 text-sm leading-6 text-surface-6 placeholder:text-surface-5 transition-colors duration-150 focus:border-surface-6 focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-0 disabled:text-surface-5"
          />

          {fieldErrors && fieldErrors.length > 0 && (
            <p className="mt-1.5 text-[13px] text-weak">{fieldErrors[0]}</p>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[13px] font-medium text-surface-6">
              Track{" "}
              <span className="font-normal text-surface-5">
                (optional — auto-detected if unselected)
              </span>
            </span>
            {selectedTrack && (
              <button
                type="button"
                onClick={() => onSelectTrack(null)}
                disabled={isGenerating}
                className="cursor-pointer text-xs font-medium text-surface-5 underline underline-offset-4 transition-colors duration-150 hover:text-surface-6 disabled:opacity-60"
              >
                Clear selection
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Canonical Tracks"
            className="mt-2.5 flex flex-wrap gap-2"
          >
            {CANONICAL_TRACKS.map((track) => {
              const isSelected = selectedTrack === track.value;

              return (
                <button
                  key={track.value}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isGenerating}
                  onClick={() =>
                    onSelectTrack(isSelected ? null : track.value)
                  }
                  className={`inline-flex cursor-pointer items-center rounded-[5px] border px-3 py-1.5 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                    isSelected
                      ? "border-surface-6 bg-surface-6 text-surface-white"
                      : "border-surface-2 bg-surface-0 text-surface-6 hover:border-surface-4 hover:bg-surface-1"
                  }`}
                >
                  {track.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-surface-2 pt-4">
          <p className="text-[13px] font-medium text-surface-6">
            Or start from a sample goal
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                disabled={isGenerating}
                onClick={() => {
                  onGoalPromptChange(sample.prompt);
                  onSelectTrack(sample.track);
                }}
                className="cursor-pointer rounded-[5px] border border-surface-2 bg-surface-0 px-3 py-2.5 text-left transition-colors duration-150 hover:border-surface-4 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="block text-xs font-semibold text-surface-6">
                  {sample.label}
                </span>
                <span className="mt-1 line-clamp-2 block text-xs leading-5 text-surface-5">
                  {sample.prompt}
                </span>
              </button>
            ))}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-[5px] border border-weak-border bg-weak-bg px-4 py-3 text-weak sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-[13px] leading-5">{errorMessage}</p>
            <button
              type="button"
              onClick={onSubmit}
              disabled={!canSubmit}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-[5px] border border-weak-border bg-surface-white px-3 text-xs font-medium text-weak transition-colors duration-150 hover:bg-weak-bg disabled:cursor-not-allowed disabled:opacity-60"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-2 pt-4">
          <p className="text-xs text-surface-5">
            Creates ordered Modules and Lesson stubs; full Lesson content hydrates on first open.
          </p>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-[5px] bg-surface-6 px-4 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isGenerating ? "Generating Roadmap…" : "Generate Roadmap"}
          </button>
        </div>
      </form>
    </section>
  );
}
