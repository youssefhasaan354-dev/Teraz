"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Plus, Edit2, Trash2, Save, X, RotateCcw } from "lucide-react";
import { getMaterials, saveMaterial, deleteMaterial } from "@/lib/firebase/firestore-service";
import { MaterialItem } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminMaterialsPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletedUndo, setDeletedUndo] = useState<MaterialItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isModalOpen);

  const loadData = async () => {
    try {
      const res = await getMaterials();
      setMaterials(res);
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل الخامات.");
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateNew = () => {
    setEditing({
      id: "mat-" + Date.now(),
      name: { ar: "", en: "" },
      category: "woods",
      description: { ar: "", en: "" },
      image: "https://images.unsplash.com/photo-1546484396-fb3fc6f95f98?auto=format&fit=crop&w=600&q=80",
      features: [{ ar: "", en: "" }],
      order: materials.length + 1,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await saveMaterial(editing);
      setIsModalOpen(false);
      setEditing(null);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ الخامة.");
    } finally {
      setSaving(false);
    }
  };

  const handleSoftDelete = async (item: MaterialItem) => {
    setError(null);
    try {
      await deleteMaterial(item.id);
      setDeletedUndo(item);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "تعذر حذف الخامة.");
    }
  };

  const handleUndo = async () => {
    if (!deletedUndo) return;
    setError(null);
    try {
      await saveMaterial(deletedUndo);
      setDeletedUndo(null);
      await loadData();
    } catch (err: any) {
      setError(err?.message || "تعذر استعادة الخامة.");
    }
  };

  return (
    <div className="space-y-6 max-w-6xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">مكتبة الخامات والتشطيبات (Materials Library)</h2>
          <p className="text-xs text-cream/70">إدارة الأخشاب، الكوارتز، قطاعات الألومنيوم، وإكسسوارات بلوم</p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="px-4 py-2 rounded-xl bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خامة جديدة</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {deletedUndo && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between">
          <span>تم حذف &ldquo;{deletedUndo.name.ar}&rdquo;.</span>
          <button
            type="button"
            onClick={handleUndo}
            className="px-3 py-1 rounded-lg bg-amber-400 text-espresso font-bold flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>تراجع • Undo</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {materials.map((mat) => (
          <div
            key={mat.id}
            className="rounded-2xl bg-espresso border border-gold/25 overflow-hidden shadow-lg flex flex-col justify-between"
          >
            <div className="relative aspect-[16/10] bg-espresso-400">
              <Image src={mat.image} alt={mat.name.ar} fill className="object-cover" />
              <span className="absolute top-2.5 start-2.5 px-2.5 py-0.5 rounded-full bg-espresso/90 text-gold-light text-[10px] font-bold border border-gold/30">
                {mat.category}
              </span>
            </div>

            <div className="p-4 space-y-2">
              <h3 className="text-sm font-bold text-cream">{mat.name.ar}</h3>
              <p className="text-xs text-cream/70 line-clamp-2">{mat.description.ar}</p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gold/15">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(mat);
                    setIsModalOpen(true);
                  }}
                  className="p-2 rounded-lg bg-espresso-400 text-gold-light hover:bg-gold-light hover:text-espresso transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleSoftDelete(mat)}
                  className="p-2 rounded-lg bg-espresso-400 text-red-400 hover:bg-red-500/20 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && editing && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-espresso border border-gold/40 p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gold/20 pb-3">
              <h3 className="text-base font-bold text-cream">تعديل / إضافة خامة</h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditing(null);
                }}
                className="text-cream/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <BilingualInput
              label="اسم الخامة • Material Name"
              value={editing.name}
              onChange={(name) => setEditing({ ...editing, name })}
              required
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-cream/90 block mb-1">التصنيف</label>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value as any })}
                  className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
                >
                  <option value="woods">أخشاب ودرف (woods)</option>
                  <option value="surfaces">أسطح وكوارتز (surfaces)</option>
                  <option value="metals">ألوميتال وكلادينج (metals)</option>
                  <option value="hardware">مفصلات وإكسسوارات (hardware)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-cream/90 block mb-1">الترتيب</label>
                <input
                  type="number"
                  value={editing.order || 1}
                  onChange={(e) => setEditing({ ...editing, order: parseInt(e.target.value) || 1 })}
                  className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
                />
              </div>
            </div>

            <BilingualInput
              label="الوصف التفصيلي • Description"
              multiline
              value={editing.description}
              onChange={(description) => setEditing({ ...editing, description })}
              required
            />

            <ImagePicker
              label="صورة الخامة"
              value={editing.image}
              folder="teraz/materials"
              onChange={(image) => setEditing({ ...editing, image })}
            />

            <div className="space-y-2.5 pt-2 border-t border-gold/15">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-cream/90">مميزات الخامة (Features)</label>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      features: [...(editing.features || []), { ar: "", en: "" }],
                    })
                  }
                  className="px-3 py-1 rounded-lg bg-gold/20 text-gold-light text-[11px] font-bold hover:bg-gold hover:text-espresso"
                >
                  + إضافة ميزة
                </button>
              </div>
              <div className="space-y-2">
                {(editing.features || []).map((feat, fIdx) => (
                  <div key={fIdx} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                    <input
                      type="text"
                      dir="rtl"
                      placeholder="الميزة بالعربية..."
                      value={feat.ar}
                      onChange={(e) => {
                        const next = [...editing.features];
                        next[fIdx] = { ...next[fIdx], ar: e.target.value };
                        setEditing({ ...editing, features: next });
                      }}
                      className="sm:col-span-5 px-3 py-1.5 rounded-lg bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      placeholder="Feature (EN)..."
                      value={feat.en}
                      onChange={(e) => {
                        const next = [...editing.features];
                        next[fIdx] = { ...next[fIdx], en: e.target.value };
                        setEditing({ ...editing, features: next });
                      }}
                      className="sm:col-span-5 px-3 py-1.5 rounded-lg bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          features: editing.features.filter((_, i) => i !== fIdx),
                        })
                      }
                      className="sm:col-span-1 p-1.5 text-red-400 hover:text-red-300 justify-self-end"
                      title="حذف الميزة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-gold/20">
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditing(null);
                }}
                className="px-4 py-2 rounded-xl border border-gold/30 text-xs text-cream/80"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2 rounded-xl bg-gold-light text-espresso text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
