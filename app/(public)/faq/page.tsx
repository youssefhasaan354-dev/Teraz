import React from "react";
import { FaqClient } from "@/components/public/FaqClient";
import { getServerFAQs } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function FAQPage() {
  const faqs = await getServerFAQs();
  return <FaqClient initialFAQs={faqs} />;
}
