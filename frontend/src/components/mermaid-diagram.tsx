"use client";

import { useEffect, useId, useRef, useState } from "react";

interface RenderState {
  definition: string;
  status: "ready" | "error";
  svg: string;
}

export function MermaidDiagram({ definition }: { definition: string }) {
  const reactId = useId();
  const renderCounterRef = useRef(0);
  const [renderState, setRenderState] = useState<RenderState | null>(null);

  useEffect(() => {
    let cancelled = false;
    const baseId = reactId.replace(/[^a-zA-Z0-9_-]/g, "");
    renderCounterRef.current += 1;
    const renderId = `pf-mermaid-${baseId}-${renderCounterRef.current}`;

    async function renderDiagram() {
      try {
        const [{ default: mermaid }, { default: DOMPurify }] = await Promise.all([
          import("mermaid"),
          import("dompurify"),
        ]);

        if (cancelled) return;

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          theme: "base",
          flowchart: { htmlLabels: false },
          themeVariables: {
            background: "#fafafa",
            primaryColor: "#ffffff",
            primaryTextColor: "#111111",
            primaryBorderColor: "#cfcfcf",
            lineColor: "#6b6b6b",
            secondaryColor: "#f2f2f2",
            tertiaryColor: "#fafafa",
            fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
          },
        });

        const { svg } = await mermaid.render(renderId, definition);
        const sanitizedSvg = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true },
        });

        if (cancelled) return;

        if (!sanitizedSvg.trim()) {
          setRenderState({ definition, status: "error", svg: "" });
          return;
        }

        setRenderState({ definition, status: "ready", svg: sanitizedSvg });
      } catch {
        // Mermaid can append a stray #d<id> error element to document.body on syntax errors.
        document.getElementById(`d${renderId}`)?.remove();

        if (!cancelled) {
          setRenderState({ definition, status: "error", svg: "" });
        }
      }
    }

    void renderDiagram();

    return () => {
      cancelled = true;
      document.getElementById(`d${renderId}`)?.remove();
    };
  }, [definition, reactId]);

  const isCurrent = renderState !== null && renderState.definition === definition;

  if (!isCurrent) {
    return (
      <div
        aria-busy="true"
        className="rounded-[6px] border border-surface-2 bg-surface-0 p-5"
      >
        <div className="h-44 w-full animate-pulse rounded bg-surface-1" />
      </div>
    );
  }

  if (renderState.status === "error") {
    return (
      <div className="rounded-[6px] border border-surface-2 bg-surface-0">
        <div className="border-b border-surface-2 px-4 py-2.5 text-xs font-medium text-surface-5">
          Visual diagram unavailable — showing Mermaid source
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-6 text-surface-6">
          <code>{definition}</code>
        </pre>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-[6px] border border-surface-2 bg-surface-0 p-4 sm:p-5">
      <div
        className="flex justify-center [&_svg]:max-w-full [&_svg]:h-auto"
        dangerouslySetInnerHTML={{ __html: renderState.svg }}
      />
    </div>
  );
}
