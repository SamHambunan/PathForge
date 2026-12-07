import Link from "next/link";

export function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-[-0.02em] text-surface-6 transition-opacity duration-150 hover:opacity-75"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="17"
          height="17"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M5.5 13.5V6.5H10.5C12.1569 6.5 13.5 7.61929 13.5 9C13.5 10.3807 12.1569 11.5 10.5 11.5H5.5"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="square"
        />
        <circle cx="14" cy="14" r="1.25" fill="currentColor" />
      </svg>
      <span>Pathforge</span>
    </Link>
  );
}
