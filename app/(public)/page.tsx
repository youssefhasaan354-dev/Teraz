import React from "react";
import { HomeClient } from "@/components/public/HomeClient";
import {
  getServerCategories,
  getServerPublishedProjects,
  getServerTestimonials,
  getServerFAQs,
  getServerStats,
  getServerServices,
  getServerPageSections,
  getServerScrollSequences,
  getServerConfiguratorOptions,
} from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function HomePage() {
  const [
    categories,
    projects,
    testimonials,
    faqs,
    stats,
    services,
    sections,
    sequences,
    configuratorOptions,
  ] = await Promise.all([
    getServerCategories(),
    getServerPublishedProjects(),
    getServerTestimonials(),
    getServerFAQs(),
    getServerStats(),
    getServerServices(),
    getServerPageSections(),
    getServerScrollSequences(),
    getServerConfiguratorOptions(),
  ]);

  return (
    <HomeClient
      initialCategories={categories}
      initialProjects={projects}
      initialTestimonials={testimonials}
      initialFAQs={faqs}
      initialStats={stats}
      initialServices={services}
      initialSections={sections}
      initialSequences={sequences}
      initialConfiguratorOptions={configuratorOptions}
    />
  );
}
