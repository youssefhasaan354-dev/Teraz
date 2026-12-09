import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/session";
import { getStorageProvider } from "@/lib/storage";
import { adminDb, isAdminConfigured } from "@/lib/firebase/admin";

function validateFolder(folder: string): boolean {
  if (!folder) return false;
  return /^(teraz\/[a-zA-Z0-9/_-]+|sequences\/[a-zA-Z0-9_-]+)$/.test(folder);
}

async function findAssetReferences(targetUrlOrId: string): Promise<string[]> {
  if (!targetUrlOrId) return [];
  const refs: string[] = [];

  if (!isAdminConfigured || !adminDb) return refs;

  const matches = (val: unknown): boolean => {
    if (typeof val !== "string") return false;
    return val === targetUrlOrId || val.includes(targetUrlOrId);
  };

  try {
    const [settingsSnap, catsSnap, prodsSnap, projsSnap, seqSnap, matsSnap, secSnap] =
      await Promise.all([
        adminDb.collection("settings").doc("site").get(),
        adminDb.collection("categories").get(),
        adminDb.collection("products").get(),
        adminDb.collection("projects").get(),
        adminDb.collection("scrollSequences").get(),
        adminDb.collection("materials").get(),
        adminDb.collection("sections").get(),
      ]);

    if (settingsSnap.exists) {
      const s = settingsSnap.data() || {};
      if (
        matches(s?.logo?.full) ||
        matches(s?.logo?.light) ||
        matches(s?.logo?.mark) ||
        matches(s?.logo?.favicon) ||
        matches(s?.seoDefaults?.ogImage)
      ) {
        refs.push("Site Settings");
      }
    }

    catsSnap.forEach((d) => {
      const data = d.data();
      if (matches(data.coverImage)) refs.push(`Category: ${data?.name?.ar || d.id}`);
    });
    prodsSnap.forEach((d) => {
      const data = d.data();
      if (Array.isArray(data.images) && data.images.some(matches)) {
        refs.push(`Product: ${data?.title?.ar || d.id}`);
      }
    });
    projsSnap.forEach((d) => {
      const data = d.data();
      if (
        (Array.isArray(data.images) && data.images.some(matches)) ||
        matches(data?.beforeAfterPair?.beforeImage) ||
        matches(data?.beforeAfterPair?.afterImage)
      ) {
        refs.push(`Project: ${data?.title?.ar || d.id}`);
      }
    });
    seqSnap.forEach((d) => {
      const data = d.data();
      if (matches(data.poster) || matches(data.pattern) || matches(data?.mobile?.pattern)) {
        refs.push(`Scroll Sequence: ${d.id}`);
      }
    });
    matsSnap.forEach((d) => {
      const data = d.data();
      if (matches(data.image)) refs.push(`Material: ${data?.name?.ar || d.id}`);
    });
    secSnap.forEach((d) => {
      const data = d.data();
      if (matches(data?.data?.mediaUrl || data?.mediaUrl)) {
        refs.push(`Section: ${d.id}`);
      }
    });
  } catch {
    // Non-blocking check
  }

  return refs;
}

/**
 * POST /api/upload/admin
 * - action="sign": Issues a Cloudinary signed upload payload (or fake upload payload in test/offline mode)
 * - action="delete": Checks asset references across Firestore before deleting from storage & media collection
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const action = body?.action;
  const folder = typeof body?.folder === "string" ? body.folder : "teraz/media";

  const neededPermission = folder.startsWith("sequences/")
    ? "scroll_videos:write"
    : "media:write";

  const auth = await requireAdminPermission(req, neededPermission);
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  const provider = getStorageProvider();

  if (action === "sign") {
    if (!validateFolder(folder)) {
      return NextResponse.json({ error: "Invalid target storage folder" }, { status: 400 });
    }
    const publicId =
      typeof body?.publicId === "string"
        ? body.publicId.replace(/[^a-zA-Z0-9._/-]/g, "-")
        : undefined;
    const overwrite = Boolean(body?.overwrite);
    const resourceType = body?.resourceType === "raw" ? "raw" : "image";
    const tags = Array.isArray(body?.tags) ? body.tags.map(String).slice(0, 10) : undefined;

    try {
      const signed = provider.createSignedUpload({
        folder,
        publicId,
        overwrite,
        resourceType,
        tags,
      });
      return NextResponse.json({ ok: true, signed });
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || "Storage provider not configured" },
        { status: 500 }
      );
    }
  }

  if (action === "delete") {
    const mediaId = typeof body?.mediaId === "string" ? body.mediaId : "";
    const publicId = typeof body?.publicId === "string" ? body.publicId : "";
    const assetUrl = typeof body?.url === "string" ? body.url : "";
    const force = Boolean(body?.force);

    if (!mediaId && !publicId) {
      return NextResponse.json({ error: "mediaId or publicId required" }, { status: 400 });
    }

    const references = await findAssetReferences(assetUrl || publicId);
    if (references.length > 0 && !force) {
      return NextResponse.json(
        {
          error: "هذا الملف مستخدم حالياً في أقسام أخرى من الموقع.",
          inUse: true,
          references,
        },
        { status: 409 }
      );
    }

    try {
      if (publicId) {
        await provider.delete(publicId);
      }
      if (mediaId && isAdminConfigured && adminDb) {
        await adminDb.collection("media").doc(mediaId).delete();
      }
      return NextResponse.json({ ok: true, deleted: true });
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || "Failed to delete asset" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ error: "Unsupported upload action" }, { status: 400 });
}
