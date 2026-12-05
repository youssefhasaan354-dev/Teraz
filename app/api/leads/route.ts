import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminDb, isAdminConfigured } from "@/lib/firebase/admin";
import { createLead } from "@/lib/firebase/firestore-service";
import { getServerSiteSettings } from "@/lib/firebase/server-data";
import { sendLeadNotifications } from "@/lib/email/resend";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyPublicRequestIntegrity } from "@/lib/security/app-check";
import type { Lead } from "@/lib/types";

const LeadInputSchema = z.object({
  type: z.enum(["quote", "contact", "whatsapp_click", "configurator"]).default("quote"),
  fullName: z
    .string()
    .trim()
    .min(2, "يرجى إدخال الاسم بالكامل (حرفان على الأقل) • Full name must be at least 2 characters.")
    .max(120, "الاسم طويل جداً • Name is too long."),
  phone: z
    .string()
    .trim()
    .min(8, "يرجى إدخال رقم هاتف صحيح • Please enter a valid phone number.")
    .max(30, "رقم الهاتف طويل جداً • Phone number is too long.")
    .refine(
      (val) => /^[+\d\s()-]{8,30}$/.test(val),
      "صيغة رقم الهاتف غير صحيحة • Invalid phone format."
    ),
  email: z
    .string()
    .trim()
    .email("البريد الإلكتروني غير صحيح • Invalid email address.")
    .max(160)
    .optional()
    .or(z.literal("")),
  serviceType: z.string().trim().min(1).max(80).default("general"),
  spaceDetails: z.string().trim().max(400).optional(),
  selectedMaterial: z.string().trim().max(200).optional(),
  budgetRange: z.string().trim().max(100).optional(),
  preferredContactTime: z.string().trim().max(80).optional(),
  message: z.string().trim().max(3000).optional(),
  attachments: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .refine(
          (url) =>
            url.startsWith("https://") ||
            url.startsWith("/api/upload/fake") ||
            url.startsWith("/sequences/kitchen-hero/poster.webp?mock="),
          "رابط المرفق غير صالح • Invalid attachment URL."
        )
    )
    .max(5)
    .optional(),
  website_trap: z.string().optional(),
  recaptchaToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`leads:${ip}`, 8, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error:
            "تم إرسال عدة طلبات في وقت قصير. يرجى الانتظار دقائق والمحاولة مجدداً. • Too many requests. Please wait a few minutes and try again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { success: false, error: "بيانات غير صالحة • Invalid JSON payload." },
        { status: 400 }
      );
    }

    // Silent honeypot reject so spam bots do not retry immediately
    if (
      typeof rawBody.website_trap === "string" &&
      rawBody.website_trap.trim().length > 0
    ) {
      return NextResponse.json({
        success: true,
        leadId: "accepted",
        message: "Lead recorded",
      });
    }

    const integrityOk = await verifyPublicRequestIntegrity(
      req.headers,
      typeof rawBody.recaptchaToken === "string" ? rawBody.recaptchaToken : undefined
    );
    if (!integrityOk) {
      return NextResponse.json(
        {
          success: false,
          error:
            "تعذر التحقق الأمني للطلب. يرجى تحديث الصفحة والمحاولة مجدداً. • Security check failed. Please refresh and try again.",
        },
        { status: 403 }
      );
    }

    const parsed = LeadInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          error:
            firstIssue?.message ||
            "يرجى مراجعة الحقول المطلوبة • Please check the required fields.",
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const nowIso = new Date().toISOString();
    const leadId = `lead-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const leadRecord: Lead = {
      id: leadId,
      type: input.type,
      fullName: sanitizePlainText(input.fullName, 120),
      phone: sanitizePlainText(input.phone, 30),
      email: input.email ? sanitizePlainText(input.email, 160) : undefined,
      serviceType: sanitizePlainText(input.serviceType, 80),
      spaceDetails: input.spaceDetails
        ? sanitizePlainText(input.spaceDetails, 400)
        : undefined,
      selectedMaterial: input.selectedMaterial
        ? sanitizePlainText(input.selectedMaterial, 200)
        : undefined,
      budgetRange: input.budgetRange
        ? sanitizePlainText(input.budgetRange, 100)
        : undefined,
      preferredContactTime: input.preferredContactTime
        ? sanitizePlainText(input.preferredContactTime, 80)
        : undefined,
      message: input.message ? sanitizePlainText(input.message, 3000) : undefined,
      attachments:
        input.attachments && input.attachments.length > 0
          ? input.attachments
          : undefined,
      status: "new",
      emailStatus: "skipped",
      createdAt: nowIso,
    };

    const cleanFirestoreDoc = Object.fromEntries(
      Object.entries(leadRecord).filter(([, v]) => v !== undefined)
    );

    if (isAdminConfigured && adminDb) {
      await adminDb.collection("leads").doc(leadId).set(cleanFirestoreDoc);
    } else if (process.env.VERCEL === "1") {
      throw new Error("Database service unavailable in production");
    } else {
      await createLead({
        type: leadRecord.type,
        fullName: leadRecord.fullName,
        phone: leadRecord.phone,
        email: leadRecord.email,
        serviceType: leadRecord.serviceType,
        spaceDetails: leadRecord.spaceDetails,
        selectedMaterial: leadRecord.selectedMaterial,
        budgetRange: leadRecord.budgetRange,
        preferredContactTime: leadRecord.preferredContactTime,
        message: leadRecord.message,
        attachments: leadRecord.attachments,
      });
    }

    // Dispatch Email Notifications without failing the saved lead
    const settings = await getServerSiteSettings().catch(() => null);
    const emailResult = await sendLeadNotifications(leadRecord, settings);

    if (isAdminConfigured && adminDb) {
      await adminDb
        .collection("leads")
        .doc(leadId)
        .set(
          {
            emailStatus: emailResult.status,
            ...(emailResult.error ? { emailError: emailResult.error } : {}),
          },
          { merge: true }
        )
        .catch((err) => {
          console.warn("Could not persist email status on lead:", err);
        });
    }

    return NextResponse.json(
      {
        success: true,
        leadId,
        emailStatus: emailResult.status,
        message:
          "تم استلام طلبك بنجاح! سيتواصل معك فريقنا قريباً. • Lead received successfully.",
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("API /api/leads error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          "تعذر إرسال الطلب حالياً. يرجى المحاولة مرة أخرى أو التواصل عبر واتساب. • Failed to submit inquiry. Please try again.",
      },
      { status: 500 }
    );
  }
}
