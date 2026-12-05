import Link from "next/link";
import type { DashboardResponse, RoadmapDetail } from "@/lib/api";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function DashboardProgress({
  dashboard,
  roadmap,
}: {
  dashboard: DashboardResponse;
  roadmap: RoadmapDetail | null;
}) {
  const { progress, passed_lessons_count, weak_topics } = dashboard;
  const nextModule = roadmap?.modules.find((module) =>
    module.lessons.some((lesson) => !lesson.is_completed),
  );
  const nextLesson = nextModule?.lessons.find((lesson) => !lesson.is_completed);
  const moduleCompleted = nextModule?.lessons.filter((lesson) => lesson.is_completed).length;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <section className="min-w-0 rounded-[6px] border border-surface-2 p-5">
        <h2 className="text-sm font-semibold">Current Module</h2>
        {nextModule && nextLesson ? (
          <>
            <p className="mt-3 break-words text-lg font-semibold">{nextModule.title}</p>
            <p className="mt-1 text-sm text-surface-5">
              {moduleCompleted} of {nextModule.lessons.length} Lessons complete
            </p>
            <Link
              href={`/lessons/${nextLesson.id}`}
              className="mt-4 inline-block max-w-full rounded-[5px] bg-surface-6 px-3 py-2 text-sm font-medium wrap-anywhere text-surface-white hover:bg-[#27272a]"
            >
              Next Lesson · {nextLesson.title}
            </Link>
          </>
        ) : (
          <p className="mt-3 text-sm text-surface-5">
            {roadmap
              ? roadmap.lessons_count > 0
                ? "All Lessons in this Roadmap are complete."
                : "Add a Lesson to start this Roadmap."
              : dashboard.roadmaps.length > 0
                ? "Select a Roadmap to find your next Lesson."
                : "Create a Roadmap to get your first Module."}
          </p>
        )}
      </section>

      <section className="rounded-[6px] border border-surface-2 bg-surface-0 p-5">
        <h2 className="text-sm font-semibold">Live Mastery Proof</h2>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span>{progress.completed} of {progress.total} Lessons complete</span>
          <span className="font-mono tabular-nums">{progress.percentage}%</span>
        </div>
        <progress
          aria-label="Overall Lesson completion"
          className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-surface-2 accent-surface-6 [&::-webkit-progress-bar]:bg-surface-2 [&::-webkit-progress-value]:bg-surface-6"
          value={progress.percentage}
          max={100}
        />
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-surface-2 pt-3">
          <div>
            <dt className="text-xs text-surface-5">Lessons with a passing latest QuickCheck</dt>
            <dd className="mt-1 font-mono text-lg tabular-nums">{passed_lessons_count}</dd>
          </div>
          <div>
            <dt className="text-xs text-surface-5">Active WeakTopics</dt>
            <dd className="mt-1 font-mono text-lg tabular-nums">{weak_topics.length}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

export function RecentQuickChecks({
  attempts,
}: {
  attempts: DashboardResponse["recent_quick_checks"];
}) {
  return (
    <section aria-labelledby="recent-quick-checks">
      <h2 id="recent-quick-checks" className="text-base font-semibold">Recent QuickChecks</h2>
      {attempts.length === 0 ? (
        <p className="mt-2 text-sm text-surface-5">Your scores appear here after your first QuickCheck.</p>
      ) : (
        <ul className="mt-3 divide-y divide-surface-2 border-y border-surface-2">
          {attempts.map(({ id, lesson, roadmap, created_at, score_percent, passed }) => (
            <li key={id}>
              <Link
                href={`/lessons/${lesson.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-2 py-3 hover:bg-surface-0"
              >
                <span className="min-w-0">
                  <span className="block break-words text-sm font-medium">{lesson.title}</span>
                  <span className="mt-0.5 block break-words text-xs text-surface-5">
                    {roadmap.title}
                    {created_at && <> · <time dateTime={created_at}>{dateFormat.format(new Date(created_at))}</time></>}
                  </span>
                </span>
                <span className={`text-right text-xs ${passed ? "text-surface-6" : "text-weak"}`}>
                  <span className="block font-mono text-sm tabular-nums">{score_percent}%</span>
                  {passed ? "Passed" : "Needs review"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
