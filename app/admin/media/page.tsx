"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Upload,
  Copy,
  Check,
  Trash2,
  Search,
  RefreshCw,
  Edit3,
  AlertCircle,
  X,
  Save,
} from "lucide-react";
import { getMediaItems, saveMediaItem, deleteMediaItem } from "@/lib/firebase/firestore-service";
import { uploadAssetFromClient } from "@/lib/storage/client";
import { MediaItem } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";

export default function AdminMediaPage() {
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [tagInput, setTagInput] = useState("");
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceTarget, setReplaceTarget] = useState<MediaItem | null>(null);

  useEffect(() => {
    loadMedia();
  }, []);

  const loadMedia = async () => {
    const res = await getMediaItems();
    setMediaList(res);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadAssetFromClient(file, {
        folder: "teraz/media",
        filename: file.name,
        tags: ["media-library"],
      });

      const newItem: MediaItem = {
        id: "med-" + Date.now(),
        publicId: uploaded.publicId,
        url: uploaded.url,
        storagePath: uploaded.publicId,
        folder: "teraz/media",
        filename: file.name,
        mimeType: file.type || "image/webp",
        sizeBytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        altText: { ar: file.name, en: file.name },
        tags: ["upload"],
        isDemo: false,
        uploadedAt: new Date().toISOString(),
      };
      await saveMediaItem(newItem);
      await loadMedia();
    } catch (err: any) {
      setErrorMsg(err?.message || "فشل رفع الصورة.");
    } finally {
      setUploading(false);
    }
  };

  const handleReplaceInPlace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = replaceTarget;
    if (!file || !target) return;

    setUploading(true);
    setErrorMsg(null);
    try {
      const uploaded = await uploadAssetFromClient(file, {
        folder: target.folder || "teraz/media",
        filename: file.name,
        publicId: target.publicId || target.storagePath,
        overwrite: true,
        tags: target.tags,
      });

      await saveMediaItem({
        ...target,
        publicId: uploaded.publicId,
        url: uploaded.url,
        filename: file.name,
        mimeType: file.type || target.mimeType,
        sizeBytes: uploaded.bytes,
        width: uploaded.width || target.width,
        height: uploaded.height || target.height,
        isDemo: false,
      });
      await loadMedia();
    } catch (err: any) {
      setErrorMsg(err?.message || "فشل استبدال الصورة.");
    } finally {
      setReplaceTarget(null);
      setUploading(false);
    }
  };

  const handleCopy = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (item: MediaItem) => {
    setErrorMsg(null);
    const res = await fetch("/api/upload/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete",
        mediaId: item.id,
        publicId: item.publicId || item.storagePath,
        url: item.url,
      }),
    });

    if (res.status === 409) {
      const data = await res.json();
      const refs = Array.isArray(data.references) ? data.references.join("، ") : "";
      const confirmForce = window.confirm(
        `تحذير: هذا الملف مستخدم حالياً في (${refs}). هل تريد حذفه على أي حال؟`
      );
      if (!confirmForce) return;

      await fetch("/api/upload/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          mediaId: item.id,
          publicId: item.publicId || item.storagePath,
          url: item.url,
          force: true,
        }),
      });
    } else if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      setErrorMsg(errData.error || "تعذر حذف الملف.");
      return;
    }

    await deleteMediaItem(item.id);
    await loadMedia();
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    await saveMediaItem({
      ...editingItem,
      tags: tagInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
    setEditingItem(null);
    await loadMedia();
  };

  const filtered = mediaList.filter(
    (m) =>
      !searchQuery ||
      m.filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.altText?.ar?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.tags?.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-7xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            مكتبة الوسائط والصور (Cloudinary Media Library)
          </h2>
          <p className="text-xs text-cream/70">
            رفع، استبدال في نفس الرابط، تعديل النصوص البديلة، والتحقق من الاستخدام قبل الحذف
          </p>
        </div>

        <label className="cursor-pointer px-4 py-2 rounded-xl bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all flex items-center gap-2 shadow-md">
          <Upload className="w-4 h-4" />
          <span>{uploading ? "جاري الرفع..." : "رفع صورة جديدة"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/svg+xml"
            className="hidden"
            disabled={uploading}
            onChange={handleFileUpload}
          />
        </label>
      </div>

      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleReplaceInPlace}
      />

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="relative max-w-md">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث في الأسماء أو الوسوم..."
          className="w-full px-4 py-2.5 rounded-xl bg-espresso border border-gold/30 text-xs text-cream outline-none focus:border-gold-light pl-10"
        />
        <Search className="w-4 h-4 text-gold-light/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl bg-espresso border border-gold/25 overflow-hidden shadow-lg flex flex-col justify-between group"
          >
            <div className="relative aspect-square overflow-hidden bg-espresso-400">
              <Image
                src={item.url}
                alt={item.altText?.ar || item.filename}
                fill
                className="object-cover"
              />
              {item.isDemo && (
                <div className="absolute top-2 start-2 bg-amber-500/90 text-espresso text-[9px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                  Demo
                </div>
              )}
              {item.width && item.height && (
                <div className="absolute bottom-2 end-2 bg-espresso/85 text-cream/90 text-[9px] px-2 py-0.5 rounded-full border border-gold/30">
                  {item.width}×{item.height}
                </div>
              )}
            </div>

            <div className="p-3 space-y-2">
              <p className="text-[11px] font-bold text-cream truncate" title={item.filename}>
                {item.filename}
              </p>
              <div className="flex items-center justify-between text-[10px] text-cream/70">
                <span>{(item.sizeBytes / 1024).toFixed(0)} KB</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.url, item.id)}
                    className="text-gold-light hover:underline flex items-center gap-1"
                    title="نسخ الرابط"
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setTagInput((item.tags || []).join(", "));
                    }}
                    className="text-cream/80 hover:text-gold-light"
                    title="تعديل البيانات والوسوم"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceTarget(item);
                      replaceInputRef.current?.click();
                    }}
                    className="text-cream/80 hover:text-gold-light"
                    title="استبدال الصورة مع الحفاظ على الرابط"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="text-red-400 hover:text-red-300"
                    title="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMetadata}
            className="w-full max-w-lg rounded-3xl bg-espresso border border-gold/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gold/20 pb-3">
              <h3 className="text-sm font-bold text-cream">تعديل بيانات الملف</h3>
              <button type="button" onClick={() => setEditingItem(null)} className="text-cream/70">
                <X className="w-4 h-4" />
              </button>
            </div>

            <BilingualInput
              label="النص البديل (Alt Text)"
              value={editingItem.altText}
              onChange={(altText) => setEditingItem({ ...editingItem, altText })}
            />

            <div className="space-y-1">
              <label className="text-xs font-bold text-cream/90 block">الوسوم (Tags مفصولة بفاصلة)</label>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold-light"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-xl border border-gold/30 text-xs text-cream/80"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gold-light text-espresso text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
