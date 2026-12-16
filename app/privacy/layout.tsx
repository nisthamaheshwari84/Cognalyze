import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Privacy Policy",
  description: "Read how Cognalyze collects, processes, protects, and deletes personal student and recruiter data.",
  canonicalPath: "/privacy",
});

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return children;
}
