import { RoadmapWorkspaceProvider } from "@/components/roadmap-workspace-provider";
import { WorkspaceShell } from "@/components/workspace-shell";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoadmapWorkspaceProvider>
      <WorkspaceShell>{children}</WorkspaceShell>
    </RoadmapWorkspaceProvider>
  );
}
