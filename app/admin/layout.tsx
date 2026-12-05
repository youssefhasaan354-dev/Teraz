import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getVerifiedAdminSession } from "@/lib/auth/session";
import { AdminShellClient } from "@/components/admin/AdminShellClient";
import { isEmulatorMode } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get("x-pathname") || "";

  // Render login route cleanly without sidebar or auth redirect loop
  if (pathname === "/admin/login" || pathname.startsWith("/admin/login/")) {
    return <div className="min-h-screen bg-[#140F0D] text-cream">{children}</div>;
  }

  const user = await getVerifiedAdminSession();
  if (!user) {
    redirect(`/admin/login${pathname ? `?redirect=${encodeURIComponent(pathname)}` : ""}`);
  }

  const isCloudConfigured = Boolean(
    !isEmulatorMode() &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== "your_firebase_api_key_here"
  );

  return (
    <AdminShellClient user={user} isCloudConfigured={isCloudConfigured}>
      {children}
    </AdminShellClient>
  );
}
