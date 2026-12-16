import React from "react";
import { notFound } from "next/navigation";
import { getDomainBySlug, getSkillsByDomainSlug } from "@/lib/skills/v2/catalog";
import DomainExploreClient from "@/components/skills/v2/DomainExploreClient";

interface Props {
  params: Promise<{ domainSlug: string }>;
}

export default async function DomainExplorePage({ params }: Props) {
  const { domainSlug } = await params;
  const domain = getDomainBySlug(domainSlug);
  if (!domain) {
    notFound();
  }

  const skills = getSkillsByDomainSlug(domain.slug);
  return <DomainExploreClient domain={domain} skills={skills} />;
}
