import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Resume Intelligence & Role Alignment",
  description: "Inspect resume structure, ATS parsing compatibility, and evidence-backed bullet improvements without fabricated metrics.",
  canonicalPath: "/resume",
});

export default function ResumeLayout({ children }: { children: ReactNode }) {
  return children;
}
