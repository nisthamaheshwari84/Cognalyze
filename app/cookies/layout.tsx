import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Cookie Policy",
  description: "Understand how Cognalyze uses essential authentication cookies and optional functional or analytics preferences.",
  canonicalPath: "/cookies",
});

export default function CookiesLayout({ children }: { children: ReactNode }) {
  return children;
}
