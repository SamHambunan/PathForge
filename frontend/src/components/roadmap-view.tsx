"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createLesson,
  createModule,
  deleteLesson,
  deleteModule,
  deleteRoadmap,
  reorderLesson,
  reorderModule,
  updateLesson,
  updateModule,
  updateRoadmap,
  type ReorderDirection,
  type RoadmapDetail,
} from "@/lib/api";
import { CANONICAL_TRACKS, type TrackValue } from "@/lib/tracks";

export function RoadmapSkeleton({ label }: { label?: string }) {
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="space-y-6 rounded-[6px] border border-surface-2 bg-surface-white p-5 sm:p-6"
    >
      <div className="space-y-3 border-b border-surface-2 pb-5">
        <div className="flex items-center justify-between gap-4">
          <div className="h-5 w-28 animate-pulse rounded bg-surface-2" />
          {label ? (
            <span className="font-mono text-xs text-surface-5">{label}</span>
          ) : (
            <div className="h-4 w-32 animate-pulse rounded bg-surface-1" />
          )}
        </div>
        <div className="h-7 w-3/4 max-w-md animate-pulse rounded bg-surface-2" />
        <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-surface-1" />
      </div>

      <div className="space-y-4">
        {[1, 2, 3].map((moduleSlot) => (
          <div
            key={moduleSlot}
            className="rounded-[6px] border border-surface-2 bg-surface-0 p-4 space-y-3"
          >
            <div className="h-5 w-48 animate-pulse rounded bg-surface-2" />
            <div className="h-4 w-full max-w-xl animate-pulse rounded bg-surface-1" />
            <div className="space-y-2 pt-2">
              <div className="h-12 w-full animate-pulse rounded bg-surface-white border border-surface-2" />
              <div className="h-12 w-full animate-pulse rounded bg-surface-white border border-surface-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface RoadmapViewProps {
  roadmap: RoadmapDetail;
  onRoadmapChange: (next: RoadmapDetail) => void;
  onRoadmapDeleted: (roadmapId: number) => void;
}

function recomputeCounts(roadmap: RoadmapDetail): RoadmapDetail {
  const modulesCount = roadmap.modules.length;
  let lessonsCount = 0;
  let completedCount = 0;

  for (const mod of roadmap.modules) {
    lessonsCount += mod.lessons.length;
    for (const lesson of mod.lessons) {
      if (lesson.is_completed) {
        completedCount += 1;
      }
    }
  }

  return {
    ...roadmap,
    modules_count: modulesCount,
    lessons_count: lessonsCount,
    completed_lessons_count: completedCount,
  };
}

function parseMinutes(raw: string): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 180) {
    return {
      value: null,
      error: "Estimated minutes must be a whole number between 1 and 180.",
    };
  }
  return { value: parsed, error: null };
}

function ChevronIcon({ direction }: { direction: ReorderDirection }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      {direction === "up" ? (
        <path
          d="M2.5 7.5L6 4L9.5 7.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M2.5 4.5L6 8L9.5 4.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

function ReorderButtons({
  itemKey,
  itemLabel,
  isFirst,
  isLast,
  busy,
  onMove,
}: {
  itemKey: string;
  itemLabel: string;
  isFirst: boolean;
  isLast: boolean;
  busy: boolean;
  onMove: (direction: ReorderDirection) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-[5px] border border-surface-2 bg-surface-white">
      <button
        type="button"
        data-reorder-btn={`${itemKey}-up`}
        onClick={() => {
          if (!busy) onMove("up");
        }}
        disabled={isFirst}
        aria-disabled={busy || undefined}
        aria-label={`Move ${itemLabel} up`}
        title="Move up"
        className={`inline-flex h-7 w-7 items-center justify-center rounded-l-[4px] text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:text-surface-4 disabled:hover:bg-transparent ${
          busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        }`}
      >
        <ChevronIcon direction="up" />
      </button>
      <span className="h-4 w-px bg-surface-2" aria-hidden="true" />
      <button
        type="button"
        data-reorder-btn={`${itemKey}-down`}
        onClick={() => {
          if (!busy) onMove("down");
        }}
        disabled={isLast}
        aria-disabled={busy || undefined}
        aria-label={`Move ${itemLabel} down`}
        title="Move down"
        className={`inline-flex h-7 w-7 items-center justify-center rounded-r-[4px] text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:text-surface-4 disabled:hover:bg-transparent ${
          busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        }`}
      >
        <ChevronIcon direction="down" />
      </button>
    </div>
  );
}

function InlineDeleteControl({
  confirming,
  busy,
  label,
  confirmLabel,
  onStartConfirm,
  onConfirm,
  onCancel,
}: {
  confirming: boolean;
  busy: boolean;
  label: string;
  confirmLabel?: string;
  onStartConfirm: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!confirming) {
    return (
      <button
        type="button"
        onClick={onStartConfirm}
        disabled={busy}
        aria-label={label}
        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-2 bg-surface-white px-2.5 text-xs font-medium text-surface-5 transition-colors duration-150 hover:border-weak-border hover:bg-weak-bg hover:text-weak disabled:cursor-not-allowed disabled:opacity-50"
      >
        Delete
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy}
        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-weak-border bg-weak-bg px-2.5 text-xs font-medium text-weak transition-colors duration-150 hover:bg-weak hover:text-surface-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Deleting…" : (confirmLabel ?? "Confirm delete")}
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={busy}
        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-2 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Cancel
      </button>
    </div>
  );
}

export function RoadmapView({
  roadmap,
  onRoadmapChange,
  onRoadmapDeleted,
}: RoadmapViewProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  // Roadmap header edit & delete state
  const [isEditingRoadmap, setIsEditingRoadmap] = useState(false);
  const [roadmapTitleDraft, setRoadmapTitleDraft] = useState(roadmap.title);
  const [roadmapTrackDraft, setRoadmapTrackDraft] = useState<TrackValue>(roadmap.track);
  const [confirmDeleteRoadmap, setConfirmDeleteRoadmap] = useState(false);

  // Module inline edit / delete / add state
  const [editingModuleId, setEditingModuleId] = useState<number | null>(null);
  const [moduleTitleDraft, setModuleTitleDraft] = useState("");
  const [moduleDescDraft, setModuleDescDraft] = useState("");
  const [confirmDeleteModuleId, setConfirmDeleteModuleId] = useState<number | null>(null);
  const [isAddingModule, setIsAddingModule] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newModuleDesc, setNewModuleDesc] = useState("");

  // Lesson inline edit / delete / add state
  const [editingLessonId, setEditingLessonId] = useState<number | null>(null);
  const [lessonTitleDraft, setLessonTitleDraft] = useState("");
  const [lessonSummaryDraft, setLessonSummaryDraft] = useState("");
  const [lessonMinutesDraft, setLessonMinutesDraft] = useState("");
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<number | null>(null);
  const [addingLessonModuleId, setAddingLessonModuleId] = useState<number | null>(null);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [newLessonSummary, setNewLessonSummary] = useState("");
  const [newLessonMinutes, setNewLessonMinutes] = useState("");

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  function restoreReorderFocus(itemKey: string, direction: ReorderDirection) {
    const opposite: ReorderDirection = direction === "up" ? "down" : "up";
    window.requestAnimationFrame(() => {
      const preferred = document.querySelector<HTMLButtonElement>(
        `[data-reorder-btn="${itemKey}-${direction}"]`,
      );
      if (preferred && !preferred.disabled) {
        preferred.focus();
        return;
      }
      const fallback = document.querySelector<HTMLButtonElement>(
        `[data-reorder-btn="${itemKey}-${opposite}"]`,
      );
      if (fallback && !fallback.disabled) {
        fallback.focus();
      }
    });
  }

  function triggerFlash(key: string, message: string) {
    setAnnouncement(message);
    setFlashKey(key);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setFlashKey(null);
      flashTimerRef.current = null;
    }, 400);
  }

  async function handleSaveRoadmap(event?: React.FormEvent) {
    event?.preventDefault();
    const trimmedTitle = roadmapTitleDraft.trim();
    if (!trimmedTitle) {
      setActionError("Roadmap title cannot be empty.");
      return;
    }

    setBusyKey("roadmap-edit");
    setActionError(null);
    try {
      const res = await updateRoadmap(roadmap.id, {
        title: trimmedTitle,
        track: roadmapTrackDraft,
      });
      onRoadmapChange(recomputeCounts(res.roadmap));
      setIsEditingRoadmap(false);
      triggerFlash(`roadmap-${roadmap.id}`, `Updated Roadmap "${res.roadmap.title}".`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update Roadmap. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteRoadmap() {
    setBusyKey("roadmap-delete");
    setActionError(null);
    try {
      await deleteRoadmap(roadmap.id);
      setConfirmDeleteRoadmap(false);
      onRoadmapDeleted(roadmap.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to delete Roadmap. Please retry.",
      );
      setBusyKey(null);
    }
  }

  async function handleAddModule(event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = newModuleTitle.trim();
    if (!trimmedTitle) {
      setActionError("Module title is required.");
      return;
    }

    setBusyKey("add-module");
    setActionError(null);
    try {
      const res = await createModule(roadmap.id, {
        title: trimmedTitle,
        description: newModuleDesc.trim(),
      });
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: [...roadmap.modules, res.module],
        }),
      );
      setIsAddingModule(false);
      setNewModuleTitle("");
      setNewModuleDesc("");
      triggerFlash(`module-${res.module.id}`, `Added Module "${res.module.title}".`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to add Module. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveModule(moduleId: number, event?: React.FormEvent) {
    event?.preventDefault();
    const trimmedTitle = moduleTitleDraft.trim();
    if (!trimmedTitle) {
      setActionError("Module title cannot be empty.");
      return;
    }

    setBusyKey(`module-${moduleId}`);
    setActionError(null);
    try {
      const res = await updateModule(moduleId, {
        title: trimmedTitle,
        description: moduleDescDraft.trim(),
      });
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: roadmap.modules.map((mod) => (mod.id === moduleId ? res.module : mod)),
        }),
      );
      setEditingModuleId(null);
      triggerFlash(`module-${moduleId}`, `Updated Module "${res.module.title}".`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update Module. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteModule(moduleId: number) {
    setBusyKey(`module-${moduleId}`);
    setActionError(null);
    try {
      await deleteModule(moduleId);
      const nextModules = roadmap.modules
        .filter((mod) => mod.id !== moduleId)
        .map((mod, idx) => ({ ...mod, order_index: idx }));
      onRoadmapChange(recomputeCounts({ ...roadmap, modules: nextModules }));
      setConfirmDeleteModuleId(null);
      setAnnouncement("Module deleted.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to delete Module. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReorderModule(moduleId: number, direction: ReorderDirection) {
    setBusyKey(`module-${moduleId}`);
    setActionError(null);
    try {
      const res = await reorderModule(moduleId, direction);
      onRoadmapChange(recomputeCounts({ ...roadmap, modules: res.modules }));
      triggerFlash(`module-${moduleId}`, `Moved Module ${direction}.`);
      restoreReorderFocus(`module-${moduleId}`, direction);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to reorder Module. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddLesson(moduleId: number, event: React.FormEvent) {
    event.preventDefault();
    const trimmedTitle = newLessonTitle.trim();
    if (!trimmedTitle) {
      setActionError("Lesson title is required.");
      return;
    }
    const minutesCheck = parseMinutes(newLessonMinutes);
    if (minutesCheck.error) {
      setActionError(minutesCheck.error);
      return;
    }

    setBusyKey(`add-lesson-${moduleId}`);
    setActionError(null);
    try {
      const res = await createLesson(moduleId, {
        title: trimmedTitle,
        summary: newLessonSummary.trim(),
        estimated_minutes: minutesCheck.value,
      });
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: roadmap.modules.map((mod) =>
            mod.id === moduleId
              ? { ...mod, lessons: [...mod.lessons, res.lesson] }
              : mod,
          ),
        }),
      );
      setAddingLessonModuleId(null);
      setNewLessonTitle("");
      setNewLessonSummary("");
      setNewLessonMinutes("");
      triggerFlash(`lesson-${res.lesson.id}`, `Added Lesson "${res.lesson.title}".`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to add Lesson. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleSaveLesson(moduleId: number, lessonId: number, event?: React.FormEvent) {
    event?.preventDefault();
    const trimmedTitle = lessonTitleDraft.trim();
    if (!trimmedTitle) {
      setActionError("Lesson title cannot be empty.");
      return;
    }
    const minutesCheck = parseMinutes(lessonMinutesDraft);
    if (minutesCheck.error) {
      setActionError(minutesCheck.error);
      return;
    }

    setBusyKey(`lesson-${lessonId}`);
    setActionError(null);
    try {
      const res = await updateLesson(lessonId, {
        title: trimmedTitle,
        summary: lessonSummaryDraft.trim(),
        estimated_minutes: minutesCheck.value,
      });
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: roadmap.modules.map((mod) =>
            mod.id === moduleId
              ? {
                  ...mod,
                  lessons: mod.lessons.map((item) =>
                    item.id === lessonId ? res.lesson : item,
                  ),
                }
              : mod,
          ),
        }),
      );
      setEditingLessonId(null);
      triggerFlash(`lesson-${lessonId}`, `Updated Lesson "${res.lesson.title}".`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update Lesson. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDeleteLesson(moduleId: number, lessonId: number) {
    setBusyKey(`lesson-${lessonId}`);
    setActionError(null);
    try {
      await deleteLesson(lessonId);
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: roadmap.modules.map((mod) =>
            mod.id === moduleId
              ? {
                  ...mod,
                  lessons: mod.lessons
                    .filter((item) => item.id !== lessonId)
                    .map((item, idx) => ({ ...item, order_index: idx })),
                }
              : mod,
          ),
        }),
      );
      setConfirmDeleteLessonId(null);
      setAnnouncement("Lesson deleted.");
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to delete Lesson. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReorderLesson(
    moduleId: number,
    lessonId: number,
    direction: ReorderDirection,
  ) {
    setBusyKey(`lesson-${lessonId}`);
    setActionError(null);
    try {
      const res = await reorderLesson(lessonId, direction);
      onRoadmapChange(
        recomputeCounts({
          ...roadmap,
          modules: roadmap.modules.map((mod) =>
            mod.id === moduleId ? { ...mod, lessons: res.lessons } : mod,
          ),
        }),
      );
      triggerFlash(`lesson-${lessonId}`, `Moved Lesson ${direction}.`);
      restoreReorderFocus(`lesson-${lessonId}`, direction);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to reorder Lesson. Please retry.",
      );
    } finally {
      setBusyKey(null);
    }
  }

  const modulesCount = roadmap.modules_count ?? roadmap.modules.length;
  const lessonsCount =
    roadmap.lessons_count ??
    roadmap.modules.reduce((acc, mod) => acc + mod.lessons.length, 0);
  const completedCount = roadmap.completed_lessons_count ?? 0;

  return (
    <article className="space-y-6">
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {actionError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[6px] border border-weak-border bg-weak-bg px-4 py-3 text-weak"
        >
          <p className="text-[13px] font-medium">{actionError}</p>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="shrink-0 cursor-pointer text-xs font-medium underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      )}

      <header
        className={`rounded-[6px] border border-surface-2 p-5 sm:p-6 transition-colors duration-200 ${
          flashKey === `roadmap-${roadmap.id}` ? "bg-surface-1" : "bg-surface-white"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 py-0.5 text-xs font-medium text-surface-6">
              {roadmap.track_label}
            </span>

            <dl className="flex flex-wrap items-center gap-4 font-mono text-xs text-surface-5 tabular-nums">
              <div>
                <dt className="inline">Modules: </dt>
                <dd className="inline font-medium text-surface-6">{modulesCount}</dd>
              </div>
              <div>
                <dt className="inline">Lessons: </dt>
                <dd className="inline font-medium text-surface-6">{lessonsCount}</dd>
              </div>
              <div>
                <dt className="inline">Completed: </dt>
                <dd className="inline font-medium text-surface-6">
                  {completedCount}/{lessonsCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isEditingRoadmap && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => {
                  setActionError(null);
                  setConfirmDeleteRoadmap(false);
                  setRoadmapTitleDraft(roadmap.title);
                  setRoadmapTrackDraft(roadmap.track);
                  setIsEditingRoadmap(true);
                }}
                className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Edit Roadmap
              </button>
            )}

            <InlineDeleteControl
              confirming={confirmDeleteRoadmap}
              busy={busyKey === "roadmap-delete"}
              label="Delete Roadmap"
              confirmLabel="Confirm delete Roadmap"
              onStartConfirm={() => {
                setActionError(null);
                setIsEditingRoadmap(false);
                setConfirmDeleteRoadmap(true);
              }}
              onConfirm={handleDeleteRoadmap}
              onCancel={() => setConfirmDeleteRoadmap(false)}
            />
          </div>
        </div>

        {isEditingRoadmap ? (
          <form onSubmit={handleSaveRoadmap} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <div>
                <label
                  htmlFor="roadmap-title-input"
                  className="block text-xs font-medium text-surface-5"
                >
                  Roadmap title
                </label>
                <input
                  id="roadmap-title-input"
                  type="text"
                  maxLength={255}
                  value={roadmapTitleDraft}
                  disabled={busyKey === "roadmap-edit"}
                  onChange={(event) => setRoadmapTitleDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setIsEditingRoadmap(false);
                    }
                  }}
                  autoFocus
                  className="mt-1 block h-9 w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 text-sm font-medium text-surface-6 focus:border-surface-6 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="roadmap-track-select"
                  className="block text-xs font-medium text-surface-5"
                >
                  Track
                </label>
                <select
                  id="roadmap-track-select"
                  value={roadmapTrackDraft}
                  disabled={busyKey === "roadmap-edit"}
                  onChange={(event) =>
                    setRoadmapTrackDraft(event.target.value as TrackValue)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      setIsEditingRoadmap(false);
                    }
                  }}
                  className="mt-1 block h-9 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-sm text-surface-6 focus:border-surface-6 focus:outline-none"
                >
                  {CANONICAL_TRACKS.map((track) => (
                    <option key={track.value} value={track.value}>
                      {track.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busyKey === "roadmap-edit"}
                className="inline-flex h-8 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3.5 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busyKey === "roadmap-edit" ? "Saving…" : "Save changes"}
              </button>
              <button
                type="button"
                disabled={busyKey === "roadmap-edit"}
                onClick={() => setIsEditingRoadmap(false)}
                className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <h2 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-surface-6">
            {roadmap.title}
          </h2>
        )}

        <p className="mt-2 max-w-[70ch] text-sm leading-6 text-surface-5">
          {roadmap.summary}
        </p>

        <div className="mt-4 border-t border-surface-2 pt-3 text-xs text-surface-5">
          <span className="font-medium text-surface-6">Goal prompt: </span>
          <span>{roadmap.goal_prompt}</span>
        </div>
      </header>

      <div className="space-y-4">
        {roadmap.modules.length === 0 && !isAddingModule && (
          <div className="rounded-[6px] border border-dashed border-surface-3 bg-surface-0 px-5 py-6 text-center">
            <p className="text-sm font-medium text-surface-6">
              No Modules in this Roadmap yet.
            </p>
            <p className="mt-1 text-xs text-surface-5">
              Add your first Module below to start organizing Lessons.
            </p>
          </div>
        )}

        {roadmap.modules.map((moduleItem, moduleIdx) => {
          const isEditingMod = editingModuleId === moduleItem.id;
          const isConfirmingModDelete = confirmDeleteModuleId === moduleItem.id;
          const isModBusy = busyKey === `module-${moduleItem.id}`;

          return (
            <section
              key={moduleItem.id}
              aria-labelledby={`module-heading-${moduleItem.id}`}
              className="rounded-[6px] border border-surface-2 bg-surface-white"
            >
              <div
                className={`border-b border-surface-2 px-4 py-3.5 sm:px-5 transition-colors duration-200 ${
                  flashKey === `module-${moduleItem.id}` ? "bg-surface-1" : "bg-surface-0"
                }`}
              >
                {isEditingMod ? (
                  <form
                    onSubmit={(event) => handleSaveModule(moduleItem.id, event)}
                    className="space-y-2.5"
                  >
                    <div>
                      <label
                        htmlFor={`module-title-${moduleItem.id}`}
                        className="block text-xs font-medium text-surface-5"
                      >
                        Module title
                      </label>
                      <input
                        id={`module-title-${moduleItem.id}`}
                        type="text"
                        maxLength={255}
                        value={moduleTitleDraft}
                        disabled={isModBusy}
                        onChange={(event) => setModuleTitleDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setEditingModuleId(null);
                          }
                        }}
                        autoFocus
                        className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-sm font-medium text-surface-6 focus:border-surface-6 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`module-desc-${moduleItem.id}`}
                        className="block text-xs font-medium text-surface-5"
                      >
                        Description (optional)
                      </label>
                      <textarea
                        id={`module-desc-${moduleItem.id}`}
                        rows={2}
                        maxLength={1000}
                        value={moduleDescDraft}
                        disabled={isModBusy}
                        onChange={(event) => setModuleDescDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") {
                            setEditingModuleId(null);
                          }
                        }}
                        className="mt-1 block w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 py-1.5 text-[13px] leading-5 text-surface-6 focus:border-surface-6 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={isModBusy}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:opacity-50"
                      >
                        {isModBusy ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        disabled={isModBusy}
                        onClick={() => setEditingModuleId(null)}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2.5">
                          <h3
                            id={`module-heading-${moduleItem.id}`}
                            className="text-sm font-semibold tracking-[-0.01em] text-surface-6"
                          >
                            <span className="mr-2 font-mono text-xs font-medium text-surface-5 tabular-nums">
                              {String(moduleIdx + 1).padStart(2, "0")}
                            </span>
                            {moduleItem.title}
                          </h3>
                          <span className="font-mono text-xs text-surface-5 tabular-nums">
                            {moduleItem.lessons.length}{" "}
                            {moduleItem.lessons.length === 1 ? "Lesson" : "Lessons"}
                          </span>
                        </div>
                        {moduleItem.description && (
                          <p className="mt-1 max-w-[72ch] text-[13px] leading-5 text-surface-5">
                            {moduleItem.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <ReorderButtons
                          itemKey={`module-${moduleItem.id}`}
                          itemLabel={`Module ${moduleItem.title}`}
                          isFirst={moduleIdx === 0}
                          isLast={moduleIdx === roadmap.modules.length - 1}
                          busy={busyKey !== null}
                          onMove={(direction) =>
                            handleReorderModule(moduleItem.id, direction)
                          }
                        />
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          aria-label={`Edit Module ${moduleItem.title}`}
                          onClick={() => {
                            setActionError(null);
                            setConfirmDeleteModuleId(null);
                            setModuleTitleDraft(moduleItem.title);
                            setModuleDescDraft(moduleItem.description ?? "");
                            setEditingModuleId(moduleItem.id);
                          }}
                          className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-2 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <InlineDeleteControl
                          confirming={isConfirmingModDelete}
                          busy={isModBusy}
                          label={`Delete Module ${moduleItem.title}`}
                          onStartConfirm={() => {
                            setActionError(null);
                            setEditingModuleId(null);
                            setConfirmDeleteModuleId(moduleItem.id);
                          }}
                          onConfirm={() => handleDeleteModule(moduleItem.id)}
                          onCancel={() => setConfirmDeleteModuleId(null)}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {moduleItem.lessons.length === 0 ? (
                <p className="px-4 py-4 text-[13px] text-surface-5 sm:px-5">
                  No Lessons in this Module yet.
                </p>
              ) : (
                <ol className="divide-y divide-surface-2">
                  {moduleItem.lessons.map((lesson, lessonIdx) => {
                    const isEditingLes = editingLessonId === lesson.id;
                    const isConfirmingLesDelete = confirmDeleteLessonId === lesson.id;
                    const isLesBusy = busyKey === `lesson-${lesson.id}`;

                    return (
                      <li
                        key={lesson.id}
                        className={`px-4 py-3.5 sm:px-5 transition-colors duration-200 ${
                          flashKey === `lesson-${lesson.id}`
                            ? "bg-surface-1"
                            : "bg-surface-white"
                        }`}
                      >
                        {isEditingLes ? (
                          <form
                            onSubmit={(event) =>
                              handleSaveLesson(moduleItem.id, lesson.id, event)
                            }
                            className="space-y-2.5"
                          >
                            <div className="grid gap-2.5 sm:grid-cols-[1fr_140px]">
                              <div>
                                <label
                                  htmlFor={`lesson-title-${lesson.id}`}
                                  className="block text-xs font-medium text-surface-5"
                                >
                                  Lesson title
                                </label>
                                <input
                                  id={`lesson-title-${lesson.id}`}
                                  type="text"
                                  maxLength={255}
                                  value={lessonTitleDraft}
                                  disabled={isLesBusy}
                                  onChange={(event) =>
                                    setLessonTitleDraft(event.target.value)
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Escape") {
                                      setEditingLessonId(null);
                                    }
                                  }}
                                  autoFocus
                                  className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-sm font-medium text-surface-6 focus:border-surface-6 focus:outline-none"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor={`lesson-minutes-${lesson.id}`}
                                  className="block text-xs font-medium text-surface-5"
                                >
                                  Minutes (optional)
                                </label>
                                <input
                                  id={`lesson-minutes-${lesson.id}`}
                                  type="number"
                                  min={1}
                                  max={180}
                                  value={lessonMinutesDraft}
                                  disabled={isLesBusy}
                                  onChange={(event) =>
                                    setLessonMinutesDraft(event.target.value)
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Escape") {
                                      setEditingLessonId(null);
                                    }
                                  }}
                                  placeholder="10"
                                  className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 font-mono text-xs text-surface-6 focus:border-surface-6 focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor={`lesson-summary-${lesson.id}`}
                                className="block text-xs font-medium text-surface-5"
                              >
                                Summary (optional)
                              </label>
                              <textarea
                                id={`lesson-summary-${lesson.id}`}
                                rows={2}
                                maxLength={2000}
                                value={lessonSummaryDraft}
                                disabled={isLesBusy}
                                onChange={(event) =>
                                  setLessonSummaryDraft(event.target.value)
                                }
                                onKeyDown={(event) => {
                                  if (event.key === "Escape") {
                                    setEditingLessonId(null);
                                  }
                                }}
                                className="mt-1 block w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 py-1.5 text-[13px] leading-5 text-surface-6 focus:border-surface-6 focus:outline-none"
                              />
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="submit"
                                disabled={isLesBusy}
                                className="inline-flex h-7 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:opacity-50"
                              >
                                {isLesBusy ? "Saving…" : "Save"}
                              </button>
                              <button
                                type="button"
                                disabled={isLesBusy}
                                onClick={() => setEditingLessonId(null)}
                                className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline gap-2.5">
                                <span className="shrink-0 font-mono text-xs text-surface-5 tabular-nums">
                                  {moduleIdx + 1}.{lessonIdx + 1}
                                </span>
                                <Link
                                  href={`/lessons/${lesson.id}`}
                                  className="text-sm font-medium text-surface-6 underline-offset-4 hover:underline"
                                >
                                  {lesson.title}
                                </Link>
                                {lesson.estimated_minutes !== null && (
                                  <span className="font-mono text-xs text-surface-5 tabular-nums">
                                    {lesson.estimated_minutes} min
                                  </span>
                                )}
                                <span
                                  className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${
                                    lesson.is_completed
                                      ? "border-pass/30 bg-pass/10 text-pass"
                                      : lesson.is_hydrated
                                        ? "border-surface-3 bg-surface-white text-surface-6"
                                        : "border-surface-2 bg-surface-0 text-surface-5"
                                  }`}
                                >
                                  {lesson.is_completed
                                    ? "Completed"
                                    : lesson.is_hydrated
                                      ? "Ready"
                                      : "Lesson stub"}
                                </span>
                              </div>
                              {lesson.summary && (
                                <p className="mt-1 pl-7 max-w-[70ch] text-[13px] leading-5 text-surface-5">
                                  {lesson.summary}
                                </p>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-7 sm:pl-0">
                              <ReorderButtons
                                itemKey={`lesson-${lesson.id}`}
                                itemLabel={`Lesson ${lesson.title}`}
                                isFirst={lessonIdx === 0}
                                isLast={lessonIdx === moduleItem.lessons.length - 1}
                                busy={busyKey !== null}
                                onMove={(direction) =>
                                  handleReorderLesson(moduleItem.id, lesson.id, direction)
                                }
                              />
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                aria-label={`Edit Lesson ${lesson.title}`}
                                onClick={() => {
                                  setActionError(null);
                                  setConfirmDeleteLessonId(null);
                                  setLessonTitleDraft(lesson.title);
                                  setLessonSummaryDraft(lesson.summary ?? "");
                                  setLessonMinutesDraft(
                                    lesson.estimated_minutes !== null
                                      ? String(lesson.estimated_minutes)
                                      : "",
                                  );
                                  setEditingLessonId(lesson.id);
                                }}
                                className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-2 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Edit
                              </button>
                              <InlineDeleteControl
                                confirming={isConfirmingLesDelete}
                                busy={isLesBusy}
                                label={`Delete Lesson ${lesson.title}`}
                                onStartConfirm={() => {
                                  setActionError(null);
                                  setEditingLessonId(null);
                                  setConfirmDeleteLessonId(lesson.id);
                                }}
                                onConfirm={() =>
                                  handleDeleteLesson(moduleItem.id, lesson.id)
                                }
                                onCancel={() => setConfirmDeleteLessonId(null)}
                              />
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}

              <div className="border-t border-surface-2 bg-surface-0 px-4 py-2.5 sm:px-5">
                {addingLessonModuleId === moduleItem.id ? (
                  <form
                    onSubmit={(event) => handleAddLesson(moduleItem.id, event)}
                    className="space-y-2.5 py-1"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-[1fr_140px]">
                      <div>
                        <label
                          htmlFor={`new-lesson-title-${moduleItem.id}`}
                          className="block text-xs font-medium text-surface-5"
                        >
                          New Lesson title
                        </label>
                        <input
                          id={`new-lesson-title-${moduleItem.id}`}
                          type="text"
                          maxLength={255}
                          value={newLessonTitle}
                          disabled={busyKey === `add-lesson-${moduleItem.id}`}
                          onChange={(event) => setNewLessonTitle(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              setAddingLessonModuleId(null);
                            }
                          }}
                          placeholder="e.g., Covering Indexes & Index-Only Scans"
                          autoFocus
                          className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-sm text-surface-6 placeholder:text-surface-4 focus:border-surface-6 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`new-lesson-minutes-${moduleItem.id}`}
                          className="block text-xs font-medium text-surface-5"
                        >
                          Minutes (optional)
                        </label>
                        <input
                          id={`new-lesson-minutes-${moduleItem.id}`}
                          type="number"
                          min={1}
                          max={180}
                          value={newLessonMinutes}
                          disabled={busyKey === `add-lesson-${moduleItem.id}`}
                          onChange={(event) => setNewLessonMinutes(event.target.value)}
                          placeholder="10"
                          className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 font-mono text-xs text-surface-6 placeholder:text-surface-4 focus:border-surface-6 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`new-lesson-summary-${moduleItem.id}`}
                        className="block text-xs font-medium text-surface-5"
                      >
                        Summary (optional)
                      </label>
                      <input
                        id={`new-lesson-summary-${moduleItem.id}`}
                        type="text"
                        maxLength={2000}
                        value={newLessonSummary}
                        disabled={busyKey === `add-lesson-${moduleItem.id}`}
                        onChange={(event) => setNewLessonSummary(event.target.value)}
                        placeholder="Short overview of what this Lesson covers"
                        className="mt-1 block h-8 w-full rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-[13px] text-surface-6 placeholder:text-surface-4 focus:border-surface-6 focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={busyKey === `add-lesson-${moduleItem.id}`}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:opacity-50"
                      >
                        {busyKey === `add-lesson-${moduleItem.id}`
                          ? "Adding…"
                          : "Add Lesson"}
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `add-lesson-${moduleItem.id}`}
                        onClick={() => setAddingLessonModuleId(null)}
                        className="inline-flex h-7 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-2.5 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() => {
                      setActionError(null);
                      setNewLessonTitle("");
                      setNewLessonSummary("");
                      setNewLessonMinutes("");
                      setAddingLessonModuleId(moduleItem.id);
                    }}
                    className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[5px] px-1 text-xs font-medium text-surface-6 transition-colors duration-150 hover:text-surface-5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M6 2V10M2 6H10"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                    Add Lesson
                  </button>
                )}
              </div>
            </section>
          );
        })}

        {isAddingModule ? (
          <form
            onSubmit={handleAddModule}
            className="space-y-3 rounded-[6px] border border-surface-2 bg-surface-0 p-4 sm:p-5"
          >
            <h3 className="text-sm font-semibold text-surface-6">Add Module</h3>
            <div>
              <label
                htmlFor="new-module-title"
                className="block text-xs font-medium text-surface-5"
              >
                Module title
              </label>
              <input
                id="new-module-title"
                type="text"
                maxLength={255}
                value={newModuleTitle}
                disabled={busyKey === "add-module"}
                onChange={(event) => setNewModuleTitle(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setIsAddingModule(false);
                  }
                }}
                placeholder="e.g., Concurrency & Lock Contention"
                autoFocus
                className="mt-1 block h-9 w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 text-sm text-surface-6 placeholder:text-surface-4 focus:border-surface-6 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="new-module-description"
                className="block text-xs font-medium text-surface-5"
              >
                Description (optional)
              </label>
              <textarea
                id="new-module-description"
                rows={2}
                maxLength={1000}
                value={newModuleDesc}
                disabled={busyKey === "add-module"}
                onChange={(event) => setNewModuleDesc(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setIsAddingModule(false);
                  }
                }}
                placeholder="What this Module focuses on"
                className="mt-1 block w-full rounded-[5px] border border-surface-3 bg-surface-white px-3 py-2 text-[13px] leading-5 text-surface-6 placeholder:text-surface-4 focus:border-surface-6 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={busyKey === "add-module"}
                className="inline-flex h-8 cursor-pointer items-center rounded-[5px] bg-surface-6 px-3.5 text-xs font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a] disabled:opacity-50"
              >
                {busyKey === "add-module" ? "Adding…" : "Add Module"}
              </button>
              <button
                type="button"
                disabled={busyKey === "add-module"}
                onClick={() => setIsAddingModule(false)}
                className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => {
                setActionError(null);
                setNewModuleTitle("");
                setNewModuleDesc("");
                setIsAddingModule(true);
              }}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[5px] border border-surface-3 bg-surface-white px-3.5 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M6 2V10M2 6H10"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              Add Module
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
