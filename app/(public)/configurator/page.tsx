import React from "react";
import { ConfiguratorClient } from "@/components/public/ConfiguratorClient";
import { getServerConfiguratorOptions } from "@/lib/firebase/server-data";

export const revalidate = 60;

export default async function ConfiguratorPage() {
  const options = await getServerConfiguratorOptions();
  return <ConfiguratorClient initialOptions={options} />;
}
