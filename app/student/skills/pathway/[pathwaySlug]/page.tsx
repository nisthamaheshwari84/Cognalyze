import React from "react";
import { notFound } from "next/navigation";
import { getSkillBySlug } from "@/lib/skills/v2/catalog";
import { getPathwayBySlug } from "@/lib/skills/v2/pathways";
import PathwayExploreClient from "@/components/skills/v2/PathwayExploreClient";

interface Props {
  params: Promise<{ pathwaySlug: string }>;
}

export default async function PathwayExplorePage({ params }: Props) {
  const { pathwaySlug } = await params;
  const pathway = getPathwayBySlug(pathwaySlug);
  if (!pathway) {
    notFound();
  }

  const orderedSkills = pathway.orderedSkillSlugs
    .map((slug) => getSkillBySlug(slug))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const optionalSkills = (pathway.optionalSkillSlugs || [])
    .map((slug) => getSkillBySlug(slug))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  return (
    <PathwayExploreClient
      pathway={pathway}
      orderedSkills={orderedSkills}
      optionalSkills={optionalSkills}
    />
  );
}
