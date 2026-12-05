import type { SignedUploadParams } from "./types";

export interface ClientUploadResult {
  publicId: string;
  url: string;
  secureUrl: string;
  width?: number;
  height?: number;
  bytes: number;
  format?: string;
}

/**
 * Requests a signed upload token from `/api/upload/admin`, then uploads the File/Blob
 * directly to Cloudinary (or `/api/upload/fake` in emulator/offline test mode).
 */
export async function uploadAssetFromClient(
  file: Blob,
  options: {
    folder: string;
    filename: string;
    publicId?: string;
    overwrite?: boolean;
    tags?: string[];
  }
): Promise<ClientUploadResult> {
  const signRes = await fetch("/api/upload/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "sign",
      folder: options.folder,
      publicId: options.publicId,
      overwrite: options.overwrite,
      tags: options.tags,
      resourceType: "image",
    }),
  });

  if (!signRes.ok) {
    const errJson = await signRes.json().catch(() => ({}));
    throw new Error(errJson.error || "تعذر الحصول على تصريح الرفع.");
  }

  const { signed }: { signed: SignedUploadParams } = await signRes.json();

  const form = new FormData();
  form.append("file", file, options.filename);
  form.append("folder", signed.folder);

  if (signed.provider === "cloudinary") {
    form.append("api_key", signed.apiKey);
    form.append("timestamp", String(signed.timestamp));
    form.append("signature", signed.signature);
    if (signed.publicId) form.append("public_id", signed.publicId);
    if (signed.overwrite !== undefined) form.append("overwrite", String(signed.overwrite));
    if (options.tags && options.tags.length > 0) form.append("tags", options.tags.join(","));
  } else if (signed.publicId) {
    form.append("public_id", signed.publicId);
  }

  const uploadRes = await fetch(signed.uploadUrl, {
    method: "POST",
    body: form,
  });

  if (uploadRes.status === 420 || uploadRes.status === 429) {
    throw new Error(
      "تم الوصول للحد الشهري للخطة المجانية في Cloudinary. يرجى ترقية الحساب أو حذف ملفات غير مستخدمة."
    );
  }

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => "");
    if (errText.toLowerCase().includes("quota") || errText.toLowerCase().includes("limit")) {
      throw new Error(
        "تم الوصول للحد المسموح في Cloudinary. يرجى المراجعة قبل المتابعة."
      );
    }
    throw new Error(`فشل رفع الملف (${uploadRes.status}).`);
  }

  const data = await uploadRes.json();
  const rawUrl: string = data.secure_url || data.url;
  const optimizedUrl = rawUrl.includes("/image/upload/")
    ? rawUrl.replace("/image/upload/", "/image/upload/f_auto,q_auto/")
    : rawUrl;

  return {
    publicId: data.public_id || signed.publicId || options.filename,
    url: optimizedUrl,
    secureUrl: rawUrl,
    width: data.width,
    height: data.height,
    bytes: data.bytes || file.size,
    format: data.format,
  };
}
