import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getRevalidateSecret } from "@/lib/env";
import { getVerifiedAdminSession, hasPermission } from "@/lib/auth/session";

const PUBLIC_ROUTES_TO_REVALIDATE = [
  "/",
  "/categories",
  "/products",
  "/projects",
  "/configurator",
  "/materials",
  "/about",
  "/services",
  "/faq",
  "/contact",
  "/quote",
  "/sitemap.xml",
];

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const secret =
      searchParams.get("secret") || req.headers.get("x-revalidate-secret") || "";
    const targetPath = searchParams.get("path");
    const revalidateAll = searchParams.get("all") === "1";

    const expectedSecret = getRevalidateSecret();
    const hasValidSecret = Boolean(expectedSecret && secret && secret === expectedSecret);

    const sessionUser = await getVerifiedAdminSession(req);
    const hasAdminAuth = Boolean(
      sessionUser && hasPermission(sessionUser.role, "publish:revalidate")
    );

    if (!hasAdminAuth && !hasValidSecret) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (revalidateAll || !targetPath) {
      for (const route of PUBLIC_ROUTES_TO_REVALIDATE) {
        revalidatePath(route);
      }
      revalidatePath("/categories/[slug]", "page");
      revalidatePath("/products/[slug]", "page");
      revalidatePath("/projects/[slug]", "page");
    } else {
      revalidatePath(targetPath);
    }

    return NextResponse.json({
      revalidated: true,
      paths: revalidateAll || !targetPath ? PUBLIC_ROUTES_TO_REVALIDATE : [targetPath],
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { message: "Error revalidating path" },
      { status: 500 }
    );
  }
}
