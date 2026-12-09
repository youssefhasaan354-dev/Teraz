"use client";

import React, { useState, useEffect } from "react";
import { Plus, X, Check, RotateCcw, Loader2, Trash2 } from "lucide-react";
import { getServices, saveService, deleteService } from "@/lib/firebase/firestore-service";
import { ServiceItem } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminServicesPage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [undoItem, setUndoItem] = useState<ServiceItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isModalOpen);

  const loadServices = async () => {
    setLoading(true);
    try {
      const data = await getServices();
      setServices(data.sort((a, b) => a.order - b.order));
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل الخدمات.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServices();
  }, []);

  const handleCreateNew = () => {
    setEditingService({
      id: "srv-" + Date.now(),
      title: { ar: "", en: "" },
      description: { ar: "", en: "" },
      iconName: "ChefHat",
      order: services.length + 1,
      features: [
        { ar: "تنفيذ بأعلى معايير الإتقان", en: "Executed with master precision" },
        { ar: "شاسيهات معالجة ضد الرطوبة والمياه", en: "Moisture & humidity resistant" },
      ],
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService) return;
    setSaving(true);
    setError(null);
    try {
      await saveService(editingService);
      setIsModalOpen(false);
      setEditingService(null);
      await loadServices();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ الخدمة.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: ServiceItem) => {
    if (!confirm("هل تريد حذف هذه الخدمة؟ يمكنك التراجع خلال ثوانٍ.")) return;
    setError(null);
    try {
      await deleteService(item.id);
      setServices((prev) => prev.filter((s) => s.id !== item.id));
      setUndoItem(item);
      setTimeout(() => setUndoItem((c) => (c?.id === item.id ? null : c)), 10000);
    } catch (err: any) {
      setError(err?.message || "تعذر حذف الخدمة.");
    }
  };

  const handleUndo = async () => {
    if (!undoItem) return;
    setError(null);
    try {
      await saveService(undoItem);
      setUndoItem(null);
      await loadServices();
    } catch (err: any) {
      setError(err?.message || "تعذر استعادة الخدمة.");
    }
  };

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            إدارة الخدمات المعمارية (Services Management)
          </h2>
          <p className="text-xs text-taupe">
            تحكم في بطاقات الخدمات، الأيقونات، والمزايا التنافسية لكل تخصص
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="px-4 py-2 rounded-xl bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خدمة جديدة</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {undoItem && (
        <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
          <span>تم حذف خدمة &quot;{undoItem.title.ar}&quot;.</span>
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
        <div className="py-12 text-center text-xs text-taupe">جاري تحميل الخدمات...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gold uppercase tracking-wider">
                    خدمة #{srv.order}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-espresso-400 text-taupe font-mono">
                    Icon: {srv.iconName}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-cream">{srv.title.ar}</h3>
                <p className="text-xs text-taupe leading-relaxed">{srv.description.ar}</p>

                <div className="pt-2 space-y-1.5 border-t border-gold/15">
                  {srv.features.map((feat, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-cream/90">
                      <Check className="w-3.5 h-3.5 text-gold shrink-0" />
                      <span>{feat.ar}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-gold/15 flex items-center justify-between text-xs">
                <button
                  onClick={() => {
                    setEditingService({ ...srv, features: srv.features.map((f) => ({ ...f })) });
                    setIsModalOpen(true);
                  }}
                  className="text-gold hover:underline font-semibold"
                >
                  تعديل الخدمة
                </button>
                <button
                  onClick={() => handleDelete(srv)}
                  className="text-red-400 hover:text-red-300"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && editingService && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-xl bg-espresso border border-gold/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-gold/20">
              <h3 className="text-sm font-bold text-cream">بيانات الخدمة</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-taupe hover:text-cream">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <BilingualInput
                label="عنوان الخدمة"
                value={editingService.title}
                onChange={(title) => setEditingService({ ...editingService, title })}
                required
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-cream/90 block">رمز الأيقونة (Lucide)</label>
                  <select
                    value={editingService.iconName}
                    onChange={(e) => setEditingService({ ...editingService, iconName: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  >
                    <option value="ChefHat">ChefHat (مطابخ)</option>
                    <option value="Layers">Layers (كلادينج)</option>
                    <option value="Sofa">Sofa (موبيليا)</option>
                    <option value="Briefcase">Briefcase (مكاتب)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-cream/90 block">الترتيب</label>
                  <input
                    type="number"
                    value={editingService.order}
                    onChange={(e) => setEditingService({ ...editingService, order: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  />
                </div>
              </div>

              <BilingualInput
                label="شرح نطاق الخدمة"
                value={editingService.description}
                onChange={(description) => setEditingService({ ...editingService, description })}
                multiline
                rows={3}
                required
              />

              {/* Editable Features List */}
              <div className="space-y-2 pt-2 border-t border-gold/15">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gold-light">مزايا الخدمة (Features)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingService({
                        ...editingService,
                        features: [...editingService.features, { ar: "", en: "" }],
                      })
                    }
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-gold/20 text-gold-light hover:bg-gold hover:text-espresso font-bold"
                  >
                    + إضافة ميزة
                  </button>
                </div>
                <div className="space-y-2">
                  {editingService.features.map((feat, idx) => (
                    <div key={idx} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                      <input
                        type="text"
                        placeholder="الميزة بالعربية"
                        value={feat.ar}
                        onChange={(e) => {
                          const next = [...editingService.features];
                          next[idx] = { ...next[idx], ar: e.target.value };
                          setEditingService({ ...editingService, features: next });
                        }}
                        className="sm:col-span-5 px-3 py-1.5 rounded-lg bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Feature (EN)"
                        value={feat.en}
                        onChange={(e) => {
                          const next = [...editingService.features];
                          next[idx] = { ...next[idx], en: e.target.value };
                          setEditingService({ ...editingService, features: next });
                        }}
                        className="sm:col-span-5 px-3 py-1.5 rounded-lg bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = editingService.features.filter((_, i) => i !== idx);
                          setEditingService({ ...editingService, features: next });
                        }}
                        className="sm:col-span-1 p-1.5 text-red-400 hover:text-red-300 justify-self-end"
                        title="حذف الميزة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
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
                  <span>{saving ? "جاري الحفظ..." : "حفظ التعديلات"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
