import React from "react";
import { ProjectsClient } from "@/components/public/ProjectsClient";
import {
  getServerCategories,
  getServerPublishedProjects,
} from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ProjectsPage() {
  const [projects, categories] = await Promise.all([
    getServerPublishedProjects(),
    getServerCategories(),
  ]);

  return <ProjectsClient initialProjects={projects} initialCategories={categories} />;
}
