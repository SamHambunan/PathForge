import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { EntryNavActions } from "@/components/entry-nav-actions";

const capabilities = [
  ["Plan your study", "Turn a learning goal into an editable Roadmap of Modules and Lessons."],
  ["Study and practice", "Read bite-sized Lessons, then run JavaScript or Python in your browser and request CodeReview."],
  ["Review your progress", "Take scored QuickChecks and jump back to Lessons flagged as WeakTopics."],
] as const;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-surface-0 text-surface-6">
      <header className="h-14 border-b border-surface-2 bg-surface-white">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandMark href="/" />
          <EntryNavActions />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
          <div>
            <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">
              Study software engineering one Lesson at a time.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-7 text-surface-5">
              Build a Roadmap around what you want to learn, practice in your browser,
              and see which Lessons to revisit.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="rounded-[5px] bg-surface-6 px-4 py-2.5 text-sm font-medium text-surface-white hover:bg-[#27272a]"
              >
                Register as a Learner
              </Link>
              <Link
                href="/login"
                className="rounded-[5px] border border-surface-3 bg-surface-white px-4 py-2.5 text-sm font-medium hover:bg-surface-1"
              >
                Log in
              </Link>
            </div>
          </div>

          <dl className="divide-y divide-surface-2 border-y border-surface-2">
            {capabilities.map(([title, detail]) => (
              <div key={title} className="py-4">
                <dt className="text-sm font-semibold">{title}</dt>
                <dd className="mt-1 text-sm leading-6 text-surface-5">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
      </main>
    </div>
  );
}
