"use client";

import React, { useState, useEffect } from "react";
import { Plus, X, RotateCcw, Loader2 } from "lucide-react";
import {
  getTestimonials,
  saveTestimonial,
  deleteTestimonial,
} from "@/lib/firebase/firestore-service";
import { Testimonial } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminTestimonialsPage() {
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingItem, setEditingItem] = useState<Testimonial | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<Testimonial | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isModalOpen);

  const loadItems = async () => {
    setLoading(true);
    try {
      const data = await getTestimonials();
      setTestimonials(data);
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل آراء العملاء.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const handleCreateNew = () => {
    setEditingItem({
      id: "test-" + Date.now(),
      name: { ar: "", en: "" },
      roleLocation: { ar: "مالك شقة — القاهرة", en: "Homeowner — Cairo" },
      content: { ar: "", en: "" },
      rating: 5,
      verified: true,
      isDemo: false,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSaving(true);
    setError(null);
    try {
      await saveTestimonial(editingItem);
      setIsModalOpen(false);
      setEditingItem(null);
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ التقييم.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: Testimonial) => {
    if (!confirm("هل تريد حذف هذا التقييم؟ يمكنك التراجع خلال ثوانٍ.")) return;
    setError(null);
    try {
      await deleteTestimonial(item.id);
      setTestimonials((prev) => prev.filter((t) => t.id !== item.id));
      setUndoItem(item);
      setTimeout(() => setUndoItem((c) => (c?.id === item.id ? null : c)), 10000);
    } catch (err: any) {
      setError(err?.message || "تعذر حذف التقييم.");
    }
  };

  const handleUndo = async () => {
    if (!undoItem) return;
    setError(null);
    try {
      await saveTestimonial(undoItem);
      setUndoItem(null);
      await loadItems();
    } catch (err: any) {
      setError(err?.message || "تعذر استعادة التقييم.");
    }
  };

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            إدارة آراء وتقييمات العملاء (Testimonials CMS)
          </h2>
          <p className="text-xs text-taupe">
            أضف أو عدّل تجارب وآراء العملاء المنشورة في الصفحة الرئيسية
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="px-4 py-2 rounded-xl bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة رأي عميل جديد</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {undoItem && (
        <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
          <span>تم حذف تقييم &quot;{undoItem.name.ar}&quot;.</span>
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
        <div className="py-12 text-center text-xs text-taupe">جاري تحميل التقييمات...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {testimonials.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-3xl bg-espresso border border-gold/25 shadow-xl flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex text-gold text-sm">{"★".repeat(item.rating)}</div>
                  {item.verified && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30">
                      موثق
                    </span>
                  )}
                </div>
                <p className="text-xs text-cream/90 leading-relaxed italic">
                  &ldquo;{item.content.ar}&rdquo;
                </p>
                <div className="pt-2 border-t border-gold/15">
                  <h4 className="text-xs font-bold text-cream">{item.name.ar}</h4>
                  <span className="text-[11px] text-taupe block">{item.roleLocation.ar}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-gold/15 flex items-center justify-between text-xs">
                <button
                  onClick={() => {
                    setEditingItem({ ...item });
                    setIsModalOpen(true);
                  }}
                  className="text-gold hover:underline font-semibold"
                >
                  تعديل
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  className="text-red-400 hover:text-red-300"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-espresso border border-gold/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-gold/20">
              <h3 className="text-sm font-bold text-cream">بيانات الرأي والتقييم</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-taupe hover:text-cream">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <BilingualInput
                label="اسم العميل"
                value={editingItem.name}
                onChange={(name) => setEditingItem({ ...editingItem, name })}
                required
              />

              <BilingualInput
                label="الموقع أو الصفة"
                value={editingItem.roleLocation}
                onChange={(roleLocation) => setEditingItem({ ...editingItem, roleLocation })}
                required
              />

              <BilingualInput
                label="نص الرأي والشهادة"
                value={editingItem.content}
                onChange={(content) => setEditingItem({ ...editingItem, content })}
                multiline
                rows={3}
                required
              />

              <ImagePicker
                label="صورة العميل أو المشروع (اختياري)"
                value={editingItem.avatar || ""}
                folder="teraz/testimonials"
                onChange={(avatar) => setEditingItem({ ...editingItem, avatar })}
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-cream/90 block">التقييم (النجوم)</label>
                  <select
                    value={editingItem.rating}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, rating: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  >
                    <option value={5}>5 نجوم (ممتاز)</option>
                    <option value={4}>4 نجوم (جيد جدًا)</option>
                    <option value={3}>3 نجوم (جيد)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-cream cursor-pointer pt-5">
                  <input
                    type="checkbox"
                    checked={editingItem.verified}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, verified: e.target.checked })
                    }
                    className="accent-gold w-4 h-4"
                  />
                  <span>عميل موثق</span>
                </label>
              </div>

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
