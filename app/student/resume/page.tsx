"use client";

import React, { Suspense } from "react";
import ResumeIntelligenceWorkspace from "@/components/resume/ResumeIntelligenceWorkspace";

export default function StudentResumePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: "100vh",
            background: "#FAF9F6",
            color: "#6B7280",
            padding: 40,
            textAlign: "center",
            fontFamily: "var(--font-inter, sans-serif)",
          }}
        >
          Loading Resume &amp; Career Intelligence Workspace...
        </div>
      }
    >
      <ResumeIntelligenceWorkspace />
    </Suspense>
  );
}
