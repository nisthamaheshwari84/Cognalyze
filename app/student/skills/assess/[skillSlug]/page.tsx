import React from "react";
import FullscreenAssessmentStudio from "@/components/skills/v2/FullscreenAssessmentStudio";

export default async function SkillFullscreenAssessmentPage({
  params,
}: {
  params: Promise<{ skillSlug: string }>;
}) {
  const { skillSlug } = await params;
  return <FullscreenAssessmentStudio skillSlug={decodeURIComponent(skillSlug)} />;
}
