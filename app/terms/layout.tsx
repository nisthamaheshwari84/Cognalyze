import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Terms of Service",
  description: "Review Cognalyze terms of usage, account responsibilities, AI evaluation disclaimers, and intellectual property policies.",
  canonicalPath: "/terms",
});

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children;
}
