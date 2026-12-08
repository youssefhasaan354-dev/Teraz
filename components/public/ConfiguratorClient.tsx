"use client";

import React from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { KitchenConfigurator } from "@/components/public/KitchenConfigurator";
import { Reveal } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { LineDraw } from "@/components/motion/LineDraw";
import type { ConfiguratorOption } from "@/lib/types";

export function ConfiguratorClient({
  initialOptions,
}: {
  initialOptions: ConfiguratorOption[];
}) {
  const { language } = useLanguage();

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-5 max-w-3xl mx-auto">
        <Reveal variant="down" priority={true}>
          <span
            className={`text-xs font-bold text-gold block ${
              language === "en" ? "uppercase tracking-widest" : ""
            }`}
          >
            {language === "ar" ? "أداة المحاكاة الهندسية" : "3D Customizer Studio"}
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
                ? "صمّم مطبخ أحلامك بلمستك الخاصة"
                : "Configure Your Bespoke Kitchen Live"
            }
          />
        </h1>
        <Reveal variant="up" delay={0.15}>
          <p className="prose-measure mx-auto text-sm sm:text-base text-taupe leading-relaxed">
            {language === "ar"
              ? "جرّب توافق خامات الأخشاب والبولي لاك مع أسطح الكوارتز والمقابض في بيئة تفاعلية، ثم أرسل اختيارك لمهندسينا للحصول على مقايسة وعرض سعر فوري."
              : "Experiment with cabinetry finishes, quartz countertops, and hardware options in an interactive environment, then submit your spec for an immediate tailored quote."}
          </p>
        </Reveal>
      </div>

      <div className="max-w-4xl mx-auto">
        <LineDraw variant="arc" className="w-full h-8 opacity-50" />
      </div>

      <Reveal variant="clip">
        <KitchenConfigurator initialOptions={initialOptions} />
      </Reveal>
    </div>
  );
}
