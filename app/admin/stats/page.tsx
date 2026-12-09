"use client";

import React, { useState, useEffect } from "react";
import { Plus, Edit2, Trash2, X, RotateCcw, Loader2, BarChart2 } from "lucide-react";
import { getStats, saveStat, deleteStat } from "@/lib/firebase/firestore-service";
import { StatItem } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminStatsPage() {
  const [stats, setStats] = useState<StatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingStat, setEditingStat] = useState<StatItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<StatItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isModalOpen);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await getStats();
      setStats([...data].sort((a, b) => a.order - b.order));
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل الإحصائيات.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const handleCreateNew = () => {
    setEditingStat({
      id: "stat-" + Date.now(),
      value: 100,
      suffix: "+",
      label: { ar: "", en: "" },
      description: { ar: "", en: "" },
      order: stats.length + 1,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStat) return;
    setSaving(true);
    setError(null);
    try {
      await saveStat(editingStat);
      setIsModalOpen(false);
      setEditingStat(null);
      await loadStats();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ الإحصائية.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: StatItem) => {
    if (!confirm("هل تريد حذف هذا الرقم الإحصائي؟ يمكنك التراجع خلال ثوانٍ.")) return;
    setError(null);
    try {
      await deleteStat(item.id);
      setStats((prev) => prev.filter((s) => s.id !== item.id));
      setUndoItem(item);
      setTimeout(() => setUndoItem((c) => (c?.id === item.id ? null : c)), 10000);
    } catch (err: any) {
      setError(err?.message || "تعذر حذف الإحصائية.");
    }
  };

  const handleUndo = async () => {
    if (!undoItem) return;
    setError(null);
    try {
      await saveStat(undoItem);
      setUndoItem(null);
      await loadStats();
    } catch (err: any) {
      setError(err?.message || "تعذر استعادة الإحصائية.");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            إدارة الأرقام والإحصائيات (Stats Management)
          </h2>
          <p className="text-xs text-taupe">
            تحكم في أرقام الإنجازات الموثقة التي تظهر في الصفحة الرئيسية (القسم يختفي تلقائياً عند فراغه)
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="px-4 py-2 rounded-xl bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة إحصائية جديدة</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {undoItem && (
        <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
          <span>تم حذف &quot;{undoItem.label.ar}&quot;.</span>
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
        <div className="py-12 text-center text-xs text-taupe">جاري تحميل الإحصائيات...</div>
      ) : stats.length === 0 ? (
        <div className="py-14 text-center rounded-3xl bg-espresso border border-gold/20 space-y-2">
          <BarChart2 className="w-8 h-8 text-gold/60 mx-auto" />
          <p className="text-xs text-taupe">
            لا توجد إحصائيات مضافة بعد — قسم الأرقام مخفي في الموقع العام حتى تضيف بيانات حقيقية.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {stats.map((st) => (
            <div
              key={st.id}
              className="p-5 rounded-2xl bg-espresso border border-gold/25 shadow-lg space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-taupe font-mono">ترتيب #{st.order}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setEditingStat({ ...st });
                        setIsModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg bg-espresso-400 text-gold hover:bg-gold hover:text-espresso transition-colors"
                      title="تعديل"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(st)}
                      className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="text-3xl font-bold font-serif text-gold-light">
                  {st.value}
                  <span>{st.suffix}</span>
                </div>
                <h3 className="text-sm font-bold text-cream">{st.label.ar}</h3>
                {st.description?.ar && (
                  <p className="text-xs text-taupe leading-relaxed">{st.description.ar}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && editingStat && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-xl bg-espresso border border-gold/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-gold/20">
              <h3 className="text-sm font-bold text-cream">بيانات الإحصائية</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-taupe hover:text-cream">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-cream/90 block mb-1">الرقم (Value)</label>
                  <input
                    type="number"
                    required
                    value={editingStat.value}
                    onChange={(e) =>
                      setEditingStat({ ...editingStat, value: parseInt(e.target.value, 10) || 0 })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-cream/90 block mb-1">اللاحقة (Suffix)</label>
                  <input
                    type="text"
                    value={editingStat.suffix}
                    onChange={(e) => setEditingStat({ ...editingStat, suffix: e.target.value })}
                    placeholder="+"
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-cream/90 block mb-1">الترتيب</label>
                  <input
                    type="number"
                    value={editingStat.order}
                    onChange={(e) =>
                      setEditingStat({ ...editingStat, order: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  />
                </div>
              </div>

              <BilingualInput
                label="عنوان الإحصائية (Label)"
                value={editingStat.label}
                onChange={(label) => setEditingStat({ ...editingStat, label })}
                required
              />

              <BilingualInput
                label="وصف مختصر (اختياري)"
                value={editingStat.description || { ar: "", en: "" }}
                onChange={(description) => setEditingStat({ ...editingStat, description })}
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
