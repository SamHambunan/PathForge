"use client";

import { useAuth } from "@/components/auth-provider";

const WORKSPACE_SURFACES = [
  {
    code: "ROADMAPS",
    title: "Goal Prompt & Editable Curriculum",
    description:
      "Generate a multi-phase Roadmap from one goal prompt, organize Modules, and manage Lesson stubs.",
  },
  {
    code: "LESSONS",
    title: "Bite-Sized Lessons & QuickChecks",
    description:
      "Hydrate focused 5–15 minute Lessons with Mermaid diagrams, code examples, and deterministic QuickChecks.",
  },
  {
    code: "PRACTICE",
    title: "In-Browser Playground & CodeReview",
    description:
      "Run JavaScript and Python in sandboxed browser Web Workers and request structured CodeReviews.",
  },
] as const;

export default function DashboardPage() {
  const { learner } = useAuth();

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-col gap-4 border-b border-surface-2 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-surface-6">
            Welcome, {learner?.name}
          </h1>
          <p className="mt-1 text-sm text-surface-5">
            Your Learner session is authenticated and persisted via Sanctum bearer token.
          </p>
        </div>

        <dl className="flex flex-wrap gap-6 font-mono text-xs text-surface-5 tabular-nums">
          <div>
            <dt className="uppercase tracking-[0.06em]">Learner ID</dt>
            <dd className="mt-0.5 text-sm font-medium text-surface-6">
              #{learner?.id}
            </dd>
          </div>
          <div>
            <dt className="uppercase tracking-[0.06em]">Session</dt>
            <dd className="mt-0.5 text-sm font-medium text-pass">ACTIVE</dd>
          </div>
        </dl>
      </div>

      <section aria-labelledby="workspace-surfaces-heading">
        <div className="flex items-center justify-between">
          <h2
            id="workspace-surfaces-heading"
            className="text-sm font-semibold tracking-[-0.01em] text-surface-6"
          >
            Workspace Overview
          </h2>
          <span className="font-mono text-[11px] text-surface-5">
            Base Shell Ready
          </span>
        </div>

        <div className="mt-3 divide-y divide-surface-2 rounded-[6px] border border-surface-2 bg-surface-0">
          {WORKSPACE_SURFACES.map((surface) => (
            <div
              key={surface.code}
              className="flex flex-col gap-1.5 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <div>
                <h3 className="text-sm font-medium text-surface-6">
                  {surface.title}
                </h3>
                <p className="mt-0.5 text-[13px] leading-5 text-surface-5">
                  {surface.description}
                </p>
              </div>
              <span className="shrink-0 font-mono text-[11px] tracking-[0.06em] text-surface-5">
                {surface.code}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
