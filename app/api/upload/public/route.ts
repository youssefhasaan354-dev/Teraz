import { NextRequest, NextResponse } from "next/server";
import { getStorageProvider } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyPublicRequestIntegrity } from "@/lib/security/app-check";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB strict public limit
const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

function verifyMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "application/pdf") {
    return buf.subarray(0, 4).toString("ascii") === "%PDF";
  }
  return false;
}

/**
 * POST /api/upload/public
 * Rate-limited server route for public visitor quote/contact attachments (images/PDF, max 5 MB).
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`pub_upload:${ip}`, 8, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: "تم تجاوز الحد المسموح لرفع المرفقات. يرجى المحاولة لاحقاً.",
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const formData = await req.formData();
    const recaptchaToken = String(formData.get("recaptchaToken") || "");
    const integrityOk = await verifyPublicRequestIntegrity(req.headers, recaptchaToken);
    if (!integrityOk) {
      return NextResponse.json(
        { error: "تعذر التحقق من الأمان. يرجى تحديث الصفحة والمحاولة مجدداً." },
        { status: 403 }
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "لم يتم إرفاق ملف صالح." }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "حجم الملف يتجاوز الحد المسموح (5 ميجابايت كحد أقصى)." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: "نوع الملف غير مدعوم. يُسمح فقط بصور JPG / PNG / WebP أو ملفات PDF." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!verifyMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "محتوى الملف لا يطابق الصيغة المسموح بها." },
        { status: 400 }
      );
    }

    const provider = getStorageProvider();
    const result = await provider.uploadBuffer(buffer, {
      folder: "teraz/lead-attachments",
      filename: file.name,
      mimeType: file.type,
      resourceType: file.type === "application/pdf" ? "raw" : "image",
      tags: ["lead-attachment"],
    });

    return NextResponse.json({
      ok: true,
      url: result.url,
      publicId: result.publicId,
      sizeBytes: result.bytes,
      mimeType: file.type,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "تعذر رفع الملف حالياً." },
      { status: 500 }
    );
  }
}
