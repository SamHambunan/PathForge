"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { BrandMark } from "@/components/brand-mark";
import { useRoadmapWorkspace } from "@/components/roadmap-workspace-provider";

const WORKSPACE_NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/playground", label: "Playground" },
] as const;

function NavLinks({
  pathname,
  variant,
  onNavigate,
}: {
  pathname: string;
  variant: "bar" | "mobile";
  onNavigate?: () => void;
}) {
  return (
    <>
      {WORKSPACE_NAV.map((item) => {
        const isActive = pathname === item.href;
        const className = `rounded-[5px] px-3 ${variant === "mobile" ? "py-2 text-sm" : "py-1.5 text-[13px]"} transition-colors duration-150 ${
                isActive
                  ? "bg-surface-1 font-semibold text-surface-6"
                  : "font-medium text-surface-5 hover:bg-surface-0 hover:text-surface-6"
              }`;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={className}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function WeakTopicsList({ onNavigate }: { onNavigate?: () => void }) {
  const { dashboard, listStatus } = useRoadmapWorkspace();
  if (listStatus !== "ready" || !dashboard) return null;

  return (
    <section aria-label="WeakTopics" className="mt-5 border-t border-surface-2 pt-4">
      <h2 className="px-2 text-xs font-semibold text-surface-6">WeakTopics</h2>
      {dashboard.weak_topics.length === 0 ? (
        <p className="px-2 py-2 text-xs text-surface-5">No active WeakTopics.</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {dashboard.weak_topics.map(({ lesson, roadmap, score_percent }) => (
            <li key={lesson.id}>
              <Link
                href={`/lessons/${lesson.id}`}
                onClick={onNavigate}
                className="flex items-start justify-between gap-2 rounded-[5px] px-2 py-2 text-xs hover:bg-surface-1"
              >
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{lesson.title}</span>
                  <span className="mt-0.5 block text-surface-5">{roadmap.title}</span>
                </span>
                <span className="shrink-0 font-mono text-weak tabular-nums">{score_percent}%</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RoadmapSwitcher({
  onSelect,
}: {
  onSelect?: () => void;
}) {
  const {
    roadmaps,
    selectedRoadmapId,
    isComposing,
    listStatus,
    listError,
    selectRoadmap,
    openComposer,
    retryLoadRoadmaps,
  } = useRoadmapWorkspace();

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between px-2">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-surface-5">
          Roadmaps
        </p>
        <button
          type="button"
          onClick={() => {
            openComposer();
            onSelect?.();
          }}
          aria-label="New Roadmap"
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-[4px] border border-surface-3 bg-surface-white px-2 text-[11px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
        >
          <svg
            width="10"
            height="10"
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
          New
        </button>
      </div>

      <div className="mt-2">
        {listStatus === "loading" && (
          <div className="space-y-1.5 px-1" aria-busy="true">
            <div className="h-12 w-full animate-pulse rounded-[5px] bg-surface-1" />
            <div className="h-12 w-full animate-pulse rounded-[5px] bg-surface-1" />
          </div>
        )}

        {listStatus === "error" && (
          <div className="rounded-[5px] border border-weak-border bg-weak-bg p-2.5 text-xs text-weak">
            <p className="leading-4">{listError ?? "Failed to load Roadmaps."}</p>
            <button
              type="button"
              onClick={retryLoadRoadmaps}
              className="mt-2 cursor-pointer font-medium underline underline-offset-4"
            >
              Retry
            </button>
          </div>
        )}

        {listStatus === "ready" && roadmaps.length === 0 && (
          <p className="px-2 py-2 text-xs text-surface-5">No Roadmaps yet.</p>
        )}

        {listStatus === "ready" && roadmaps.length > 0 && (
          <ul
            role="list"
            aria-label="Saved Roadmaps"
            className="max-h-[46vh] space-y-1 overflow-y-auto pr-0.5"
          >
            {roadmaps.map((item) => {
              const isActive = !isComposing && selectedRoadmapId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => {
                      selectRoadmap(item.id);
                      onSelect?.();
                    }}
                    className={`w-full cursor-pointer rounded-[5px] border px-2.5 py-2 text-left transition-colors duration-150 ${
                      isActive
                        ? "border-surface-6 bg-surface-white text-surface-6"
                        : "border-transparent text-surface-5 hover:border-surface-2 hover:bg-surface-white hover:text-surface-6"
                    }`}
                  >
                    <span
                      className={`block truncate text-[13px] ${
                        isActive ? "font-semibold text-surface-6" : "font-medium"
                      }`}
                    >
                      {item.title}
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2 text-[11px] text-surface-5">
                      <span className="truncate">{item.track_label}</span>
                      <span className="shrink-0 font-mono tabular-nums">
                        {item.completed_lessons_count}/{item.lessons_count}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { learner, status, logout, retryBootstrap } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    setMobileMenuOpen(false);
    await logout();
    setSigningOut(false);
  }

  if (status === "error") {
    return (
      <div className="min-h-screen flex flex-col bg-surface-0 text-surface-6">
        <header className="h-14 border-b border-surface-2 bg-surface-white px-4 sm:px-6 flex items-center">
          <BrandMark href="/" />
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-10">
          <div className="w-full max-w-md rounded-[6px] border border-surface-2 bg-surface-white p-6">
            <h1 className="text-lg font-semibold tracking-[-0.02em] text-surface-6">
              Unable to verify your session
            </h1>
            <p className="mt-2 text-sm leading-6 text-surface-5">
              The Pathforge API could not be reached right now. Your saved session is
              still intact—retry once the service responds.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={retryBootstrap}
                className="inline-flex h-9 cursor-pointer items-center rounded-[5px] bg-surface-6 px-4 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex h-9 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-4 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Log in again"}
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (status === "loading" || status === "unauthenticated" || !learner) {
    return (
      <div className="min-h-screen flex flex-col bg-surface-0">
        <header className="h-14 border-b border-surface-2 bg-surface-white px-4 sm:px-6 flex items-center justify-between">
          <div className="h-5 w-24 animate-pulse rounded bg-surface-2" />
          <div className="h-8 w-20 animate-pulse rounded bg-surface-1" />
        </header>
        <div className="flex-1 grid lg:grid-cols-[248px_1fr]">
          <aside className="hidden lg:block border-r border-surface-2 bg-surface-0 p-4 space-y-3">
            <div className="h-4 w-20 animate-pulse rounded bg-surface-2" />
            <div className="h-9 w-full animate-pulse rounded bg-surface-1" />
          </aside>
          <main className="bg-surface-white p-6 sm:p-8 space-y-4">
            <div className="h-7 w-56 animate-pulse rounded bg-surface-2" />
            <div className="h-24 w-full max-w-2xl animate-pulse rounded bg-surface-1" />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-0 text-surface-6">
      <header className="sticky top-0 z-20 h-14 border-b border-surface-2 bg-surface-white">
        <div className="flex h-full items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <BrandMark href="/dashboard" />
            <nav
              aria-label="Primary"
              className="hidden md:flex items-center gap-1"
            >
              <NavLinks pathname={pathname} variant="bar" />
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-3">
            <span className="text-[13px] text-surface-5">{learner.name}</span>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex h-8 cursor-pointer items-center rounded-[5px] border border-surface-3 bg-surface-white px-3 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-workspace-nav"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[5px] border border-surface-3 bg-surface-white text-surface-6 transition-colors duration-150 hover:bg-surface-1 md:hidden"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              {mobileMenuOpen ? (
                <path
                  d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              ) : (
                <path
                  d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              )}
            </svg>
          </button>
        </div>

        {mobileMenuOpen && (
          <div
            id="mobile-workspace-nav"
            className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-surface-2 bg-surface-white px-4 py-3 md:hidden"
          >
            <nav aria-label="Mobile Primary" className="flex flex-col gap-1">
              <NavLinks
                pathname={pathname}
                variant="mobile"
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </nav>
            <RoadmapSwitcher onSelect={() => setMobileMenuOpen(false)} />
            {pathname !== "/dashboard" && (
              <WeakTopicsList onNavigate={() => setMobileMenuOpen(false)} />
            )}
            <div className="mt-3 flex items-center justify-between border-t border-surface-2 pt-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-surface-6">
                  {learner.name}
                </p>
                <p className="truncate font-mono text-[11px] text-surface-5">
                  {learner.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="ml-3 shrink-0 cursor-pointer rounded-[5px] border border-surface-3 bg-surface-white px-3 py-1.5 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1 disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside aria-label="Learning workspace" className="hidden border-r border-surface-2 bg-surface-0 px-4 md:block">
          <div className="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-y-auto pb-5">
            <RoadmapSwitcher />
            <WeakTopicsList />
          </div>
        </aside>

        <main className="min-w-0 bg-surface-white px-4 py-6 sm:px-8 sm:py-8 [--tutor-width:min(26rem,38vw)] md:has-[[data-lesson-tutor][open]]:pr-[calc(var(--tutor-width)+2rem)]">
          {children}
        </main>
      </div>
    </div>
  );
}
