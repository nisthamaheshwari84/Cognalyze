import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Student Intelligence Workspace",
  "Private student workspace for Student DNA, placement prep, projects, and matched opportunities."
);

export default function StudentWorkspaceLayout({ children }: { children: ReactNode }) {
  return children;
}
