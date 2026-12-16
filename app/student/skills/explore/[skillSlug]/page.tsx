import React from "react";
import { notFound } from "next/navigation";
import { V2_DOMAINS, getSkillBySlug } from "@/lib/skills/v2/catalog";
import { getUniversalWorkspacePackage, sanitizePackageForClient } from "@/lib/skills/v2/packages/registry";
import SkillExploreClient from "@/components/skills/v2/SkillExploreClient";

interface Props {
  params: Promise<{ skillSlug: string }>;
}

export default async function SkillExplorePage({ params }: Props) {
  const { skillSlug } = await params;
  const skill = getSkillBySlug(skillSlug);
  if (!skill) {
    notFound();
  }

  const domain = V2_DOMAINS.find((d) => d.id === skill.domainId) || null;
  const rawPackage = getUniversalWorkspacePackage(skill.slug);
  const sources = rawPackage?.sources || [];
  const sanitizedPackage = rawPackage ? sanitizePackageForClient(rawPackage) : null;

  return (
    <SkillExploreClient
      skill={skill}
      domain={domain}
      sources={sources}
      skillPackage={sanitizedPackage}
    />
  );
}
