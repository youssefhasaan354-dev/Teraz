"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Film,
  Upload,
  Play,
  Pause,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Eye,
  Sliders,
  Sparkles,
  Layers,
  ArrowRight,
  ArrowLeft,
  X,
  RefreshCw,
} from "lucide-react";
import {
  getScrollSequences,
  saveScrollSequence,
  deleteScrollSequence,
  getCategories,
} from "@/lib/firebase/firestore-service";
import { ScrollSequenceManifest, SequenceOverlay, Category } from "@/lib/types";
import { initialScrollSequences } from "@/lib/initial-data";
import { uploadAssetFromClient } from "@/lib/storage/client";

export default function AdminScrollVideosPage() {
  const [sequences, setSequences] = useState<ScrollSequenceManifest[]>(initialScrollSequences);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Active modal states
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewSeq, setPreviewSeq] = useState<ScrollSequenceManifest | null>(null);
  const [editingSeq, setEditingSeq] = useState<ScrollSequenceManifest | null>(null);

  // Scrubber preview states
  const [scrubProgress, setScrubProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const playTimerRef = useRef<any>(null);

  // Video Extraction & Upload states (supports concurrency limit 3 + pause/resume/cancel)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [extractedFrames, setExtractedFrames] = useState<number>(0);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<"idle" | "extracting" | "uploading" | "paused">("idle");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const cancelExtractionRef = useRef(false);
  const pausedRef = useRef(false);
  const pendingJobsRef = useRef<Array<{ blob: Blob; filename: string; publicId: string }>>([]);
  const completedIdsRef = useRef<Set<string>>(new Set());

  // Upload Form State
  const [uploadForm, setUploadForm] = useState<{
    id: string;
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    chapterNumber: string;
    scrollLengthVh: number;
    mobileMode: "scrub" | "still";
    assignedTo: "home_hero" | "home_chapter" | "category" | "none";
    assignedTargetId: string;
  }>({
    id: "",
    titleAr: "",
    titleEn: "",
    subtitleAr: "",
    subtitleEn: "",
    chapterNumber: "01",
    scrollLengthVh: 280,
    mobileMode: "scrub",
    assignedTo: "home_chapter",
    assignedTargetId: "",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [seqs, cats] = await Promise.all([getScrollSequences(true), getCategories()]);
      setSequences(seqs);
      setCategories(cats);
    } catch (err: any) {
      setUploadError(err?.message || "تعذر تحميل فيديوهات التمرير.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Scrubber preview playback loop
  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = setInterval(() => {
        setScrubProgress((prev) => {
          const next = prev + 0.015;
          return next > 1 ? 0 : next;
        });
      }, 50);
    } else {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current);
    };
  }, [isPlaying]);

  // Upload queued blobs to Cloudinary with concurrency limit = 3 and pause/resume/cancel
  const runConcurrentUploads = async (seqId: string): Promise<string> => {
    setUploadPhase("uploading");
    setUploadError(null);
    const jobs = pendingJobsRef.current;
    const total = jobs.length;
    let firstCloudUrl = "";
    let cursor = 0;

    const worker = async () => {
      while (cursor < total) {
        if (cancelExtractionRef.current || pausedRef.current) return;
        const jobIdx = cursor++;
        const job = jobs[jobIdx];
        if (!job || completedIdsRef.current.has(job.publicId)) continue;

        const res = await uploadAssetFromClient(job.blob, {
          folder: `sequences/${seqId}`,
          filename: job.filename,
          publicId: job.publicId,
          overwrite: true,
          tags: ["scroll-video", seqId],
        });

        if (!firstCloudUrl && job.publicId === "poster") {
          firstCloudUrl = res.secureUrl;
        }
        completedIdsRef.current.add(job.publicId);
        const doneCount = completedIdsRef.current.size;
        setExtractedFrames(doneCount);
        setExtractionProgress(Math.round((doneCount / total) * 100));
      }
    };

    await Promise.all([worker(), worker(), worker()]);

    if (cancelExtractionRef.current || pausedRef.current) {
      return "";
    }

    return firstCloudUrl;
  };

  const finalizeSequenceManifest = async (seqId: string, sampleUrl: string) => {
    const isCloudinary = sampleUrl.includes("res.cloudinary.com");
    const cloudPrefix = isCloudinary
      ? sampleUrl.replace(/\/image\/upload\/.*$/, `/image/upload/f_auto,q_auto/sequences/${seqId}`)
      : "";

    const newManifest: ScrollSequenceManifest = {
      id: seqId,
      title: { ar: uploadForm.titleAr || seqId, en: uploadForm.titleEn || seqId },
      subtitle: { ar: uploadForm.subtitleAr, en: uploadForm.subtitleEn },
      chapterNumber: uploadForm.chapterNumber,
      frameCount: 90,
      width: 1280,
      height: 720,
      format: "webp",
      pattern: isCloudinary ? `${cloudPrefix}/frame-%03d.webp` : `/sequences/kitchen-hero/frame-%03d.webp`,
      mobile: {
        frameCount: 60,
        width: 720,
        pattern: isCloudinary ? `${cloudPrefix}/frame-mob-%03d.webp` : `/sequences/kitchen-hero/frame-mob-%03d.webp`,
      },
      poster: isCloudinary ? `${cloudPrefix}/poster.webp` : `/sequences/kitchen-hero/poster.webp`,
      scrollLengthVh: uploadForm.scrollLengthVh,
      mobileMode: uploadForm.mobileMode,
      enabled: true,
      assignedTo: uploadForm.assignedTo,
      assignedTargetId: uploadForm.assignedTargetId,
      order: sequences.length + 1,
      theme: "espresso",
      isDemo: false,
      overlays: [
        {
          id: `ov-${seqId}-1`,
          progressStart: 0.05,
          progressEnd: 0.35,
          badge: { ar: `فصل ${uploadForm.chapterNumber}`, en: `Chapter ${uploadForm.chapterNumber}` },
          headline: { ar: uploadForm.titleAr || seqId, en: uploadForm.titleEn || seqId },
          description: { ar: uploadForm.subtitleAr, en: uploadForm.subtitleEn },
          position: "center",
        },
        {
          id: `ov-${seqId}-2`,
          progressStart: 0.65,
          progressEnd: 0.95,
          headline: { ar: "صمم مساحتك مع طراز", en: "Design Your Space with TERAZ" },
          description: { ar: "استشارة معمارية متخصصة ومقايسة دقيقة بالليزر", en: "Bespoke architectural survey and laser spatial measurement" },
          position: "center",
          ctaText: { ar: "طلب مقايسة", en: "Request Quote" },
          ctaLink: "/quote",
        },
      ],
    };

    await saveScrollSequence(newManifest);
    setSequences((prev) => [...prev.filter((s) => s.id !== newManifest.id), newManifest]);
    pendingJobsRef.current = [];
    completedIdsRef.current.clear();
    setIsUploadOpen(false);
    setUploadPhase("idle");
    setStatusMessage("تم تحويل ورفع تسلسل الفيديو إلى Cloudinary وحفظه في Firestore بنجاح!");
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // Handle Client-side In-Browser Frame Extraction -> WebP Blobs -> Cloudinary Concurrent Upload
  const handleStartExtraction = async (resumeOnly = false) => {
    if (!uploadForm.id) return;
    if (!resumeOnly && !selectedFile) return;

    const cleanId = uploadForm.id.trim().replace(/[^a-zA-Z0-9_-]/g, "-");
    setIsExtracting(true);
    setIsPaused(false);
    pausedRef.current = false;
    cancelExtractionRef.current = false;
    setUploadError(null);

    try {
      if (!resumeOnly || pendingJobsRef.current.length === 0) {
        setUploadPhase("extracting");
        setExtractionProgress(0);
        setExtractedFrames(0);
        pendingJobsRef.current = [];
        completedIdsRef.current.clear();

        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.preload = "auto";
        const fileUrl = URL.createObjectURL(selectedFile!);
        video.src = fileUrl;

        await new Promise<void>((resolve, reject) => {
          video.onloadedmetadata = () => resolve();
          video.onerror = () => reject(new Error("تعذر قراءة ملف الفيديو."));
        });

        const duration = video.duration || 5;
        const targetFramesDesktop = 90;
        const targetFramesMobile = 60;
        const totalToExtract = targetFramesDesktop + targetFramesMobile;

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context not available");

        const renderFrameBlob = (w: number, h: number, quality: number): Promise<Blob> => {
          canvas.width = w;
          canvas.height = h;
          const hRatio = w / (video.videoWidth || w);
          const vRatio = h / (video.videoHeight || h);
          const ratio = Math.max(hRatio, vRatio);
          const shiftX = (w - (video.videoWidth || w) * ratio) / 2;
          const shiftY = (h - (video.videoHeight || h) * ratio) / 2;
          ctx.drawImage(video, 0, 0, video.videoWidth || w, video.videoHeight || h, shiftX, shiftY, (video.videoWidth || w) * ratio, (video.videoHeight || h) * ratio);
          return new Promise((res, rej) => {
            canvas.toBlob((b) => (b ? res(b) : rej(new Error("WebP encoding failed"))), "image/webp", quality);
          });
        };

        let count = 0;

        for (let i = 1; i <= targetFramesDesktop; i++) {
          if (cancelExtractionRef.current) {
            URL.revokeObjectURL(fileUrl);
            setIsExtracting(false);
            setUploadPhase("idle");
            return;
          }
          const seekTime = ((i - 1) / (targetFramesDesktop - 1)) * duration;
          await new Promise<void>((resolve, reject) => {
            video.currentTime = seekTime;
            video.onseeked = async () => {
              try {
                const blob = await renderFrameBlob(1280, 720, 0.72);
                const pad = String(i).padStart(3, "0");
                if (i === 1) {
                  pendingJobsRef.current.push({ blob, filename: "poster.webp", publicId: "poster" });
                }
                pendingJobsRef.current.push({ blob, filename: `frame-${pad}.webp`, publicId: `frame-${pad}` });
                count++;
                setExtractedFrames(count);
                setExtractionProgress(Math.round((count / totalToExtract) * 100));
                resolve();
              } catch (err) {
                reject(err);
              }
            };
          });
        }

        for (let i = 1; i <= targetFramesMobile; i++) {
          if (cancelExtractionRef.current) {
            URL.revokeObjectURL(fileUrl);
            setIsExtracting(false);
            setUploadPhase("idle");
            return;
          }
          const seekTime = ((i - 1) / (targetFramesMobile - 1)) * duration;
          await new Promise<void>((resolve, reject) => {
            video.currentTime = seekTime;
            video.onseeked = async () => {
              try {
                const blob = await renderFrameBlob(720, 960, 0.66);
                const pad = String(i).padStart(3, "0");
                pendingJobsRef.current.push({ blob, filename: `frame-mob-${pad}.webp`, publicId: `frame-mob-${pad}` });
                count++;
                setExtractedFrames(count);
                setExtractionProgress(Math.round((count / totalToExtract) * 100));
                resolve();
              } catch (err) {
                reject(err);
              }
            };
          });
        }

        URL.revokeObjectURL(fileUrl);
      }

      setExtractionProgress(0);
      setExtractedFrames(completedIdsRef.current.size);
      const sampleUrl = await runConcurrentUploads(cleanId);
      if (pausedRef.current || cancelExtractionRef.current) {
        if (pausedRef.current) setUploadPhase("paused");
        else {
          pendingJobsRef.current = [];
          setUploadPhase("idle");
        }
        return;
      }

      await finalizeSequenceManifest(cleanId, sampleUrl);
    } catch (err: any) {
      setUploadError(err?.message || "حدث خطأ أثناء المعالجة أو الرفع.");
      setUploadPhase(pendingJobsRef.current.length > 0 ? "paused" : "idle");
    } finally {
      setIsExtracting(false);
    }
  };

  // Delete Sequence
  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا التسلسل؟")) return;
    try {
      await deleteScrollSequence(id);
      setSequences((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      setUploadError(err?.message || "تعذر حذف تسلسل الفيديو.");
    }
  };

  // Toggle Enable
  const handleToggleEnable = async (seq: ScrollSequenceManifest) => {
    const updated = { ...seq, enabled: !seq.enabled };
    try {
      await saveScrollSequence(updated);
      setSequences((prev) => prev.map((s) => (s.id === seq.id ? updated : s)));
    } catch (err: any) {
      setUploadError(err?.message || "تعذر تحديث حالة تسلسل الفيديو.");
    }
  };

  // Save Edited Sequence
  const handleSaveEditing = async () => {
    if (!editingSeq) return;
    setSaving(true);
    setUploadError(null);
    try {
      await saveScrollSequence(editingSeq);
      setSequences((prev) => prev.map((s) => (s.id === editingSeq.id ? editingSeq : s)));
      setEditingSeq(null);
      setStatusMessage("تم حفظ التعديلات بنجاح!");
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (e: any) {
      setUploadError(e?.message || "تعذر حفظ تعديلات التسلسل.");
    } finally {
      setSaving(false);
    }
  };

  // Calculate active frame for preview
  const previewFrameIndex = previewSeq
    ? Math.max(1, Math.min(previewSeq.frameCount, Math.round(scrubProgress * (previewSeq.frameCount - 1)) + 1))
    : 1;

  const previewFrameUrl = previewSeq
    ? previewSeq.pattern.replace("%03d", String(previewFrameIndex).padStart(3, "0"))
    : "";

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-24 text-espresso">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-gold/20 pb-6">
        <div>
          <div className="flex items-center gap-2.5 text-xs font-bold text-gold uppercase tracking-widest mb-1.5">
            <Film className="w-4 h-4" />
            <span>Cinematic Scrollytelling Engine</span>
          </div>
          <h1 className="text-3xl font-serif font-bold text-espresso">
            فيديوهات التمرير التفاعلية (Scroll Videos)
          </h1>
          <p className="text-sm text-taupe mt-1 max-w-2xl">
            إدارة فصول ومقاطع الفيديو السينمائية التي تتفاعل مع تمرير الماوس بدقة 60 إطاراً في الثانية دون تقطيع.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setUploadForm({
                id: `seq-${Date.now()}`,
                titleAr: "",
                titleEn: "",
                subtitleAr: "",
                subtitleEn: "",
                chapterNumber: `0${sequences.length + 1}`,
                scrollLengthVh: 280,
                mobileMode: "scrub",
                assignedTo: "home_chapter",
                assignedTargetId: "",
              });
              setIsUploadOpen(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gold hover:bg-gold-light text-espresso font-bold text-xs shadow-md transition-all active:scale-95"
          >
            <Upload className="w-4 h-4" />
            <span>رفع وتحويل فيديو جديد</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Sequences Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sequences.map((seq) => (
          <div
            key={seq.id}
            className="bg-cream-dark/40 rounded-2xl border border-gold/20 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            {/* Thumbnail Poster */}
            <div className="relative aspect-video w-full bg-espresso overflow-hidden group">
              <Image
                src={seq.poster}
                alt={seq.title.ar}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-transparent to-transparent pointer-events-none" />

              {/* Badges */}
              <div className="absolute top-3 inset-x-3 flex justify-between items-center text-[10px] font-bold">
                <span className="px-2.5 py-1 rounded-full bg-espresso/80 text-gold border border-gold/30 backdrop-blur-md">
                  فصل {seq.chapterNumber || "01"}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full ${
                    seq.enabled ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "bg-red-500/20 text-red-400"
                  }`}
                >
                  {seq.enabled ? "نشط" : "معطل"}
                </span>
              </div>

              {/* Quick Preview Button */}
              <button
                onClick={() => {
                  setPreviewSeq(seq);
                  setScrubProgress(0);
                  setIsPreviewOpen(true);
                }}
                className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-espresso/40 backdrop-blur-xs"
              >
                <div className="px-4 py-2 rounded-full bg-gold text-espresso font-bold text-xs flex items-center gap-2 shadow-xl scale-95 hover:scale-105 transition-transform">
                  <Eye className="w-4 h-4" />
                  <span>معاينة التمرير السريع</span>
                </div>
              </button>

              <div className="absolute bottom-2.5 inset-x-3 text-cream text-[11px] flex justify-between font-mono">
                <span>{seq.frameCount} إطار (Desktop)</span>
                <span>{seq.mobile.frameCount} إطار (Mobile)</span>
              </div>
            </div>

            {/* Sequence Details */}
            <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
              <div>
                <h3 className="font-serif font-bold text-base text-espresso line-clamp-1">
                  {seq.title.ar}
                </h3>
                <p className="text-xs text-taupe font-sans line-clamp-1 mt-0.5">
                  {seq.title.en}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-semibold text-taupe">
                  <span className="px-2 py-0.5 rounded-md bg-cream border border-gold/15">
                    العمق: {seq.scrollLengthVh}vh
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-cream border border-gold/15">
                    النصوص: {seq.overlays.length} نصوص تفاعلية
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-cream border border-gold/15">
                    الموقع: {seq.assignedTo || "غير مخصص"}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-gold/15 flex items-center justify-between text-xs font-semibold">
                <button
                  onClick={() => setEditingSeq(seq)}
                  className="inline-flex items-center gap-1.5 text-espresso hover:text-gold transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>تعديل النصوص والإعدادات</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleEnable(seq)}
                    className="p-1.5 rounded-lg text-taupe hover:text-espresso hover:bg-gold/10 transition-colors"
                    title={seq.enabled ? "تعطيل" : "تفعيل"}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(seq.id)}
                    className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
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

      {/* ========================================================= */}
      {/* 1. INTERACTIVE SCRUBBER PREVIEW MODAL                     */}
      {/* ========================================================= */}
      {isPreviewOpen && previewSeq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/80 backdrop-blur-md">
          <div className="bg-espresso text-cream w-full max-w-4xl rounded-3xl border border-gold/30 shadow-2xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gold/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-gold" />
                <h3 className="text-sm font-bold">{previewSeq.title.ar} — محاكي التمرير الحي</h3>
              </div>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setIsPreviewOpen(false);
                }}
                className="p-1.5 rounded-full hover:bg-gold/20 text-cream/70 hover:text-cream"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Canvas / Frame Display */}
            <div className="relative aspect-video w-full bg-black overflow-hidden flex items-center justify-center">
              {previewFrameUrl && (
                <Image
                  src={previewFrameUrl}
                  alt="Scrub Preview"
                  fill
                  className="object-cover"
                  unoptimized
                />
              )}

              {/* Overlays preview rendered over the frame */}
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-center items-center p-8 text-center bg-gradient-to-t from-espresso/80 via-transparent to-espresso/60">
                {previewSeq.overlays.map((ov) => {
                  const isActive = scrubProgress >= ov.progressStart && scrubProgress <= ov.progressEnd;
                  if (!isActive) return null;
                  return (
                    <div
                      key={ov.id}
                      className="max-w-xl transition-all duration-300 animate-fadeIn"
                    >
                      {ov.badge && (
                        <span className="inline-block px-3 py-1 rounded-full bg-gold/20 text-gold text-xs font-bold mb-2">
                          {ov.badge.ar}
                        </span>
                      )}
                      <h2 className="text-2xl md:text-4xl font-serif font-bold text-cream mb-2">
                        {ov.headline.ar}
                      </h2>
                      {ov.description && (
                        <p className="text-xs md:text-sm text-cream/80">{ov.description.ar}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Scrubber Controls */}
            <div className="p-6 bg-espresso/90 border-t border-gold/20 space-y-4">
              <div className="flex items-center justify-between text-xs text-gold font-mono">
                <span>الإطار: {previewFrameIndex} / {previewSeq.frameCount}</span>
                <span>التقدم: {Math.round(scrubProgress * 100)}%</span>
              </div>

              {/* Range Slider */}
              <input
                type="range"
                min="0"
                max="1"
                step="0.005"
                value={scrubProgress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setScrubProgress(parseFloat(e.target.value));
                }}
                className="w-full accent-gold cursor-pointer h-2 bg-cream/20 rounded-lg"
              />

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="px-4 py-2 rounded-xl bg-gold text-espresso font-bold text-xs flex items-center gap-2 hover:bg-gold-light"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? "إيقاف مؤقت" : "تشغيل تلقائي"}</span>
                </button>

                <span className="text-[11px] text-cream/60">
                  اسحب المؤشر يميناً ويساراً لمحاكاة حركة التمرير الفعلي
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. VIDEO UPLOAD & CONVERSION MODAL                        */}
      {/* ========================================================= */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/80 backdrop-blur-md">
          <div className="bg-cream w-full max-w-2xl rounded-3xl border border-gold/30 shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gold/20 pb-4">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-gold" />
                <h3 className="text-lg font-bold text-espresso">تحويل ورفع فيديو تسلسلي جديد</h3>
              </div>
              <button
                onClick={() => !isExtracting && setIsUploadOpen(false)}
                disabled={isExtracting}
                className="p-1 rounded-full hover:bg-gold/20 text-taupe"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Video File Picker */}
            <div className="border-2 border-dashed border-gold/40 rounded-2xl p-6 text-center bg-cream-dark/30 hover:border-gold transition-colors">
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => {
                  if (e.target.files?.[0]) setSelectedFile(e.target.files[0]);
                }}
                disabled={isExtracting}
                className="hidden"
                id="video-picker"
              />
              <label htmlFor="video-picker" className="cursor-pointer block space-y-2">
                <Film className="w-8 h-8 mx-auto text-gold" />
                <span className="text-xs font-bold text-espresso block">
                  {selectedFile ? selectedFile.name : "اضغط لاختيار ملف الفيديو (MP4 / WebM / MOV حتى 100MB)"}
                </span>
                <span className="text-[11px] text-taupe block">
                  سيتم تقطيع الفيديو وتحويله إلى إطارات WebP خفيفة داخل المتصفح مباشرة دون استهلاك موارد الخادم.
                </span>
              </label>
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold">
              <div>
                <label className="block text-taupe mb-1">المعرف الفريد (ID)</label>
                <input
                  type="text"
                  value={uploadForm.id}
                  onChange={(e) => setUploadForm({ ...uploadForm, id: e.target.value })}
                  disabled={isExtracting}
                  placeholder="e.g. living-luxury"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">رقم الفصل (Chapter Number)</label>
                <input
                  type="text"
                  value={uploadForm.chapterNumber}
                  onChange={(e) => setUploadForm({ ...uploadForm, chapterNumber: e.target.value })}
                  disabled={isExtracting}
                  placeholder="01"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">العنوان بالعربية</label>
                <input
                  type="text"
                  value={uploadForm.titleAr}
                  onChange={(e) => setUploadForm({ ...uploadForm, titleAr: e.target.value })}
                  disabled={isExtracting}
                  placeholder="صالونات وأثاث المعيشة"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">العنوان بالإنجليزية</label>
                <input
                  type="text"
                  value={uploadForm.titleEn}
                  onChange={(e) => setUploadForm({ ...uploadForm, titleEn: e.target.value })}
                  disabled={isExtracting}
                  placeholder="Luxury Living Furniture"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">عمق التمرير (Scroll Depth vh)</label>
                <input
                  type="number"
                  value={uploadForm.scrollLengthVh}
                  onChange={(e) => setUploadForm({ ...uploadForm, scrollLengthVh: parseInt(e.target.value) || 280 })}
                  disabled={isExtracting}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">الموضع في الموقع</label>
                <select
                  value={uploadForm.assignedTo}
                  onChange={(e: any) => setUploadForm({ ...uploadForm, assignedTo: e.target.value })}
                  disabled={isExtracting}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30 text-espresso focus:outline-none focus:border-gold"
                >
                  <option value="home_hero">الرئيسية: الهيرو الأول (Home Hero)</option>
                  <option value="home_chapter">الرئيسية: فصل سينمائي (Home Chapter)</option>
                  <option value="category">صفحة قسم (Category Hero)</option>
                </select>
              </div>
            </div>

            {uploadError && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Live Extraction / Upload Progress with Pause / Resume / Cancel */}
            {(isExtracting || uploadPhase === "paused") && (
              <div className="p-4 rounded-xl bg-gold/15 border border-gold/30 space-y-2.5">
                <div className="flex justify-between text-xs font-bold text-espresso">
                  <span>
                    {uploadPhase === "extracting"
                      ? "جاري تقطيع وتحويل الإطارات إلى WebP..."
                      : uploadPhase === "paused"
                      ? "تم إيقاف الرفع مؤقتاً (يمكنك الاستئناف)..."
                      : "جاري رفع الإطارات إلى Cloudinary (3 بالتوازي)..."}
                  </span>
                  <span>{extractionProgress}% ({extractedFrames} إطار)</span>
                </div>
                <div className="w-full h-2.5 bg-cream rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gold transition-all duration-150"
                    style={{ width: `${extractionProgress}%` }}
                  />
                </div>
                <div className="flex items-center gap-3 pt-1">
                  {uploadPhase === "uploading" && (
                    <button
                      type="button"
                      onClick={() => {
                        pausedRef.current = true;
                        setIsPaused(true);
                      }}
                      className="text-xs text-espresso font-bold hover:underline"
                    >
                      إيقاف مؤقت • Pause
                    </button>
                  )}
                  {(uploadPhase === "paused" || isPaused) && (
                    <button
                      type="button"
                      onClick={() => handleStartExtraction(true)}
                      className="text-xs text-emerald-700 font-bold hover:underline"
                    >
                      استئناف الرفع • Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      cancelExtractionRef.current = true;
                      pausedRef.current = false;
                      pendingJobsRef.current = [];
                      setUploadPhase("idle");
                    }}
                    className="text-xs text-red-600 hover:underline font-bold"
                  >
                    إلغاء العملية • Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gold/20">
              <button
                type="button"
                onClick={() => setIsUploadOpen(false)}
                disabled={isExtracting}
                className="px-5 py-2.5 rounded-xl border border-gold/30 text-xs font-bold text-taupe hover:text-espresso"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => handleStartExtraction(false)}
                disabled={isExtracting || !selectedFile || !uploadForm.id}
                className="px-6 py-2.5 rounded-xl bg-gold hover:bg-gold-light text-espresso font-bold text-xs shadow-md disabled:opacity-50"
              >
                {isExtracting ? "جاري المعالجة..." : "بدء التحويل والحفظ"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3. SEQUENCE SETTINGS & OVERLAYS EDITOR MODAL              */}
      {/* ========================================================= */}
      {editingSeq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/80 backdrop-blur-md">
          <div className="bg-cream w-full max-w-3xl rounded-3xl border border-gold/30 shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto text-espresso">
            <div className="flex items-center justify-between border-b border-gold/20 pb-4">
              <div>
                <h3 className="text-lg font-bold">تعديل تسلسل: {editingSeq.title.ar}</h3>
                <span className="text-xs text-taupe font-mono">{editingSeq.id}</span>
              </div>
              <button
                onClick={() => setEditingSeq(null)}
                className="p-1 rounded-full hover:bg-gold/20 text-taupe"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* General Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-semibold">
              <div>
                <label className="block text-taupe mb-1">العنوان بالعربية</label>
                <input
                  type="text"
                  value={editingSeq.title.ar}
                  onChange={(e) =>
                    setEditingSeq({
                      ...editingSeq,
                      title: { ...editingSeq.title, ar: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">العنوان بالإنجليزية</label>
                <input
                  type="text"
                  value={editingSeq.title.en}
                  onChange={(e) =>
                    setEditingSeq({
                      ...editingSeq,
                      title: { ...editingSeq.title, en: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">عمق التمرير (vh)</label>
                <input
                  type="number"
                  value={editingSeq.scrollLengthVh}
                  onChange={(e) =>
                    setEditingSeq({
                      ...editingSeq,
                      scrollLengthVh: parseInt(e.target.value) || 280,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">وضع الموبايل (Mobile Mode)</label>
                <select
                  value={editingSeq.mobileMode}
                  onChange={(e: any) =>
                    setEditingSeq({ ...editingSeq, mobileMode: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                >
                  <option value="scrub">تمرير تفاعلي (Scrub)</option>
                  <option value="still">صورة ثابتة خفيفة (Still Poster)</option>
                </select>
              </div>

              <div>
                <label className="block text-taupe mb-1">العنوان الفرعي بالعربية (Subtitle AR)</label>
                <input
                  type="text"
                  value={editingSeq.subtitle?.ar || ""}
                  onChange={(e) =>
                    setEditingSeq({
                      ...editingSeq,
                      subtitle: { ar: e.target.value, en: editingSeq.subtitle?.en || "" },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">العنوان الفرعي بالإنجليزية (Subtitle EN)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingSeq.subtitle?.en || ""}
                  onChange={(e) =>
                    setEditingSeq({
                      ...editingSeq,
                      subtitle: { ar: editingSeq.subtitle?.ar || "", en: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <div>
                <label className="block text-taupe mb-1">رقم الفصل (Chapter Number)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={editingSeq.chapterNumber || ""}
                  onChange={(e) =>
                    setEditingSeq({ ...editingSeq, chapterNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gold/30"
                />
              </div>

              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingSeq.enabled !== false}
                  onChange={(e) =>
                    setEditingSeq({ ...editingSeq, enabled: e.target.checked })
                  }
                  className="w-4 h-4 accent-gold"
                />
                <span className="text-xs font-bold text-espresso">تفعيل ظهور الفصل في الموقع</span>
              </label>
            </div>

            {/* Overlays Editor */}
            <div className="space-y-4 pt-4 border-t border-gold/20">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-espresso">
                  النصوص التفاعلية المرتبطة بالتمرير ({editingSeq.overlays.length})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    const newOverlay: SequenceOverlay = {
                      id: `ov-${Date.now()}`,
                      progressStart: 0.1,
                      progressEnd: 0.4,
                      headline: { ar: "عنوان جديد", en: "New Headline" },
                      description: { ar: "وصف توضيحي للميزة", en: "Feature explanation" },
                      position: "center",
                    };
                    setEditingSeq({
                      ...editingSeq,
                      overlays: [...editingSeq.overlays, newOverlay],
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold/20 hover:bg-gold/30 text-espresso text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة نص</span>
                </button>
              </div>

              <div className="space-y-3">
                {editingSeq.overlays.map((ov, idx) => (
                  <div
                    key={ov.id}
                    className="p-4 rounded-xl bg-white border border-gold/20 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-taupe">
                      <span>عنصر #{idx + 1} (الظهور بين {Math.round(ov.progressStart * 100)}% و {Math.round(ov.progressEnd * 100)}%)</span>
                      <button
                        onClick={() => {
                          setEditingSeq({
                            ...editingSeq,
                            overlays: editingSeq.overlays.filter((o) => o.id !== ov.id),
                          });
                        }}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-taupe">بداية الظهور (0.0 إلى 1.0)</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={ov.progressStart}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            const updated = [...editingSeq.overlays];
                            updated[idx].progressStart = val;
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">نهاية الظهور (0.0 إلى 1.0)</label>
                        <input
                          type="number"
                          step="0.05"
                          min="0"
                          max="1"
                          value={ov.progressEnd}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 1;
                            const updated = [...editingSeq.overlays];
                            updated[idx].progressEnd = val;
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">العنوان (عربي)</label>
                        <input
                          type="text"
                          value={ov.headline.ar}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].headline.ar = e.target.value;
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">العنوان (إنجليزي)</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={ov.headline.en}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].headline.en = e.target.value;
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">الوصف (عربي)</label>
                        <input
                          type="text"
                          value={ov.description?.ar || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].description = {
                              ar: e.target.value,
                              en: updated[idx].description?.en || "",
                            };
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">الوصف (إنجليزي)</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={ov.description?.en || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].description = {
                              ar: updated[idx].description?.ar || "",
                              en: e.target.value,
                            };
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">الشارة (Badge AR)</label>
                        <input
                          type="text"
                          value={ov.badge?.ar || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].badge = {
                              ar: e.target.value,
                              en: updated[idx].badge?.en || "",
                            };
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">الشارة (Badge EN)</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={ov.badge?.en || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].badge = {
                              ar: updated[idx].badge?.ar || "",
                              en: e.target.value,
                            };
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">نص الزر (CTA AR)</label>
                        <input
                          type="text"
                          value={ov.ctaText?.ar || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].ctaText = {
                              ar: e.target.value,
                              en: updated[idx].ctaText?.en || "",
                            };
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-taupe">رابط الزر (CTA Link)</label>
                        <input
                          type="text"
                          dir="ltr"
                          value={ov.ctaLink || ""}
                          onChange={(e) => {
                            const updated = [...editingSeq.overlays];
                            updated[idx].ctaLink = e.target.value;
                            setEditingSeq({ ...editingSeq, overlays: updated });
                          }}
                          placeholder="/quote"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-gold/30"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gold/20">
              <button
                type="button"
                onClick={() => setEditingSeq(null)}
                className="px-5 py-2.5 rounded-xl border border-gold/30 text-xs font-bold text-taupe"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveEditing}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-gold hover:bg-gold-light text-espresso font-bold text-xs shadow-md"
              >
                {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
