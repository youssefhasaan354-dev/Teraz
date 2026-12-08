"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Sparkles, Check } from "lucide-react";
import { motion } from "framer-motion";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { getMaterials } from "@/lib/firebase/firestore-service";
import { MaterialItem } from "@/lib/types";
import { Reveal, RevealStagger } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { TiltCard } from "@/components/motion/TiltCard";
import { LineDraw } from "@/components/motion/LineDraw";

export function MaterialsClient({
  initialMaterials: serverMaterials,
}: {
  initialMaterials: MaterialItem[];
}) {
  const { language, localize } = useLanguage();
  const [activeTab, setActiveTab] = useState<"all" | "woods" | "surfaces" | "metals" | "hardware">("all");
  const [materials, setMaterials] = useState<MaterialItem[]>(serverMaterials);

  useEffect(() => {
    setMaterials(serverMaterials);
  }, [serverMaterials]);

  useEffect(() => {
    getMaterials().then(setMaterials).catch(() => {});
  }, []);

  const filtered =
    activeTab === "all" ? materials : materials.filter((m) => m.category === activeTab);

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-5 max-w-3xl mx-auto">
        <Reveal variant="down" priority={true}>
          <span
            className={`text-xs font-bold text-gold block ${
              language === "en" ? "uppercase tracking-widest" : ""
            }`}
          >
            {language === "ar" ? "معايير الجودة العالمية" : "Materials & Finish Library"}
          </span>
        </Reveal>
        <h1
          className={`page-display-h1 font-extrabold text-espresso ${
            language === "ar" ? "leading-[1.38]" : "leading-[1.15]"
          }`}
        >
          <SplitText
            priority={true}
            text={
              language === "ar"
                ? "خامات فاخرة صُممت لتقاوم الزمن"
                : "Curated Materials Engineered for Longevity"
            }
          />
        </h1>
        <Reveal variant="up" delay={0.15}>
          <p className="prose-measure mx-auto text-sm sm:text-base text-taupe leading-relaxed">
            {language === "ar"
              ? "نستورد أجود أنواع الأخشاب الطبيعية، أسطح الكوارتز، قطاعات الألومنيوم، والمفصلات النمساوية لنضمن لك أعلى كفاءة وجودة تشطيب."
              : "We source authentic European hardwoods, engineered quartz slabs, heavy Turkish aluminum, and Austrian Blum hardware for lifetime durability."}
          </p>
        </Reveal>
      </div>

      <div className="max-w-4xl mx-auto">
        <LineDraw variant="arc" className="w-full h-8 opacity-50" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 pb-2">
        {[
          { id: "all", label: { ar: "كافة الخامات", en: "All Finishes" } },
          { id: "woods", label: { ar: "أخشاب ودرف", en: "Woods & Panels" } },
          { id: "surfaces", label: { ar: "أسطح وكوارتز", en: "Quartz & Countertops" } },
          { id: "metals", label: { ar: "ألوميتال وكلادينج", en: "Aluminum & Metals" } },
          { id: "hardware", label: { ar: "مفصلات وإكسسوارات", en: "Blum Hardware" } },
        ].map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`relative px-5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                isSelected ? "text-cream" : "text-espresso hover:bg-gold/20"
              }`}
            >
              {isSelected && (
                <motion.div
                  layoutId="material-tab-active"
                  className="absolute inset-0 bg-espresso rounded-full border border-gold"
                  transition={{ type: "spring", stiffness: 350, damping: 30 }}
                />
              )}
              <span className="relative z-10">{language === "ar" ? tab.label.ar : tab.label.en}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-taupe text-sm rounded-3xl bg-cream-dark/40 border border-gold/20">
          {language === "ar" ? "لا توجد خامات منشورة في هذا التصنيف." : "No published materials in this filter."}
        </div>
      ) : (
        <RevealStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filtered.map((mat, idx) => (
            <Reveal key={mat.id} staggerIndex={idx} variant="up" className="h-full">
              <TiltCard maxTilt={4} className="h-full">
                <div className="group rounded-3xl overflow-hidden bg-cream-dark/50 border border-gold/30 hover:border-gold shadow-lg hover:shadow-2xl transition-all duration-500 flex flex-col justify-between h-full">
                  <div>
                    <div className="relative aspect-[16/11] overflow-hidden">
                      <Image
                        src={mat.image}
                        alt={localize(mat.name)}
                        fill
                        className="object-cover group-hover:scale-110 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-espresso/80 via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity" />
                    </div>

                    <div className="p-6 space-y-3">
                      <h2 className="text-xl font-bold text-espresso group-hover:text-gold transition-colors">
                        {localize(mat.name)}
                      </h2>
                      <p className="text-xs text-taupe leading-relaxed">
                        {localize(mat.description)}
                      </p>

                      <div className="space-y-1.5 pt-2 border-t border-gold/15">
                        {mat.features.map((feat, fIdx) => (
                          <div key={fIdx} className="flex items-center gap-2 text-xs font-medium text-espresso">
                            <Check className="w-3.5 h-3.5 text-gold shrink-0" />
                            <span>{localize(feat)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="p-6 pt-0">
                    <Link
                      href={`/quote?door=${mat.id}`}
                      className="w-full py-2.5 rounded-xl bg-espresso text-cream text-xs font-bold flex items-center justify-center gap-2 hover:bg-gold hover:text-espresso transition-colors active:scale-95 shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-gold-light" />
                      <span>{language === "ar" ? "طلب معاينة لهذه الخامة" : "Request Swatch Survey"}</span>
                    </Link>
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </RevealStagger>
      )}
    </div>
  );
}
