"use client";

import Link from "next/link";
import type { RoadmapDetail } from "@/lib/api";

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

export function RoadmapView({ roadmap }: { roadmap: RoadmapDetail }) {
  const modulesCount = roadmap.modules_count ?? roadmap.modules.length;
  const lessonsCount =
    roadmap.lessons_count ??
    roadmap.modules.reduce((acc, mod) => acc + mod.lessons.length, 0);
  const completedCount = roadmap.completed_lessons_count ?? 0;

  return (
    <article className="space-y-6">
      <header className="rounded-[6px] border border-surface-2 bg-surface-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 py-0.5 text-xs font-medium text-surface-6">
            {roadmap.track_label}
          </span>

          <dl className="flex flex-wrap items-center gap-5 font-mono text-xs text-surface-5 tabular-nums">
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

        <h2 className="mt-3 text-xl font-semibold tracking-[-0.02em] text-surface-6">
          {roadmap.title}
        </h2>

        <p className="mt-2 max-w-[70ch] text-sm leading-6 text-surface-5">
          {roadmap.summary}
        </p>

        <div className="mt-4 border-t border-surface-2 pt-3 text-xs text-surface-5">
          <span className="font-medium text-surface-6">Goal prompt: </span>
          <span>{roadmap.goal_prompt}</span>
        </div>
      </header>

      <div className="space-y-4">
        {roadmap.modules.map((moduleItem, moduleIdx) => (
          <section
            key={moduleItem.id}
            aria-labelledby={`module-heading-${moduleItem.id}`}
            className="rounded-[6px] border border-surface-2 bg-surface-white"
          >
            <div className="border-b border-surface-2 bg-surface-0 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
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
              <p className="mt-1 max-w-[72ch] text-[13px] leading-5 text-surface-5">
                {moduleItem.description}
              </p>
            </div>

            <ol className="divide-y divide-surface-2">
              {moduleItem.lessons.map((lesson, lessonIdx) => {
                const statusLabel = lesson.is_completed
                  ? "Completed"
                  : lesson.is_hydrated
                    ? "Ready"
                    : "Lesson stub";

                return (
                  <li key={lesson.id}>
                    <Link
                      href={`/lessons/${lesson.id}`}
                      className="group flex flex-col gap-2 px-4 py-3.5 transition-colors duration-150 hover:bg-surface-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2.5">
                          <span className="shrink-0 font-mono text-xs text-surface-5 tabular-nums">
                            {moduleIdx + 1}.{lessonIdx + 1}
                          </span>
                          <span className="text-sm font-medium text-surface-6 group-hover:underline underline-offset-4">
                            {lesson.title}
                          </span>
                        </div>
                        <p className="mt-1 pl-7 max-w-[70ch] text-[13px] leading-5 text-surface-5">
                          {lesson.summary}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3 pl-7 sm:pl-0">
                        {lesson.estimated_minutes !== null && (
                          <span className="font-mono text-xs text-surface-5 tabular-nums">
                            {lesson.estimated_minutes} min
                          </span>
                        )}
                        <span
                          className={`rounded-[4px] border px-2 py-0.5 text-xs font-medium ${
                            lesson.is_completed
                              ? "border-pass/30 bg-pass/10 text-pass"
                              : lesson.is_hydrated
                                ? "border-surface-3 bg-surface-white text-surface-6"
                                : "border-surface-2 bg-surface-0 text-surface-5"
                          }`}
                        >
                          {statusLabel}
                        </span>
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                          className="text-surface-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-surface-6"
                        >
                          <path
                            d="M6 3.5L10.5 8L6 12.5"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </article>
  );
}
