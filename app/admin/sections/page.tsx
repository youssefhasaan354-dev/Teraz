"use client";

import React, { useState, useEffect } from "react";
import { Eye, EyeOff, MoveUp, MoveDown, Save, CheckCircle2, Loader2 } from "lucide-react";
import { getPageSections, savePageSections } from "@/lib/firebase/firestore-service";
import { PageSection } from "@/lib/types";
import { initialPageSections } from "@/lib/initial-data";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

const SECTION_LABELS: Record<PageSection["type"], string> = {
  hero: "الهيرو الرئيسي (Hero Section)",
  storytelling: "استعراض الأقسام المثبت (Pinned Storytelling)",
  projects: "سابقة الأعمال (Projects Grid)",
  before_after: "شريط قبل وبعد (Before & After Slider)",
  configurator: "محاكي المطابخ التفاعلي (Kitchen Configurator)",
  features: "لماذا طراز (Why Teraz Features)",
  process: "مراحل التنفيذ (Our Process)",
  stats: "أرقام طراز (Key Statistics)",
  testimonials: "آراء العملاء (Testimonials)",
  faq: "الأسئلة الشائعة (FAQ Accordion)",
  cta: "بنر الدعوة للعمل الختامي (Final CTA Banner)",
};

export default function AdminSectionsPage() {
  const [sections, setSections] = useState<PageSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    getPageSections()
      .then((res) => setSections([...res].sort((a, b) => a.order - b.order)))
      .catch((err: any) => setError(err?.message || "تعذر تحميل أقسام الموقع."))
      .finally(() => setLoading(false));
  }, []);

  const toggleVisibility = (id: string) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s))
    );
    setIsDirty(true);
  };

  const moveSection = (idx: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    const updated = [...sections];
    const temp = updated[idx];
    updated[idx] = updated[targetIdx];
    updated[targetIdx] = temp;
    setSections(updated.map((s, i) => ({ ...s, order: i + 1 })));
    setIsDirty(true);
  };

  const updateSectionData = (id: string, patch: Partial<PageSection["data"]>) => {
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, data: { ...s.data, ...patch } } : s))
    );
    setIsDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setSavedSuccess(false);
    setError(null);
    try {
      const saved = await savePageSections(sections);
      setSections(saved);
      setIsDirty(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ تعديلات الأقسام.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            منشئ الأقسام والصفحات (Page &amp; Section Builder)
          </h2>
          <p className="text-xs text-taupe">
            تحكم في ترتيب أقسام الصفحة الرئيسية، إخفائها أو إظهارها، وتعديل النصوص والصور مباشرة عبر Firestore
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving || loading}
          className="px-6 py-2.5 rounded-full bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-2 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? "جاري الحفظ..." : "حفظ ونشر التغييرات"}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" />
          <span>تم حفظ ترتيب الأقسام ونشرها بنجاح! Live changes applied.</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-taupe">جاري تحميل أقسام الموقع...</div>
      ) : sections.length === 0 ? (
        <div className="p-8 rounded-3xl bg-espresso border border-gold/25 text-center space-y-4">
          <p className="text-sm text-cream font-semibold">
            لا توجد أقسام محفوظة في قاعدة البيانات بعد.
          </p>
          <p className="text-xs text-taupe">
            يمكنك تهيئة الأقسام الافتراضية الآن للتحكم في ترتيبها وإظهارها ونصوصها مباشرة.
          </p>
          <button
            type="button"
            onClick={async () => {
              setSaving(true);
              setError(null);
              try {
                const saved = await savePageSections(initialPageSections);
                setSections(saved);
              } catch (err: any) {
                setError(err?.message || "تعذر تهيئة الأقسام الافتراضية.");
              } finally {
                setSaving(false);
              }
            }}
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all disabled:opacity-50"
          >
            {saving ? "جاري التهيئة..." : "تهيئة الأقسام الافتراضية في Firestore"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {sections.map((sec, idx) => {
            const isEditing = editingId === sec.id;
            return (
              <div
                key={sec.id}
                className={`p-5 rounded-3xl bg-espresso border transition-all ${
                  sec.visible ? "border-gold/30 shadow-lg" : "border-zinc-800 opacity-60"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs text-gold font-bold">#{idx + 1}</span>
                    <div>
                      <h3 className="text-sm font-bold text-cream">
                        {SECTION_LABELS[sec.type] || sec.id}
                      </h3>
                      <span className="text-[11px] text-taupe font-mono">{sec.type}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => moveSection(idx, "up")}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg bg-espresso-400 text-cream/70 hover:text-cream disabled:opacity-30"
                      title="تحريك لأعلى"
                    >
                      <MoveUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveSection(idx, "down")}
                      disabled={idx === sections.length - 1}
                      className="p-1.5 rounded-lg bg-espresso-400 text-cream/70 hover:text-cream disabled:opacity-30"
                      title="تحريك لأسفل"
                    >
                      <MoveDown className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => toggleVisibility(sec.id)}
                      className={`p-1.5 rounded-lg transition-colors ${
                        sec.visible
                          ? "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                          : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                      }`}
                      title={sec.visible ? "إخفاء القسم" : "إظهار القسم"}
                    >
                      {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => setEditingId(isEditing ? null : sec.id)}
                      className="px-3 py-1.5 rounded-xl bg-gold text-espresso text-xs font-bold hover:bg-gold-light"
                    >
                      {isEditing ? "إغلاق التعديل" : "تعديل المحتوى والصورة"}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-5 pt-4 border-t border-gold/20 space-y-4">
                    <BilingualInput
                      label="عنوان القسم الرئيسي (Heading)"
                      value={sec.data.heading || { ar: "", en: "" }}
                      onChange={(heading) => updateSectionData(sec.id, { heading })}
                    />

                    <BilingualInput
                      label="العنوان الفرعي (Subheading)"
                      value={sec.data.subheading || { ar: "", en: "" }}
                      onChange={(subheading) => updateSectionData(sec.id, { subheading })}
                    />

                    <BilingualInput
                      label="نص الشرح والفقرة (Paragraph / Body)"
                      value={sec.data.body || { ar: "", en: "" }}
                      onChange={(body) => updateSectionData(sec.id, { body })}
                      multiline
                      rows={2}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <BilingualInput
                        label="نص الزر (CTA Label)"
                        value={sec.data.ctaText || { ar: "", en: "" }}
                        onChange={(ctaText) => updateSectionData(sec.id, { ctaText })}
                      />
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-cream/90 block">
                          رابط الزر (CTA Link)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={sec.data.ctaLink || ""}
                          onChange={(e) => updateSectionData(sec.id, { ctaLink: e.target.value })}
                          placeholder="/quote"
                          className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
                        />
                      </div>
                    </div>

                    <ImagePicker
                      label="صورة خلفية/معاينة القسم (Section Media)"
                      value={sec.data.mediaUrl || ""}
                      folder="teraz/sections"
                      onChange={(mediaUrl) => updateSectionData(sec.id, { mediaUrl })}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
