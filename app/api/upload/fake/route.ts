import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/session";
import { getStorageProvider } from "@/lib/storage";

/**
 * POST /api/upload/fake
 * Local / Playwright emulator upload target used strictly when StorageProvider === "fake".
 */
export async function POST(req: NextRequest) {
  const provider = getStorageProvider();
  if (provider.name !== "fake") {
    return NextResponse.json({ error: "Fake upload disabled in production" }, { status: 403 });
  }

  const auth = await requireAdminPermission(req, "media:write");
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "teraz/media");
    const publicId = formData.get("public_id")
      ? String(formData.get("public_id"))
      : undefined;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const uploaded = await provider.uploadBuffer(buf, {
      folder,
      publicId,
      filename: file.name,
      mimeType: file.type,
    });

    return NextResponse.json({
      public_id: uploaded.publicId,
      secure_url: uploaded.secureUrl,
      url: uploaded.url,
      bytes: uploaded.bytes,
      width: uploaded.width || 1280,
      height: uploaded.height || 720,
      format: uploaded.format || "webp",
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Upload failed" }, { status: 500 });
  }
}
