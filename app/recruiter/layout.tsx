import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Recruiter Intelligence Workspace",
  "Private hiring workspace for Role DNA, candidate evaluation, and structured decision rooms."
);

export default function RecruiterWorkspaceLayout({ children }: { children: ReactNode }) {
  return children;
}
