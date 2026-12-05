import { Suspense } from "react";
import { RoadmapWorkspaceProvider } from "@/components/roadmap-workspace-provider";
import { WorkspaceShell } from "@/components/workspace-shell";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <RoadmapWorkspaceProvider>
        <WorkspaceShell>{children}</WorkspaceShell>
      </RoadmapWorkspaceProvider>
    </Suspense>
  );
}
