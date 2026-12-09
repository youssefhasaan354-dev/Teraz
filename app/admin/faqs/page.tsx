"use client";

import React, { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, X, RotateCcw, Loader2 } from "lucide-react";
import { getFAQs, saveFAQ, deleteFAQ } from "@/lib/firebase/firestore-service";
import { FAQItem } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminFAQsPage() {
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FAQItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<FAQItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isModalOpen);

  const loadFaqs = async () => {
    setLoading(true);
    try {
      const data = await getFAQs();
      setFaqs(data.sort((a, b) => a.order - b.order));
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل الأسئلة الشائعة.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFaqs();
  }, []);

  const handleCreateNew = () => {
    setEditingFaq({
      id: "faq-" + Date.now(),
      category: "general",
      order: faqs.length + 1,
      question: { ar: "", en: "" },
      answer: { ar: "", en: "" },
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    setSaving(true);
    setError(null);
    try {
      await saveFAQ(editingFaq);
      setIsModalOpen(false);
      setEditingFaq(null);
      await loadFaqs();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ السؤال الشائع.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: FAQItem) => {
    if (!confirm("هل تريد حذف هذا السؤال الشائع؟ يمكنك التراجع خلال ثوانٍ.")) return;
    setError(null);
    try {
      await deleteFAQ(item.id);
      setFaqs((prev) => prev.filter((f) => f.id !== item.id));
      setUndoItem(item);
      setTimeout(() => setUndoItem((c) => (c?.id === item.id ? null : c)), 10000);
    } catch (err: any) {
      setError(err?.message || "تعذر حذف السؤال الشائع.");
    }
  };

  const handleUndo = async () => {
    if (!undoItem) return;
    setError(null);
    try {
      await saveFAQ(undoItem);
      setUndoItem(null);
      await loadFaqs();
    } catch (err: any) {
      setError(err?.message || "تعذر استعادة السؤال الشائع.");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            إدارة الأسئلة الشائعة (FAQs Management)
          </h2>
          <p className="text-xs text-taupe">
            تحكم في الأسئلة والإجابات التوضيحية المنشورة للعملاء وحفظها مباشرة في قاعدة البيانات
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="px-4 py-2 rounded-xl bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة سؤال جديد</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {undoItem && (
        <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
          <span>تم حذف السؤال &quot;{undoItem.question.ar}&quot;.</span>
          <button
            onClick={handleUndo}
            className="px-3 py-1 rounded-lg bg-gold text-espresso font-bold flex items-center gap-1 hover:bg-gold-light"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>تراجع</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-taupe">جاري تحميل الأسئلة...</div>
      ) : (
        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div
              key={faq.id}
              className="p-5 rounded-2xl bg-espresso border border-gold/25 shadow-lg space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] text-gold font-bold">
                    سؤال #{faq.order || idx + 1} • {faq.category}
                  </span>
                  <h3 className="text-sm font-bold text-cream">{faq.question.ar}</h3>
                  <h4 className="text-xs text-gold-light">{faq.question.en}</h4>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingFaq({ ...faq });
                      setIsModalOpen(true);
                    }}
                    className="p-1.5 rounded-lg bg-espresso-400 text-gold hover:bg-gold hover:text-espresso transition-colors"
                    title="تعديل"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(faq)}
                    className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-taupe leading-relaxed pt-2 border-t border-gold/15">
                {faq.answer.ar}
              </p>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && editingFaq && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-xl bg-espresso border border-gold/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-gold/20">
              <h3 className="text-sm font-bold text-cream">بيانات السؤال الشائع</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-taupe hover:text-cream">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-cream/90 block mb-1">التصنيف</label>
                  <select
                    value={editingFaq.category}
                    onChange={(e) => setEditingFaq({ ...editingFaq, category: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  >
                    <option value="general">عام • General</option>
                    <option value="kitchens">مطابخ • Kitchens</option>
                    <option value="warranty">الضمان • Warranty</option>
                    <option value="pricing">التسعير • Pricing</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-cream/90 block mb-1">الترتيب</label>
                  <input
                    type="number"
                    value={editingFaq.order}
                    onChange={(e) =>
                      setEditingFaq({ ...editingFaq, order: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  />
                </div>
              </div>

              <BilingualInput
                label="نص السؤال (Question)"
                value={editingFaq.question}
                onChange={(question) => setEditingFaq({ ...editingFaq, question })}
                required
              />

              <BilingualInput
                label="نص الإجابة المفصلة (Answer)"
                value={editingFaq.answer}
                onChange={(answer) => setEditingFaq({ ...editingFaq, answer })}
                multiline
                rows={4}
                required
              />

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-gold/20">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-1.5 rounded-xl border border-gold/30 text-xs text-taupe hover:text-cream"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-1.5 rounded-xl bg-gold text-espresso font-bold text-xs hover:bg-gold-light flex items-center gap-1.5 disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{saving ? "جاري الحفظ..." : "حفظ ونشر"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
