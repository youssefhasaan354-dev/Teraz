"use client";

import React, { useEffect, useState } from "react";
import {
  isMotionDebugQueryEnabled,
  MotionDebugSnapshot,
  readMotionDebugSnapshot,
  updateMotionEngineDebug,
} from "@/lib/motion-debug";

export function MotionDebugOverlay() {
  const [enabled, setEnabled] = useState(false);
  const [snapshot, setSnapshot] = useState<MotionDebugSnapshot | null>(null);

  useEffect(() => {
    const active = isMotionDebugQueryEnabled();
    updateMotionEngineDebug({ enabled: active });
    setEnabled(active);
    if (!active) return;

    const refresh = () => {
      const snap = readMotionDebugSnapshot();
      setSnapshot({
        ...snap,
        sections: { ...snap.sections },
      });
    };

    refresh();
    const timer = window.setInterval(refresh, 150);
    return () => window.clearInterval(timer);
  }, []);

  if (!enabled || !snapshot) return null;

  const sectionList = Object.values(snapshot.sections);

  return (
    <aside
      dir="ltr"
      data-motion-debug-overlay="true"
      className="fixed bottom-3 right-3 z-[9999] w-[min(440px,calc(100vw-24px))] max-h-[65vh] overflow-y-auto rounded-2xl border border-gold/50 bg-[#140e09]/95 text-[#f7f2ea] p-3 shadow-2xl font-mono text-[11px] leading-snug backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-white/15 pb-2 mb-2">
        <span className="font-bold text-gold-light">TERAZ Motion Debug</span>
        <div className="flex items-center gap-2 text-[10px]">
          <span className={snapshot.lenisInitialized ? "text-emerald-300" : "text-amber-300"}>
            Lenis: {snapshot.lenisInitialized ? "INIT" : "WAIT/OFF"}
          </span>
          <span className={snapshot.scrollTriggerInitialized ? "text-emerald-300" : "text-amber-300"}>
            ST: {snapshot.scrollTriggerInitialized ? "INIT" : "WAIT/OFF"}
          </span>
        </div>
      </div>

      <div className="text-[10px] text-white/75 mb-2 flex flex-wrap gap-x-3 gap-y-1">
        <span>viewportMobile={String(snapshot.isMobile)}</span>
        <span>reducedMotion={String(snapshot.isReducedMotion)}</span>
        <span>ST instances={snapshot.scrollTriggerCount}</span>
        <span className={snapshot.longFramesCount > 0 ? "text-amber-300" : "text-emerald-300"}>
          longFrames(&gt;25ms)={snapshot.longFramesCount}
        </span>
        <span>sections={sectionList.length}</span>
      </div>

      {sectionList.length === 0 ? (
        <div className="text-white/60 text-[10px]">No ScrollVideoSection mounted on this route.</div>
      ) : (
        <div className="space-y-2">
          {sectionList.map((sec) => {
            const badgeColor =
              sec.mode === "animated"
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                : sec.mode === "sparse"
                ? "bg-amber-500/20 text-amber-300 border-amber-400/40"
                : "bg-rose-500/20 text-rose-300 border-rose-400/40";
            return (
              <div
                key={sec.id}
                data-motion-debug-section={sec.id}
                className="rounded-xl border border-white/15 bg-black/35 p-2 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white truncate">
                    {sec.chapterNumber ? `${sec.chapterNumber} • ` : ""}
                    {sec.id}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${badgeColor}`}>
                    {sec.mode}
                  </span>
                </div>
                <div className="text-[10px] text-white/85 break-all">
                  <div>
                    frame: <strong className="text-gold-light">{sec.currentFrameIndex}</strong> /{" "}
                    {sec.totalFrames} | progress:{" "}
                    <strong>{(sec.scrollProgress * 100).toFixed(1)}%</strong> | decoded:{" "}
                    <strong>{sec.framesDecoded}</strong> | 404/err:{" "}
                    <strong className={sec.failedFramesCount > 0 ? "text-rose-300" : "text-emerald-300"}>
                      {sec.failedFramesCount}
                    </strong>
                  </div>
                  <div className="text-white/70">
                    reason: {sec.reason} | isMobile={String(sec.isMobile)} | effType={sec.reasons.effectiveType} | saveData={String(sec.reasons.saveData)} | reduced={String(sec.reasons.reducedMotion)} | posterFallback={String(sec.reasons.forcePosterFallback)} | avifSupported={String(sec.reasons.avifSupported)}
                  </div>
                  <div className="text-white/60 truncate" title={sec.pattern}>
                    pattern: {sec.pattern}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
