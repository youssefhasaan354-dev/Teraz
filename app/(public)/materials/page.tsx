import React from "react";
import { MaterialsClient } from "@/components/public/MaterialsClient";
import { getServerMaterials } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function MaterialsPage() {
  const materials = await getServerMaterials();
  return <MaterialsClient initialMaterials={materials} />;
}
