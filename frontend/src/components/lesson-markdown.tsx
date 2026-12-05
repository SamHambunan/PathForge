"use client";

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h3 className="mt-7 mb-2.5 text-base font-semibold tracking-[-0.015em] text-surface-6 first:mt-0">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h3 className="mt-7 mb-2.5 text-base font-semibold tracking-[-0.015em] text-surface-6 first:mt-0">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="mt-5 mb-2 text-[15px] font-semibold tracking-[-0.01em] text-surface-6 first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="mt-3 text-[15px] leading-7 text-surface-6 first:mt-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-7 text-surface-6">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[15px] leading-7 text-surface-6">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-1">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mt-4 rounded-[6px] border border-surface-2 bg-surface-0 px-4 py-3 text-sm leading-6 text-surface-5">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="mt-4 overflow-x-auto rounded-[6px] border border-surface-2 bg-surface-0 p-4 font-mono text-[13px] leading-6 text-surface-6 [&_code]:rounded-none [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0">
      {children}
    </pre>
  ),
  code: ({ className, children }) => {
    const isBlock = Boolean(className?.includes("language-"));
    if (isBlock) {
      return <code className="font-mono text-[13px]">{children}</code>;
    }

    return (
      <code className="rounded-[4px] border border-surface-2 bg-surface-0 px-1.5 py-0.5 font-mono text-[13px] text-surface-6">
        {children}
      </code>
    );
  },
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-surface-6 underline underline-offset-4 hover:text-surface-5"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="mt-4 overflow-x-auto rounded-[6px] border border-surface-2">
      <table className="w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="border-b border-surface-2 bg-surface-0 text-xs font-medium text-surface-5">
      {children}
    </thead>
  ),
  th: ({ children }) => <th className="px-3.5 py-2.5">{children}</th>,
  td: ({ children }) => (
    <td className="border-t border-surface-2 px-3.5 py-2.5 text-surface-6">
      {children}
    </td>
  ),
  hr: () => <hr className="my-6 border-surface-2" />,
};

export function LessonMarkdown({ content }: { content: string }) {
  return (
    <div className="min-w-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={MARKDOWN_COMPONENTS}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
