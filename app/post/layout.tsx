import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Engineering Community & Hiring Posts",
  description: "Explore live hiring drives, engineering project notes, and collaborative candidate opportunities across Cognalyze.",
  canonicalPath: "/post",
});

export default function PostLayout({ children }: { children: ReactNode }) {
  return children;
}
