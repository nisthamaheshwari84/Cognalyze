import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "About Cognalyze & Platform FAQ",
  description: "Learn how Cognalyze evaluates engineering talent with Student DNA, multi-agent project review, and transparent evidence workflows.",
  canonicalPath: "/about",
});

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
