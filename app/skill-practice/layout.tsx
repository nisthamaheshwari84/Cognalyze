import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Skill Practice Hub & AI Data Arena",
  description: "Train systematically across DSA, AI & Data Engineering, SQL labs, and system design with prerequisite-guided progression.",
  canonicalPath: "/skill-practice",
});

export default function SkillPracticeLayout({ children }: { children: ReactNode }) {
  return children;
}
