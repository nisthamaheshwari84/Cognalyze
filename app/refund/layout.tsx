import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Refund and Cancellation Policy",
  description: "Transparent details on Cognalyze's current free access model and future subscription cancellation and refund terms.",
  canonicalPath: "/refund",
});

export default function RefundLayout({ children }: { children: ReactNode }) {
  return children;
}
