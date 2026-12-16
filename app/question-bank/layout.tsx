import type { ReactNode } from "react";
import { buildPublicMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicMetadata({
  title: "Company-Wise & Role-Wise Technical Question Bank",
  description: "Practice curated DSA, SQL, core CS, system design, and AI engineering problems with real code execution and structured brain notes.",
  canonicalPath: "/question-bank",
});

export default function QuestionBankLayout({ children }: { children: ReactNode }) {
  return children;
}
