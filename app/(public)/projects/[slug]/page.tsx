import React from "react";
import { notFound } from "next/navigation";
import { ProjectDetailClient } from "@/components/public/ProjectDetailClient";
import { getServerPublishedProjects } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ProjectDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const projects = await getServerPublishedProjects();
  const current = projects.find((p) => p.slug === params.slug);
  if (!current) {
    notFound();
  }

  return <ProjectDetailClient slug={params.slug} initialProject={current} />;
}
