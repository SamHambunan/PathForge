import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { EntryNavActions } from "@/components/entry-nav-actions";

const CANONICAL_TRACKS = [
  "Web Development",
  "Mobile Development",
  "Backend",
  "Databases",
  "Software Architecture",
  "Cybersecurity",
  "DevOps/Cloud",
  "Systems Programming",
  "Software Testing/QA",
] as const;

const WORKFLOW_STAGES = [
  {
    code: "STAGE 01",
    title: "Goal Prompt to Editable Roadmap",
    detail: "Organize Modules and Lesson stubs across canonical engineering Tracks.",
  },
  {
    code: "STAGE 02",
    title: "Bite-Sized Lessons & QuickChecks",
    detail: "Study 5–15 minute units with diagrams, pitfalls, and deterministic scoring.",
  },
  {
    code: "STAGE 03",
    title: "In-Browser Playground & CodeReview",
    detail: "Run JavaScript or Python locally in Web Workers and request structured review.",
  },
  {
    code: "STAGE 04",
    title: "Personal Tutor & WeakTopic Loop",
    detail: "Resolve misunderstandings in context and clear WeakTopics above 70%.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface-0 text-surface-6">
      <header className="h-14 border-b border-surface-2 bg-surface-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" />
          <EntryNavActions />
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-start">
            <div className="max-w-xl">
              <h1 className="text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-surface-6 sm:text-[40px]">
                One learning goal to structured engineering practice.
              </h1>
              <p className="mt-4 text-base leading-7 text-surface-5">
                Pathforge turns a natural-language goal into an editable Roadmap of
                Modules and bite-sized Lessons—paired with deterministic QuickChecks,
                an in-browser JavaScript and Python Playground, structured CodeReview,
                and a lesson-scoped Personal Tutor.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center justify-center rounded-[5px] bg-surface-6 px-5 text-sm font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
                >
                  Create Learner account
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center justify-center rounded-[5px] border border-surface-3 bg-surface-white px-5 text-sm font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
                >
                  Log in to Workspace
                </Link>
              </div>
            </div>

            <div className="rounded-[6px] border border-surface-2 bg-surface-white">
              <div className="flex items-center justify-between border-b border-surface-2 px-4 py-3">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-surface-5">
                  Workspace Architecture
                </span>
                <span className="font-mono text-[11px] text-surface-5">
                  4 Core Loops
                </span>
              </div>
              <div className="divide-y divide-surface-2">
                {WORKFLOW_STAGES.map((stage) => (
                  <div key={stage.code} className="px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-surface-6">
                        {stage.title}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-surface-5 tabular-nums">
                        {stage.code}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] leading-5 text-surface-5">
                      {stage.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-surface-2 bg-surface-white">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-surface-5">
                Canonical Tracks
              </span>
              <span className="font-mono text-[11px] text-surface-5 tabular-nums">
                9 Disciplines
              </span>
            </div>
            <ul className="mt-4 flex flex-wrap gap-2">
              {CANONICAL_TRACKS.map((track) => (
                <li
                  key={track}
                  className="rounded-[4px] border border-surface-2 bg-surface-0 px-2.5 py-1 text-xs font-medium text-surface-6"
                >
                  {track}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
