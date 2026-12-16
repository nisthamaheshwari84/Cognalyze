import type { ReactNode } from "react";
import { buildNoIndexMetadata } from "@/lib/seo/metadata";

export const metadata = buildNoIndexMetadata(
  "Admin Operations Console",
  "Restricted administrative portal for Cognalyze platform operations."
);

export default function AdminWorkspaceLayout({ children }: { children: ReactNode }) {
  return children;
}
