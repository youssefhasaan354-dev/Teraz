"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { Upload, X, Image as ImageIcon, Link as LinkIcon, FolderOpen, AlertCircle } from "lucide-react";
import { uploadAssetFromClient } from "@/lib/storage/client";
import { getMediaItems, saveMediaItem } from "@/lib/firebase/firestore-service";
import { MediaItem } from "@/lib/types";

interface ImagePickerProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  required?: boolean;
}

export function ImagePicker({
  label,
  value,
  onChange,
  folder = "teraz/media",
  required = false,
}: ImagePickerProps) {
  const [showInput, setShowInput] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [libraryItems, setLibraryItems] = useState<MediaItem[]>([]);
  const [tempUrl, setTempUrl] = useState(value);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    setTempUrl(value);
  }, [value]);

  const handleOpenLibrary = async () => {
    const next = !showLibrary;
    setShowLibrary(next);
    if (next && libraryItems.length === 0) {
      const items = await getMediaItems();
      setLibraryItems(items);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError("");
    try {
      const uploaded = await uploadAssetFromClient(file, {
        folder,
        filename: file.name,
        tags: ["cms-upload"],
      });

      await saveMediaItem({
        id: "med-" + Date.now(),
        publicId: uploaded.publicId,
        url: uploaded.url,
        storagePath: uploaded.publicId,
        folder,
        filename: file.name,
        mimeType: file.type || "image/webp",
        sizeBytes: uploaded.bytes,
        width: uploaded.width,
        height: uploaded.height,
        altText: { ar: file.name, en: file.name },
        tags: ["cms-upload"],
        isDemo: false,
        uploadedAt: new Date().toISOString(),
      });

      onChange(uploaded.url);
    } catch (err: any) {
      setUploadError(err?.message || "تعذر رفع الصورة. يرجى المحاولة مجدداً.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-bold text-cream/90 flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-gold-light" />
          <span>{label}</span>
          {required && <span className="text-amber-400">*</span>}
        </label>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleOpenLibrary}
            className="text-[11px] text-gold-light hover:underline flex items-center gap-1"
          >
            <FolderOpen className="w-3 h-3" />
            <span>{showLibrary ? "إغلاق المكتبة" : "اختيار من المكتبة"}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowInput(!showInput)}
            className="text-[11px] text-gold-light hover:underline flex items-center gap-1"
          >
            <LinkIcon className="w-3 h-3" />
            <span>{showInput ? "إخفاء الرابط" : "إدخال رابط"}</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-[11px] flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {showInput && (
        <div className="flex gap-2">
          <input
            type="text"
            dir="ltr"
            value={tempUrl}
            onChange={(e) => setTempUrl(e.target.value)}
            placeholder="https://res.cloudinary.com/..."
            className="flex-1 px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold-light"
          />
          <button
            type="button"
            onClick={() => {
              onChange(tempUrl);
              setShowInput(false);
            }}
            className="px-3 py-1.5 rounded-xl bg-gold-light text-espresso text-xs font-bold hover:bg-cream"
          >
            تطبيق
          </button>
        </div>
      )}

      {showLibrary && (
        <div className="p-3 rounded-2xl bg-espresso-400 border border-gold/30 max-h-48 overflow-y-auto grid grid-cols-4 sm:grid-cols-6 gap-2">
          {libraryItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onChange(item.url);
                setShowLibrary(false);
              }}
              className="relative aspect-square rounded-xl overflow-hidden border border-gold/30 hover:border-gold-light transition-all"
              title={item.filename}
            >
              <Image src={item.url} alt={item.altText?.ar || item.filename} fill className="object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-4">
        {value ? (
          <div className="relative w-28 h-20 rounded-2xl overflow-hidden border-2 border-gold/40 group shrink-0 shadow-md">
            <Image src={value} alt="Preview" fill className="object-cover" />
            <button
              type="button"
              onClick={() => {
                onChange("");
                setTempUrl("");
              }}
              aria-label="إزالة الصورة"
              className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white"
            >
              <X className="w-5 h-5 text-red-400" />
            </button>
          </div>
        ) : (
          <div className="w-28 h-20 rounded-2xl border-2 border-dashed border-gold/30 flex flex-col items-center justify-center text-cream/60 text-[10px] gap-1 shrink-0">
            <ImageIcon className="w-5 h-5 text-gold/40" />
            <span>لا توجد صورة</span>
          </div>
        )}

        <label className="cursor-pointer px-4 py-2 rounded-xl bg-espresso-400 hover:bg-espresso-300 border border-gold/30 text-xs font-semibold text-cream flex items-center gap-2 transition-colors">
          <Upload className="w-4 h-4 text-gold-light" />
          <span>{uploading ? "جاري الرفع..." : "رفع صورة (Cloudinary)"}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/svg+xml"
            className="hidden"
            disabled={uploading}
            onChange={handleFileUpload}
          />
        </label>
      </div>
    </div>
  );
}
