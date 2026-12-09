import React from "react";
import { ServicesClient } from "@/components/public/ServicesClient";
import { getServerServices } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ServicesPage() {
  const services = await getServerServices();
  return <ServicesClient initialServices={services} />;
}
