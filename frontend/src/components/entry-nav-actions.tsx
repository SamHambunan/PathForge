"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth-provider";

export function EntryNavActions() {
  const { status } = useAuth();

  if (status === "authenticated") {
    return (
      <div className="flex items-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center rounded-[5px] bg-surface-6 px-3.5 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
        >
          Open Workspace
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        className="inline-flex h-9 items-center rounded-[5px] border border-surface-3 bg-surface-white px-3.5 text-[13px] font-medium text-surface-6 transition-colors duration-150 hover:bg-surface-1"
      >
        Log in
      </Link>
      <Link
        href="/register"
        className="inline-flex h-9 items-center rounded-[5px] bg-surface-6 px-3.5 text-[13px] font-medium text-surface-white transition-colors duration-150 hover:bg-[#27272a]"
      >
        Create account
      </Link>
    </div>
  );
}
