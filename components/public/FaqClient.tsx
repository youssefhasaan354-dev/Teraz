"use client";

import React, { useState, useEffect } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useSiteSettings } from "@/components/public/SiteSettingsProvider";
import { getFAQs } from "@/lib/firebase/firestore-service";
import { FAQItem } from "@/lib/types";
import { Reveal, RevealStagger } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { Magnetic } from "@/components/motion/Magnetic";
import { LineDraw } from "@/components/motion/LineDraw";

export function FaqClient({ initialFAQs: serverFaqs }: { initialFAQs: FAQItem[] }) {
  const { language, localize } = useLanguage();
  const { settings } = useSiteSettings();
  const waDigits = (settings.contact.whatsapp || "201005423809").replace(/\D/g, "");
  const waMsg = localize(settings.whatsappMessages?.defaultMsg);
  const waUrl = waMsg
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMsg)}`
    : `https://wa.me/${waDigits}`;
  const [faqs, setFaqs] = useState<FAQItem[]>(serverFaqs);
  const [openId, setOpenId] = useState<string | null>(serverFaqs[0]?.id || null);

  useEffect(() => {
    setFaqs(serverFaqs);
  }, [serverFaqs]);

  useEffect(() => {
    getFAQs().then(setFaqs).catch(() => {});
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-5 max-w-2xl mx-auto">
        <Reveal variant="down" priority={true}>
          <span
            className={`text-xs font-bold text-gold block ${
              language === "en" ? "uppercase tracking-widest" : ""
            }`}
          >
            {language === "ar" ? "كل ما تود معرفته" : "Knowledge Base"}
          </span>
        </Reveal>
        <h1
          className={`page-display-h1 font-extrabold text-espresso ${
            language === "ar" ? "leading-[1.38]" : "leading-[1.15]"
          }`}
        >
          <SplitText
            priority={true}
            text={language === "ar" ? "الأسئلة الشائعة وإجاباتها" : "Frequently Asked Questions"}
          />
        </h1>
        <Reveal variant="up" delay={0.15}>
          <p className="prose-measure mx-auto text-sm sm:text-base text-taupe leading-relaxed">
            {language === "ar"
              ? "جمعنا لك هنا أهم الأسئلة حول نظام المقايسة، التوريد لكافة المحافظات، الضمانات، ونوعيات الأخشاب والألوميتال."
              : "Clear insights regarding on-site surveys, nationwide deliveries, 10-year warranties, and custom materials."}
          </p>
        </Reveal>
      </div>

      <div className="max-w-2xl mx-auto">
        <LineDraw variant="horizontal" className="w-full opacity-40" />
      </div>

      {faqs.length === 0 ? (
        <div className="py-12 text-center text-taupe text-sm rounded-3xl bg-cream-dark/40 border border-gold/20">
          {language === "ar" ? "لا توجد أسئلة شائعة منشورة حالياً." : "No FAQs published yet."}
        </div>
      ) : (
        <RevealStagger className="space-y-4">
          {faqs.map((f, idx) => {
            const isOpen = openId === f.id;
            return (
              <Reveal
                key={f.id}
                staggerIndex={idx}
                variant="up"
                className="rounded-2xl border border-gold/30 bg-cream-dark/50 overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenId(isOpen ? null : f.id)}
                  className="w-full p-5 text-start flex items-center justify-between gap-4"
                >
                  <span className="text-sm font-bold text-espresso">{localize(f.question)}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-gold shrink-0 transition-transform duration-300 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: [0.25, 1, 0.5, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-5 pt-1 text-xs text-taupe leading-relaxed border-t border-gold/15">
                        {localize(f.answer)}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Reveal>
            );
          })}
        </RevealStagger>
      )}

      <Reveal variant="clip">
        <div className="p-8 rounded-3xl bg-cream-dark/60 border border-gold/30 text-center space-y-4">
          <h3 className="text-lg font-bold text-espresso">
            {language === "ar" ? "لديك استفسار آخر لم تجده هنا؟" : "Have Another Question Not Listed Here?"}
          </h3>
          <p className="text-xs text-taupe max-w-md mx-auto">
            {language === "ar"
              ? "فريقنا متواجد 24/7 عبر واتساب ومستعد للإجابة عن أدق تفاصيل مساحتك."
              : "Our engineering consultants are on standby 24/7 on WhatsApp to assist you."}
          </p>
          <div className="pt-1 flex justify-center">
            <Magnetic strength={0.25}>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#25D366] text-white font-bold text-xs shadow-md hover:bg-green-600 transition-colors active:scale-95"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{language === "ar" ? "تحدث مع مهندس على واتساب" : "Chat on WhatsApp"}</span>
              </a>
            </Magnetic>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
