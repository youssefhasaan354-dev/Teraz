import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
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
  "/privacy",
  "/terms",
  "/sitemap.xml",
];

const CMS_CACHE_TAGS = [
  "teraz-cms",
  "settings",
  "sections",
  "categories",
  "products",
  "projects",
  "faqs",
  "services",
  "materials",
  "testimonials",
  "stats",
  "configurator",
  "scroll-sequences",
];

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const secret =
      searchParams.get("secret") || req.headers.get("x-revalidate-secret") || "";
    const targetPath = searchParams.get("path");
    const targetTag = searchParams.get("tag");
    const revalidateAll = searchParams.get("all") === "1";

    const expectedSecret = getRevalidateSecret();
    const hasValidSecret = Boolean(expectedSecret && secret && secret === expectedSecret);

    const sessionUser = await getVerifiedAdminSession(req);
    const hasAdminAuth = Boolean(
      sessionUser && hasPermission(sessionUser.role, "publish:revalidate")
    );

    if (!hasAdminAuth && !hasValidSecret) {
      return NextResponse.json(
        {
          revalidated: false,
          message: "Unauthorized cache revalidation request",
        },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (targetTag) {
      revalidateTag(targetTag);
    }
    if (revalidateAll || !targetPath) {
      for (const tag of CMS_CACHE_TAGS) {
        revalidateTag(tag);
      }
      revalidatePath("/", "layout");
      for (const route of PUBLIC_ROUTES_TO_REVALIDATE) {
        revalidatePath(route);
      }
      revalidatePath("/categories/[slug]", "page");
      revalidatePath("/products/[slug]", "page");
      revalidatePath("/projects/[slug]", "page");
    } else {
      revalidateTag("teraz-cms");
      revalidatePath(targetPath);
    }

    return NextResponse.json(
      {
        revalidated: true,
        tags: targetTag ? ["teraz-cms", targetTag] : CMS_CACHE_TAGS,
        paths: revalidateAll || !targetPath ? PUBLIC_ROUTES_TO_REVALIDATE : [targetPath],
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        revalidated: false,
        message: err?.message || "Error revalidating path",
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
