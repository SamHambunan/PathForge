import { Suspense } from "react";
import Link from "next/link";
import {
  LessonHydrationSkeleton,
  LessonWorkspace,
} from "@/components/lesson-workspace";

async function LessonRoute({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;

  if (!/^\d+$/.test(lessonId) || Number(lessonId) <= 0) {
    return (
      <div className="mx-auto max-w-[70ch]">
        <div className="rounded-[6px] border border-surface-2 bg-surface-0 p-6">
          <h1 className="text-base font-semibold text-surface-6">
            Lesson not found
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-surface-5">
            The requested Lesson identifier is invalid.
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex h-8 items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-xs font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const numericId = Number(lessonId);

  return <LessonWorkspace key={numericId} lessonId={numericId} />;
}

export default function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  return (
    <Suspense fallback={<LessonHydrationSkeleton />}>
      <LessonRoute params={params} />
    </Suspense>
  );
}
