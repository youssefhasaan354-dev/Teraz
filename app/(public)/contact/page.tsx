"use client";

import React, { useState } from "react";
import { Phone, Mail, Clock, MessageCircle, Send, CheckCircle2, AlertCircle, Sparkles, Paperclip, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getAppCheckHeaders } from "@/lib/firebase/config";
import { useSiteSettings } from "@/components/public/SiteSettingsProvider";
import { Reveal, RevealStagger } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { TiltCard } from "@/components/motion/TiltCard";
import { Magnetic } from "@/components/motion/Magnetic";
import { LineDraw } from "@/components/motion/LineDraw";

export default function ContactPage() {
  const { language, localize } = useLanguage();
  const { settings } = useSiteSettings();
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    serviceType: "wooden_kitchens",
    preferredTime: "morning",
    message: "",
    website_trap: "",
  });
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [hasErrorShake, setHasErrorShake] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError(
        language === "ar"
          ? "الحد الأقصى لحجم الملف هو 5 ميجابايت."
          : "Maximum attachment file size is 5 MB."
      );
      return;
    }
    setUploadingFile(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const appCheckHeaders = await getAppCheckHeaders();
      const res = await fetch("/api/upload/public", {
        method: "POST",
        headers: appCheckHeaders,
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.url) {
        throw new Error(
          json.error ||
            (language === "ar" ? "فشل رفع المرفق." : "Failed to upload attachment.")
        );
      }
      setAttachments((prev) => [...prev.slice(0, 4), json.url]);
    } catch (err: any) {
      setError(err?.message || (language === "ar" ? "تعذر رفع الملف." : "Upload failed."));
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fullName.trim() || !formData.phone.trim()) {
      setError(language === "ar" ? "يرجى كتابة الاسم ورقم الهاتف على الأقل." : "Please enter your name and phone number.");
      setHasErrorShake(true);
      setTimeout(() => setHasErrorShake(false), 600);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const appCheckHeaders = await getAppCheckHeaders();
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...appCheckHeaders,
        },
        body: JSON.stringify({
          type: "contact",
          fullName: formData.fullName,
          phone: formData.phone,
          email: formData.email,
          serviceType: formData.serviceType,
          preferredContactTime: formData.preferredTime,
          message: formData.message,
          attachments,
          website_trap: formData.website_trap,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        throw new Error(json.error || "");
      }

      setSuccess(true);
      setAttachments([]);
      setFormData({
        fullName: "",
        phone: "",
        email: "",
        serviceType: "wooden_kitchens",
        preferredTime: "morning",
        message: "",
        website_trap: "",
      });
    } catch (err: any) {
      setError(
        err?.message ||
          (language === "ar"
            ? "حدث خطأ أثناء الإرسال، يرجى المحاولة مرة أخرى."
            : "Error submitting. Please try again.")
      );
      setHasErrorShake(true);
      setTimeout(() => setHasErrorShake(false), 600);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Header */}
      <div className="text-center space-y-5 max-w-3xl mx-auto">
        <Reveal variant="down" priority={true}>
          <span
            className={`text-xs font-bold text-gold block ${
              language === "en" ? "uppercase tracking-widest" : ""
            }`}
          >
            {language === "ar" ? "تواصل دائم ومباشر" : "Direct Communication"}
          </span>
        </Reveal>
        <h1 className={`page-display-h1 font-extrabold text-espresso ${language === "ar" ? "leading-[1.38]" : "leading-[1.15]"}`}>
          <SplitText
            priority={true}
            text={language === "ar" ? "نحن في خدمتك دائمًا 24/7" : "Always At Your Service 24/7"}
          />
        </h1>
        <Reveal variant="up" delay={0.15}>
          <p className="text-sm sm:text-base text-taupe leading-relaxed">
            {language === "ar"
              ? "نخدمك أونلاين في كافة محافظات مصر — تواصل معنا عبر واتساب، الهاتف، أو املأ النموذج وسيتواصل معك مهندس متخصص فورًا."
              : "We serve you online nationwide across Egypt — reach us via WhatsApp, phone, or submit your inquiry below."}
          </p>
        </Reveal>
      </div>

      <div className="max-w-4xl mx-auto">
        <LineDraw variant="arc" className="w-full h-8 opacity-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Contact Information & Online Notice (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <Reveal variant="left">
            <TiltCard maxTilt={3}>
              <div className="p-8 rounded-3xl bg-espresso text-cream border border-gold/40 shadow-2xl space-y-6">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-gold-light uppercase tracking-widest block">
                    {language === "ar" ? "نموذج العمل الحديث" : "Operating Model"}
                  </span>
                  <h2 className="text-xl font-bold text-cream">
                    {language === "ar" ? "خدمة أونلاين وتوريد مباشر لكافة المحافظات" : "Online Service & Nationwide Assembly"}
                  </h2>
                  <p className="text-xs text-cream/85 leading-relaxed pt-1">
                    {language === "ar"
                      ? "نعمل بدون معرض ثابت لنوفر لك أعلى خامة بأفضل تكلفة تنفيذية. ينتقل مهندسنا المتخصص إليك لرفع المقاسات بالليزر واطلاعك على عينات الأخشاب والرخام في موقعك."
                      : "We operate direct-to-client without showroom markups. Our engineer visits your site for laser spatial measurements and presents real finish samples directly to you."}
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-gold/20">
                  <Magnetic strength={0.2}>
                    <a
                      href={`https://wa.me/${settings.contact.whatsapp}?text=`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-cream/10 hover:bg-gold/20 transition-colors border border-gold/20 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <MessageCircle className="w-5 h-5 fill-current" />
                      </div>
                      <div>
                        <span className="text-xs text-gold-light block font-semibold">
                          {language === "ar" ? "واتساب مباشر 24/7" : "WhatsApp (Instant Response)"}
                        </span>
                        <span className="text-sm font-bold text-cream" dir="ltr">+{settings.contact.whatsapp}</span>
                      </div>
                    </a>
                  </Magnetic>

                  <Magnetic strength={0.2}>
                    <a
                      href={`tel:${settings.contact.phoneInternational || settings.contact.phone}`}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-cream/10 hover:bg-gold/20 transition-colors border border-gold/20 group"
                    >
                      <div className="w-10 h-10 rounded-full bg-gold/20 text-gold flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <Phone className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="text-xs text-gold-light block font-semibold">
                          {language === "ar" ? "اتصال هاتفي مباشر" : "Direct Phone Line"}
                        </span>
                        <span className="text-sm font-bold text-cream" dir="ltr">{settings.contact.phone}</span>
                      </div>
                    </a>
                  </Magnetic>

                  <a
                    href={`mailto:${settings.contact.email}`}
                    className="flex items-center gap-3 p-3.5 rounded-2xl bg-cream/10 hover:bg-gold/20 transition-colors border border-gold/20"
                  >
                    <div className="w-10 h-10 rounded-full bg-gold/20 text-gold flex items-center justify-center shrink-0">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs text-gold-light block font-semibold">
                        {language === "ar" ? "البريد الإلكتروني" : "Email Address"}
                      </span>
                      <span className="text-xs font-bold text-cream break-all">{settings.contact.email}</span>
                    </div>
                  </a>

                  <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-cream/10 border border-gold/20">
                    <div className="w-10 h-10 rounded-full bg-gold/20 text-gold flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-xs text-gold-light block font-semibold">
                        {language === "ar" ? "أوقات العمل" : "Operating Hours"}
                      </span>
                      <span className="text-xs font-bold text-cream">
                        {localize(settings.contact.hoursNotice)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </TiltCard>
          </Reveal>
        </div>

        {/* Contact Form (7 cols) */}
        <div className="lg:col-span-7">
          <Reveal variant="right">
            <motion.div
              animate={hasErrorShake ? { x: [-8, 8, -6, 6, -3, 3, 0] } : {}}
              transition={{ duration: 0.4 }}
              className="p-8 sm:p-10 rounded-3xl bg-cream-dark/50 border border-gold/30 shadow-xl space-y-6"
            >
              <div className="space-y-1">
                <h2 className="text-2xl font-bold text-espresso">
                  {language === "ar" ? "أرسل لنا استفسارك وسنعاود الاتصال بك" : "Send an Inquiry & We'll Call You"}
                </h2>
                <p className="text-xs text-taupe">
                  {language === "ar"
                    ? "املأ بياناتك وسيقوم أحد مهندسينا بالتواصل معك لمناقشة أبعاد وتفاصيل طلبك."
                    : "Fill out your details and an engineer will connect with you to review specifications."}
                </p>
              </div>

              {success ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="p-6 rounded-2xl bg-green-50 border border-green-200 text-green-900 space-y-2 text-center"
                >
                  <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" />
                  <h3 className="text-base font-bold">
                    {language === "ar" ? "تم استلام رسالتك بنجاح! 🌿" : "Message Received Successfully! 🌿"}
                  </h3>
                  <p className="text-xs text-green-700">
                    {language === "ar"
                      ? "شكرًا لتواصلك مع طراز. سيتواصل معك أحد مهندسينا في أقرب وقت."
                      : "Thank you for reaching out to TERAZ. Our team will contact you shortly."}
                  </p>
                  <button
                    onClick={() => setSuccess(false)}
                    className="mt-3 text-xs font-bold text-green-800 underline"
                  >
                    {language === "ar" ? "إرسال استفسار آخر" : "Send another inquiry"}
                  </button>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">
                        {language === "ar" ? "الاسم بالكامل *" : "Full Name *"}
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        placeholder={language === "ar" ? "مثال: م. أحمد الشناوي" : "e.g. John Doe"}
                        className="w-full px-4 py-2.5 rounded-xl bg-cream border border-gold/30 text-xs focus:border-gold outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">
                        {language === "ar" ? "رقم الهاتف / الواتساب *" : "Phone / WhatsApp *"}
                      </label>
                      <input
                        type="tel"
                        required
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder={language === "ar" ? "0100xxxxxxx" : "+20100xxxxxxx"}
                        className="w-full px-4 py-2.5 rounded-xl bg-cream border border-gold/30 text-xs focus:border-gold outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">
                        {language === "ar" ? "البريد الإلكتروني (اختياري)" : "Email (Optional)"}
                      </label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="name@example.com"
                        className="w-full px-4 py-2.5 rounded-xl bg-cream border border-gold/30 text-xs focus:border-gold outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-espresso block">
                        {language === "ar" ? "نوع الخدمة المطلوبة" : "Discipline"}
                      </label>
                      <select
                        value={formData.serviceType}
                        onChange={(e) => setFormData({ ...formData, serviceType: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-xl bg-cream border border-gold/30 text-xs focus:border-gold outline-none transition-colors"
                      >
                        <option value="wooden_kitchens">
                          {language === "ar" ? "مطابخ خشبية فاخرة" : "Wooden Kitchens"}
                        </option>
                        <option value="aluminum_kitchens">
                          {language === "ar" ? "مطابخ ألوميتال مودرن" : "Aluminum Kitchens"}
                        </option>
                        <option value="cladding">
                          {language === "ar" ? "كلادينج وتجاليد جدران" : "Wall Cladding"}
                        </option>
                        <option value="furniture">
                          {language === "ar" ? "موبيليا وأثاث منزلي" : "Home Furniture"}
                        </option>
                        <option value="office">
                          {language === "ar" ? "أثاث مكتبي وكراسي" : "Office Furniture"}
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-espresso block">
                      {language === "ar" ? "تفاصيل طلبك أو مساحتك" : "Details / Dimensions"}
                    </label>
                    <textarea
                      rows={4}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder={
                        language === "ar"
                          ? "اكتب هنا نوع المطبخ أو الأثاث المطلوب، المقاسات التقريبية، وموقع العقار..."
                          : "Describe your project requirements, space dimensions, or preferred finishes..."
                      }
                      className="w-full px-4 py-2.5 rounded-xl bg-cream border border-gold/30 text-xs focus:border-gold outline-none transition-colors"
                    />
                  </div>

                  {/* Optional File Upload */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-espresso flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-gold" />
                      <span>
                        {language === "ar"
                          ? "إرفاق صورة أو ملف PDF (اختياري، حد أقصى 5MB)"
                          : "Attach image or PDF (Optional, max 5MB)"}
                      </span>
                    </label>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileUpload}
                      disabled={uploadingFile || attachments.length >= 5}
                      className="block w-full text-xs text-espresso file:me-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-gold/30 file:bg-cream file:text-xs file:font-bold file:text-espresso hover:file:bg-gold/20"
                    />
                    {uploadingFile && (
                      <p className="text-[11px] text-taupe">
                        {language === "ar" ? "جاري رفع الملف..." : "Uploading file..."}
                      </p>
                    )}
                    {attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {attachments.map((url, idx) => (
                          <span
                            key={`c-att-${idx}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cream border border-gold/30 text-[11px] text-espresso"
                          >
                            <span>{language === "ar" ? `مرفق ${idx + 1}` : `File ${idx + 1}`}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove attachment"
                              className="text-red-600 hover:text-red-800"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Anti-spam honeypot */}
                  <div className="hidden" aria-hidden="true">
                    <input
                      type="text"
                      name="website_trap"
                      tabIndex={-1}
                      autoComplete="off"
                      value={formData.website_trap}
                      onChange={(e) => setFormData({ ...formData, website_trap: e.target.value })}
                    />
                  </div>

                  <Magnetic strength={0.15}>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 rounded-xl bg-gold-light text-espresso font-bold text-xs flex items-center justify-center gap-2 hover:bg-cream transition-all shadow-lg disabled:opacity-50 active:scale-95"
                    >
                      <Send className="w-4 h-4" />
                      <span>
                        {loading
                          ? language === "ar"
                            ? "جاري إرسال الطلب..."
                            : "Sending Request..."
                          : language === "ar"
                          ? "إرسال طلب المعاينة والاستفسار"
                          : "Submit Inquiry"}
                      </span>
                    </button>
                  </Magnetic>
                </form>
              )}
            </motion.div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
