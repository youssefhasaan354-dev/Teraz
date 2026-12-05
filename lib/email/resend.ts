import { Resend } from "resend";
import type { Lead, SiteSettings } from "@/lib/types";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) return `2${digits}`;
  if (digits.startsWith("20")) return digits;
  return digits;
}

export interface LeadEmailResult {
  status: "sent" | "failed" | "skipped";
  error?: string;
  messageId?: string;
}

export async function sendLeadNotifications(
  lead: Lead,
  settings?: SiteSettings | null
): Promise<LeadEmailResult> {
  const emailCfg = settings?.emailSettings;

  const recipient =
    emailCfg?.adminRecipientEmail?.trim() ||
    process.env.ADMIN_NOTIFICATION_EMAIL?.trim() ||
    "terazfurneture@gmail.com";

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Teraz Atelier <onboarding@resend.dev>";

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://teraz-eg.vercel.app"
  ).replace(/\/$/, "");

  const waDigits = normalizeWhatsAppPhone(lead.phone || "");
  const waUrl = waDigits ? `https://wa.me/${waDigits}` : "";

  const subject = `[Teraz] طلب جديد (${lead.serviceType || lead.type}) — ${lead.fullName}`;

  const safeName = escapeHtml(lead.fullName);
  const safePhone = escapeHtml(lead.phone);
  const safeEmail = lead.email ? escapeHtml(lead.email) : "";
  const safeService = escapeHtml(lead.serviceType || "عام / General");
  const safeSpace = lead.spaceDetails ? escapeHtml(lead.spaceDetails) : "";
  const safeMaterial = lead.selectedMaterial ? escapeHtml(lead.selectedMaterial) : "";
  const safeBudget = lead.budgetRange ? escapeHtml(lead.budgetRange) : "";
  const safeContactTime = lead.preferredContactTime
    ? escapeHtml(lead.preferredContactTime)
    : "";
  const safeMessage = lead.message ? escapeHtml(lead.message).replace(/\n/g, "<br/>") : "";

  const attachmentsHtml =
    lead.attachments && lead.attachments.length > 0
      ? `<div style="margin-top:16px;padding:12px;background:#241C18;border:1px solid rgba(179,139,84,0.3);border-radius:8px;">
           <strong style="color:#D9B97E;display:block;margin-bottom:6px;">المرفقات (Attachments):</strong>
           <ul style="margin:0;padding-inline-start:18px;color:#F7F2EA;">
             ${lead.attachments
               .map(
                 (url, i) =>
                   `<li><a href="${escapeHtml(url)}" style="color:#D9B97E;">مرفق ${i + 1} (${escapeHtml(url)})</a></li>`
               )
               .join("")}
           </ul>
         </div>`
      : "";

  const adminHtml = `
  <!doctype html>
  <html dir="rtl" lang="ar">
    <body style="margin:0;padding:24px;background:#1C1512;font-family:Segoe UI,Tahoma,Arial,sans-serif;color:#F7F2EA;">
      <div style="max-width:620px;margin:0 auto;background:#241C18;border:1px solid rgba(179,139,84,0.35);border-radius:16px;overflow:hidden;">
        <div style="padding:24px;border-bottom:1px solid rgba(179,139,84,0.25);background:#1C1512;">
          <h1 style="margin:0;color:#D9B97E;font-size:20px;">طلب عميل جديد — طراز (Teraz)</h1>
          <p style="margin:6px 0 0;color:#B9A896;font-size:13px;">النوع: ${escapeHtml(lead.type)} • المرجع: ${escapeHtml(lead.id)}</p>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.7;">
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:6px 0;color:#B9A896;width:150px;">اسم العميل:</td><td style="padding:6px 0;font-weight:bold;color:#F7F2EA;">${safeName}</td></tr>
            <tr><td style="padding:6px 0;color:#B9A896;">رقم الهاتف:</td><td style="padding:6px 0;" dir="ltr">${safePhone}</td></tr>
            ${safeEmail ? `<tr><td style="padding:6px 0;color:#B9A896;">البريد الإلكتروني:</td><td style="padding:6px 0;">${safeEmail}</td></tr>` : ""}
            <tr><td style="padding:6px 0;color:#B9A896;">الخدمة المطلوبة:</td><td style="padding:6px 0;color:#D9B97E;">${safeService}</td></tr>
            ${safeSpace ? `<tr><td style="padding:6px 0;color:#B9A896;">المساحة / التفاصيل:</td><td style="padding:6px 0;">${safeSpace}</td></tr>` : ""}
            ${safeMaterial ? `<tr><td style="padding:6px 0;color:#B9A896;">الخامة المختارة:</td><td style="padding:6px 0;">${safeMaterial}</td></tr>` : ""}
            ${safeBudget ? `<tr><td style="padding:6px 0;color:#B9A896;">الميزانية المتوقعة:</td><td style="padding:6px 0;">${safeBudget}</td></tr>` : ""}
            ${safeContactTime ? `<tr><td style="padding:6px 0;color:#B9A896;">الوقت المفضل للتواصل:</td><td style="padding:6px 0;">${safeContactTime}</td></tr>` : ""}
          </table>
          ${
            safeMessage
              ? `<div style="margin-top:16px;padding:12px;background:#1C1512;border:1px solid rgba(179,139,84,0.2);border-radius:8px;">
                   <strong style="color:#D9B97E;display:block;margin-bottom:4px;">ملاحظات العميل:</strong>
                   <div>${safeMessage}</div>
                 </div>`
              : ""
          }
          ${attachmentsHtml}
          <div style="margin-top:24px;display:flex;gap:12px;flex-wrap:wrap;">
            ${
              waUrl
                ? `<a href="${waUrl}" style="display:inline-block;padding:10px 18px;background:#25D366;color:#111;font-weight:bold;text-decoration:none;border-radius:8px;">محادثة واتساب مباشرة</a>`
                : ""
            }
            <a href="${siteUrl}/admin/leads" style="display:inline-block;padding:10px 18px;background:#B38B54;color:#1C1512;font-weight:bold;text-decoration:none;border-radius:8px;">فتح الطلب في لوحة التحكم</a>
          </div>
        </div>
      </div>
    </body>
  </html>`;

  const adminText = [
    `طلب جديد - طراز (Teraz)`,
    `المرجع: ${lead.id}`,
    `الاسم: ${lead.fullName}`,
    `الهاتف: ${lead.phone}`,
    lead.email ? `البريد: ${lead.email}` : null,
    `الخدمة: ${lead.serviceType}`,
    lead.spaceDetails ? `التفاصيل: ${lead.spaceDetails}` : null,
    lead.selectedMaterial ? `الخامة: ${lead.selectedMaterial}` : null,
    lead.budgetRange ? `الميزانية: ${lead.budgetRange}` : null,
    lead.preferredContactTime ? `وقت التواصل: ${lead.preferredContactTime}` : null,
    lead.message ? `الرسالة: ${lead.message}` : null,
    waUrl ? `واتساب: ${waUrl}` : null,
    lead.attachments?.length ? `المرفقات:\n${lead.attachments.join("\n")}` : null,
    `لوحة التحكم: ${siteUrl}/admin/leads`,
  ]
    .filter(Boolean)
    .join("\n");

  // Deterministic mock path for offline / Playwright tests without leaking live sends
  if (process.env.RESEND_MOCK_MODE === "1") {
    return {
      status: "sent",
      messageId: `mock-email-${lead.id}`,
    };
  }

  if (!apiKey) {
    return {
      status: "skipped",
      error: "RESEND_API_KEY not configured",
    };
  }

  try {
    const resend = new Resend(apiKey);
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: [recipient],
      replyTo: lead.email || undefined,
      subject,
      html: adminHtml,
      text: adminText,
    });

    if (error) {
      return {
        status: "failed",
        error: error.message || "Resend API rejected request",
      };
    }

    // Optional customer auto-confirmation
    if (lead.email && emailCfg?.sendCustomerConfirmation !== false) {
      try {
        await resend.emails.send({
          from: fromEmail,
          to: [lead.email],
          subject: "تم استلام طلبك بنجاح — طراز (Teraz)",
          html: `
            <div dir="rtl" style="font-family:Segoe UI,Tahoma,Arial,sans-serif;background:#1C1512;color:#F7F2EA;padding:24px;border-radius:12px;">
              <h2 style="color:#D9B97E;margin-top:0;">أهلاً ${safeName}،</h2>
              <p>شكراً لتواصلك مع أتيليه طراز (Teraz). تم استلام طلبك بنجاح وسيقوم فريقنا الهندسي بالتواصل معك في أقرب وقت.</p>
              <hr style="border:none;border-top:1px solid rgba(179,139,84,0.25);margin:16px 0;" />
              <div dir="ltr" style="color:#EDE3D3;font-size:13px;">
                <strong>Thank you for contacting Teraz Atelier.</strong><br/>
                We received your inquiry (Ref: ${escapeHtml(lead.id)}) and our engineering team will reach out shortly.
              </div>
            </div>`,
        });
      } catch (customerErr) {
        console.warn("Customer confirmation email failed:", customerErr);
      }
    }

    return {
      status: "sent",
      messageId: data?.id,
    };
  } catch (err: any) {
    return {
      status: "failed",
      error: err?.message || "Unexpected email dispatch failure",
    };
  }
}
