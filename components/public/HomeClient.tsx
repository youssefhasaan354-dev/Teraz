"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Sparkles,
  ShieldCheck,
  Ruler,
  Compass,
  Hammer,
  Truck,
  HeartHandshake,
  ChevronDown,
  MessageCircle,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useSiteSettings } from "@/components/public/SiteSettingsProvider";
import { ScrollSequenceManifest, PageSection, ConfiguratorOption, Category, Project, Testimonial, FAQItem, StatItem, ServiceItem } from "@/lib/types";
import { findSequenceBySlot } from "@/lib/initial-data";
import { ScrollVideoSection } from "@/components/motion/ScrollVideoSection";
import { PinnedStory } from "@/components/motion/PinnedStory";
import { HorizontalScroll } from "@/components/motion/HorizontalScroll";
import { BeforeAfter } from "@/components/motion/BeforeAfter";
import { Reveal, RevealStagger } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { Magnetic } from "@/components/motion/Magnetic";
import { Counter } from "@/components/motion/Counter";
import { Marquee } from "@/components/motion/Marquee";
import { Parallax } from "@/components/motion/Parallax";
import { LineDraw } from "@/components/motion/LineDraw";
import { ScrubTextHighlight } from "@/components/motion/ScrubTextHighlight";
import { TiltCard } from "@/components/motion/TiltCard";

// Code-split heavy interactive configurator with reserved height to prevent hydration CLS
const KitchenConfigurator = dynamic(
  () => import("@/components/public/KitchenConfigurator").then((mod) => mod.KitchenConfigurator),
  { loading: () => <div className="min-h-[620px]" /> }
);

const hasRemoteFirebase = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
);

export interface HomeClientProps {
  initialCategories: Category[];
  initialProjects: Project[];
  initialTestimonials: Testimonial[];
  initialFAQs: FAQItem[];
  initialStats: StatItem[];
  initialServices: ServiceItem[];
  initialSections: PageSection[];
  initialSequences: ScrollSequenceManifest[];
  initialConfiguratorOptions: ConfiguratorOption[];
}

export function HomeClient({
  initialCategories,
  initialProjects,
  initialTestimonials,
  initialFAQs,
  initialStats,
  initialServices,
  initialSections,
  initialSequences,
  initialConfiguratorOptions,
}: HomeClientProps) {
  const { language, localize } = useLanguage();
  const { settings } = useSiteSettings();
  const waDigits = (settings.contact.whatsapp || "201005423809").replace(/\D/g, "");
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initialTestimonials);
  const [faqs, setFaqs] = useState<FAQItem[]>(initialFAQs);
  const [stats, setStats] = useState<StatItem[]>(initialStats);
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [sections, setSections] = useState<PageSection[]>(initialSections);
  const [sequences, setSequences] = useState<ScrollSequenceManifest[]>(initialSequences);
  const [configuratorOptions, setConfiguratorOptions] = useState<ConfiguratorOption[]>(
    initialConfiguratorOptions
  );
  const [openFaq, setOpenFaq] = useState<string | null>(initialFAQs[0]?.id || "faq-1");
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  useEffect(() => {
    setCategories(initialCategories);
    setProjects(initialProjects);
    setTestimonials(initialTestimonials);
    setFaqs(initialFAQs);
    setStats(initialStats);
    setServices(initialServices);
    setSections(initialSections);
    setSequences(initialSequences);
    setConfiguratorOptions(initialConfiguratorOptions);
  }, [
    initialCategories,
    initialProjects,
    initialTestimonials,
    initialFAQs,
    initialStats,
    initialServices,
    initialSections,
    initialSequences,
    initialConfiguratorOptions,
  ]);

  const kitchenSeq = useMemo(
    () =>
      findSequenceBySlot(sequences, "kitchen-hero", "01") ||
      sequences.find((s) => s.assignedTo === "home_hero") ||
      sequences[0],
    [sequences]
  );
  const bedroomsSeq = useMemo(
    () => findSequenceBySlot(sequences, "bedrooms-luxury", "02"),
    [sequences]
  );
  const livingSeq = useMemo(
    () => findSequenceBySlot(sequences, "living-furniture", "03"),
    [sequences]
  );
  const aluminumSeq = useMemo(
    () => findSequenceBySlot(sequences, "aluminum-kitchens", "04"),
    [sequences]
  );
  const claddingSeq = useMemo(
    () => findSequenceBySlot(sequences, "cladding-woodwork", "05"),
    [sequences]
  );
  const officeSeq = useMemo(
    () => findSequenceBySlot(sequences, "office-executive", "06"),
    [sequences]
  );

  useEffect(() => {
    // Production uses server ISR + on-demand revalidation; only sync localStorage store in offline dev mode.
    if (hasRemoteFirebase) return;

    const syncIfChanged = <T,>(
      setter: React.Dispatch<React.SetStateAction<T>>,
      nextVal: T
    ) => {
      setter((prev) => {
        try {
          if (JSON.stringify(prev) === JSON.stringify(nextVal)) return prev;
        } catch {
          // ignore
        }
        return nextVal;
      });
    };

    const fetchLocalData = () => {
      import("@/lib/firebase/firestore-service")
        .then((fsSvc) => {
          fsSvc.getCategories().then((d) => syncIfChanged(setCategories, d)).catch(() => {});
          fsSvc.getProjects().then((d) => syncIfChanged(setProjects, d)).catch(() => {});
          fsSvc.getTestimonials().then((d) => syncIfChanged(setTestimonials, d)).catch(() => {});
          fsSvc.getFAQs().then((d) => syncIfChanged(setFaqs, d)).catch(() => {});
          fsSvc.getStats().then((d) => syncIfChanged(setStats, d)).catch(() => {});
          fsSvc.getServices().then((d) => syncIfChanged(setServices, d)).catch(() => {});
          fsSvc.getPageSections().then((d) => syncIfChanged(setSections, d)).catch(() => {});
          fsSvc.getScrollSequences().then((d) => syncIfChanged(setSequences, d)).catch(() => {});
          fsSvc.getConfiguratorOptions().then((d) => syncIfChanged(setConfiguratorOptions, d)).catch(() => {});
        })
        .catch(() => {});
    };

    const timer = setTimeout(fetchLocalData, 300);
    return () => clearTimeout(timer);
  }, []);

  const getSec = (type: PageSection["type"]) => sections.find((s) => s.type === type);
  const isSecVisible = (type: PageSection["type"]) => {
    const sec = getSec(type);
    return sec ? sec.visible !== false : true;
  };

  const heroSec = getSec("hero");
  const storySec = getSec("storytelling");
  const projectsSec = getSec("projects");
  const beforeAfterSec = getSec("before_after");
  const configuratorSec = getSec("configurator");
  const processSec = getSec("process");
  const statsSec = getSec("stats");
  const testimonialsSec = getSec("testimonials");
  const faqSec = getSec("faq");
  const ctaSec = getSec("cta");
  const featuresSec = getSec("features");

  const featuredProjects = useMemo(
    () => projects.filter((p) => p.featured !== false),
    [projects]
  );

  const orderedSectionTypes = useMemo(() => {
    const defaultOrder: PageSection["type"][] = [
      "hero",
      "features",
      "storytelling",
      "projects",
      "before_after",
      "configurator",
      "process",
      "stats",
      "testimonials",
      "faq",
      "cta",
    ];
    if (!sections || sections.length === 0) return defaultOrder;
    const sortedTypes = [...sections]
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((s) => s.type);
    const seen = new Set<PageSection["type"]>();
    const result: PageSection["type"][] = [];
    // Keep hero first for LCP framing, then honor CMS section order
    if (sortedTypes.includes("hero")) {
      seen.add("hero");
      result.push("hero");
    } else {
      seen.add("hero");
      result.push("hero");
    }
    for (const t of sortedTypes) {
      if (!seen.has(t)) {
        seen.add(t);
        result.push(t);
      }
    }
    for (const t of defaultOrder) {
      if (!seen.has(t)) {
        seen.add(t);
        result.push(t);
      }
    }
    return result;
  }, [sections]);

  const marqueeItems =
    language === "ar"
      ? [
          "مطابخ خشبية فاخرة",
          "مطابخ ألوميتال مودرن",
          "كلادينج وتجاليد جدران",
          "غرف نوم وموبيليا عصرية",
          "أثاث مكتبي وكراسي مريحة",
          "ضمان معتمد 10 سنوات",
          "توريد وتركيب لكافة المحافظات",
          "عِش الأناقة مع طراز",
        ]
      : [
          "Luxury Bespoke Kitchens",
          "Architectural Wall Cladding",
          "Contemporary Bedrooms & Furniture",
          "Executive Office Suites & Chairs",
          "10-Year Certified Warranty",
          "Delivery & Assembly Across Egypt",
          "Live in Elegance with TERAZ",
        ];

  const renderSectionBlock = (secType: PageSection["type"]) => {
    switch (secType) {
      case "hero":
        return (
          <React.Fragment key="sec-hero">
            {isSecVisible("hero") && kitchenSeq && (
              <section className="-mt-20">
                <ScrollVideoSection manifest={kitchenSeq} priority={true} />
              </section>
            )}
            <Marquee items={marqueeItems} speed={32} />
          </React.Fragment>
        );

      case "features":
        return (
          <React.Fragment key="sec-features">
            {isSecVisible("features") && (
              <section className="offscreen-section max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <span className={`text-xs font-bold text-gold block ${language === "en" ? "uppercase tracking-widest" : ""}`}>
                {(featuresSec?.data?.subheading && localize(featuresSec.data.subheading)) ||
                  (language === "ar" ? "فلسفة طِراز (TERAZ)" : "The TERAZ Philosophy")}
              </span>

              <ScrubTextHighlight
                text={
                  (featuresSec?.data?.heading && localize(featuresSec.data.heading)) ||
                  (language === "ar"
                    ? "الأناقة الهادئة ليست مجرد مظهر خارجي، بل هي دقة هندسية في كل مليمتر ومفصل وخامة طبيعية نختارها بعناية."
                    : "Quiet luxury is not an outward appearance; it is engineering precision in every millimeter, joint, and hand-selected natural finish.")
                }
                textClassName="text-2xl sm:text-3xl font-extrabold"
              />

              <LineDraw variant="horizontal" className="w-32 my-4" />

              <p className="text-sm sm:text-base text-taupe leading-relaxed">
                {(featuresSec?.data?.body && localize(featuresSec.data.body)) ||
                  (language === "ar"
                    ? "في طراز، نؤمن بأن المنزل المعاصر يستحق حلولاً تُفصّل بدقة هندسية لا تقبل المساومة. نعمل بدون معارض تقليدية باهظة لنوفر لك أعلى خامات الأخشاب الطبيعية المعالجة، الألومنيوم التركي الثقيل، ومفصلات بلوم (Blum) النمساوية بتكلفة تصنيع عادلة ومباشرة."
                    : "At TERAZ, we champion custom architectural living. Operating direct-from-workshop allows us to channel maximum investment into premium hardwoods, Turkish aluminum, and Austrian Blum hardware without inflated retail overheads.")}
              </p>

              <RevealStagger className="grid grid-cols-2 gap-4 pt-2">
                <Reveal variant="up" staggerIndex={0}>
                  <div className="p-4 rounded-2xl bg-cream-dark/60 border border-gold/20 hover:border-gold/50 transition-colors">
                    <span className="text-2xl font-bold text-gold block">100%</span>
                    <span className="text-xs text-espresso font-semibold block mt-1">
                      {language === "ar" ? "مقاومة للمياه والرطوبة" : "Moisture & Water Proof"}
                    </span>
                    <span className="text-[11px] text-taupe block mt-0.5">
                      {language === "ar" ? "شاسيهات معالجة للبيئة المصرية" : "Engineered for climate resilience"}
                    </span>
                  </div>
                </Reveal>

                <Reveal variant="up" staggerIndex={1}>
                  <div className="p-4 rounded-2xl bg-cream-dark/60 border border-gold/20 hover:border-gold/50 transition-colors">
                    <span className="text-2xl font-bold text-gold block">Blum</span>
                    <span className="text-xs text-espresso font-semibold block mt-1">
                      {language === "ar" ? "مفصلات نمساوية أصلية" : "Austrian Soft-Close"}
                    </span>
                    <span className="text-[11px] text-taupe block mt-0.5">
                      {language === "ar" ? "سلاسة إغلاق مدى الحياة" : "Lifetime smooth closure"}
                    </span>
                  </div>
                </Reveal>
              </RevealStagger>
            </div>

            <Reveal variant="clip" className="lg:col-span-6 relative aspect-[4/3] rounded-3xl overflow-hidden border border-gold/30 shadow-2xl">
              <Parallax speed={0.15} className="w-full h-[120%] -top-[10%]">
                <Image
                  src={
                    featuresSec?.data?.mediaUrl ||
                    heroSec?.data?.mediaUrl ||
                    "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80"
                  }
                  alt="TERAZ Bespoke Interior Craft"
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 100vw, 600px"
                  className="object-cover"
                />
              </Parallax>
              <div className="absolute inset-0 bg-gradient-to-t from-espresso/70 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-6 right-6 left-6 text-cream text-xs flex justify-between items-center pointer-events-none">
                <span className="font-semibold tracking-wide">
                  {language === "ar" ? "توريد مباشر من الورشة إلى موقعك" : "Direct Turnkey Delivery"}
                </span>
                <span className="text-gold font-bold">TERAZ Craftsmanship</span>
              </div>
            </Reveal>
          </div>
        </section>
            )}
            <div className="max-w-4xl mx-auto px-4">
              <LineDraw variant="arc" className="w-full h-8 opacity-60" />
            </div>
            {bedroomsSeq && (
              <section className="relative">
                <ScrollVideoSection manifest={bedroomsSeq} />
              </section>
            )}
          </React.Fragment>
        );

      case "storytelling":
        return (
          <React.Fragment key="sec-storytelling">
            {isSecVisible("storytelling") && categories.length > 0 && (
              <section className="relative">
                <PinnedStory categories={categories} sectionData={storySec?.data} />
              </section>
            )}
            <div className="max-w-4xl mx-auto px-4">
              <LineDraw variant="horizontal" className="w-full opacity-40" />
            </div>
          </React.Fragment>
        );

      case "projects":
        return (
          <React.Fragment key="sec-projects">
            {isSecVisible("projects") && featuredProjects.length > 0 && (
              <section className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8">
                <HorizontalScroll projects={featuredProjects} sectionData={projectsSec?.data} />
              </section>
            )}
            {livingSeq && (
              <section className="relative">
                <ScrollVideoSection manifest={livingSeq} />
              </section>
            )}
          </React.Fragment>
        );

      case "before_after":
        return (
          <React.Fragment key="sec-before-after">
            {isSecVisible("before_after") && (
              <section className="offscreen-section max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-8">
            <span className={`text-xs font-bold text-gold ${language === "en" ? "uppercase tracking-widest" : ""}`}>
              {(beforeAfterSec?.data?.subheading && localize(beforeAfterSec.data.subheading)) ||
                (language === "ar" ? "المقارنة الحية" : "Visual Transformation")}
            </span>
            <h2 className="text-3xl font-bold text-espresso">
              {(beforeAfterSec?.data?.heading && localize(beforeAfterSec.data.heading)) ||
                (language === "ar" ? "شاهد الفارق الملموس قبل وبعد التنفيذ" : "Compare Before & After Installation")}
            </h2>
            <p className="text-sm text-taupe max-w-xl mx-auto">
              {(beforeAfterSec?.data?.body && localize(beforeAfterSec.data.body)) ||
                (language === "ar"
                  ? "اسحب المؤشر لترى كيف حوّل مهندسو طراز مطبخ قديم إلى تحفة عصرية متكاملة بوحدات أرو وكوارتز كالاكاتا."
                  : "Drag the slider to witness how our design engineering revived an outdated kitchen space.")}
            </p>
          </div>

          <Reveal variant="clip">
            <BeforeAfter
              beforeImage="https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80"
              afterImage={
                beforeAfterSec?.data?.mediaUrl ||
                "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
              }
              caption={
                language === "ar"
                  ? "مشروع فيلا التجمع الخامس — تجديد شامل للمطبخ وتجاليد الجدران"
                  : "New Cairo Villa Project — Comprehensive Kitchen & Wall Cladding Renovation"
              }
            />
          </Reveal>
        </section>
            )}
            {aluminumSeq && (
              <section className="relative">
                <ScrollVideoSection manifest={aluminumSeq} />
              </section>
            )}
          </React.Fragment>
        );

      case "configurator":
        return (
          <React.Fragment key="sec-configurator">
            {isSecVisible("configurator") && (
              <section className="offscreen-section max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3 mb-10">
            <span className={`text-xs font-bold text-gold ${language === "en" ? "uppercase tracking-widest" : ""}`}>
              {(configuratorSec?.data?.subheading && localize(configuratorSec.data.subheading)) ||
                (language === "ar" ? "المحاكي التفاعلي الذكي" : "Interactive Studio")}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-espresso">
              {(configuratorSec?.data?.heading && localize(configuratorSec.data.heading)) ||
                (language === "ar" ? "صمّم مطبخك وشاهد نتيجتك التقديرية فورًا" : "Customize Your Bespoke Kitchen Live")}
            </h2>
            <p className="text-sm text-taupe max-w-xl mx-auto">
              {(configuratorSec?.data?.body && localize(configuratorSec.data.body)) ||
                (language === "ar"
                  ? "اختر شكل التوزيع، نوع الدرف، الكوارتز أو الجرانيت، والمقابض واطلب تسعيرًا مباشرًا بنقرة واحدة."
                  : "Select layout, door materials, countertops, and handles to visualize and request an instant tailored quote.")}
            </p>
          </div>

          <KitchenConfigurator initialOptions={configuratorOptions} />
        </section>
            )}
            {claddingSeq && (
              <section className="relative">
                <ScrollVideoSection manifest={claddingSeq} />
              </section>
            )}
          </React.Fragment>
        );

      case "process":
        return (
          <React.Fragment key="sec-process">
            {isSecVisible("process") && (
              <section className="offscreen-section max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center space-y-3 mb-12">
                  <span className={`text-xs font-bold text-gold ${language === "en" ? "uppercase tracking-widest" : ""}`}>
                    {(processSec?.data?.subheading && localize(processSec.data.subheading)) ||
                      (language === "ar" ? "خطوات العمل المنظمة" : "Our Seamless Workflow")}
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-bold text-espresso">
                    {(processSec?.data?.heading && localize(processSec.data.heading)) ||
                      (language === "ar" ? "من الفكرة إلى التسليم بأعلى معايير الإتقان" : "From Concept to Turnkey Handover")}
                  </h2>
                  <p className="text-sm text-taupe max-w-xl mx-auto">
                    {(processSec?.data?.body && localize(processSec.data.body)) ||
                      (language === "ar"
                        ? "خطوات مدروسة تضمن لك دقة المقاسات وجمال التنفيذ بدون مفاجآت."
                        : "A transparent six-stage engineering journey ensuring precision, punctuality, and excellence.")}
                  </p>
                </div>

          <RevealStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 relative">
            {[
              {
                step: "01",
                icon: HeartHandshake,
                title: { ar: "استشارة وتحديد الرؤية", en: "Consultation & Vision" },
                desc: {
                  ar: "نتواصل معك عبر واتساب أو الهاتف لمناقشة رغباتك والمساحة ونوعية الأثاث أو المطبخ المفضل.",
                  en: "We review your design aspirations, floorplans, and functional kitchen/furniture needs via phone or WhatsApp.",
                },
              },
              {
                step: "02",
                icon: Ruler,
                title: { ar: "رفع المقاسات الهندسية بالليزر", en: "Laser Spatial Survey" },
                desc: {
                  ar: "ينتقل مهندسنا المتخصص إلى موقعك لرفع أدق أبعاد المكان واختبار زوايا الجدران ومسارات السباكة والكهرباء.",
                  en: "Our engineer conducts precision laser measurements on-site, surveying MEP pathways and wall angles.",
                },
              },
              {
                step: "03",
                icon: Compass,
                title: { ar: "تصميم ثلاثي الأبعاد (3D)", en: "3D Photorealistic Design" },
                desc: {
                  ar: "نقدم لك مخططات واقعية ثلاثية الأبعاد لتشاهد مطبخك أو أثاثك بكافة تفاصيل الخامات والألوان قبل التصنيع.",
                  en: "We generate full photorealistic 3D renders illustrating exact finishes, lighting, and countertop grains.",
                },
              },
              {
                step: "04",
                icon: Hammer,
                title: { ar: "التصنيع بماكينات CNC الحديثة", en: "Precision CNC Manufacture" },
                desc: {
                  ar: "يتم تقطيع وتجميع الشاسيهات في ورشنا بأحدث ماكينات القص الأوتوماتيكية مع عزل الحواف بمواد مقاومة للمياه.",
                  en: "Carving, milling, and edge-banding in our facilities utilizing computerized CNC machinery and waterproof seals.",
                },
              },
              {
                step: "05",
                icon: Truck,
                title: { ar: "التوريد والتركيب المحترف", en: "White-Glove Installation" },
                desc: {
                  ar: "فريق تركيب مدرب يتولى تثبيت الوحدات ومحاذاة الأبواب بدقة متناهية وتنظيف الموقع بعد الانتهاء.",
                  en: "Our specialized assembly technicians install, calibrate hinges, align doors, and clean the space meticulously.",
                },
              },
              {
                step: "06",
                icon: ShieldCheck,
                title: { ar: "شهادة الضمان وخدمة ما بعد البيع", en: "Warranty & Support" },
                desc: {
                  ar: "تسليم رسمي مع شهادة ضمان معتمدة تصل إلى 10 سنوات، مع دعم دوري سريع لأي استفسار.",
                  en: "Official handover accompanied by a certified 10-year warranty certificate and ongoing customer care.",
                },
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={idx} staggerIndex={idx} variant="up" className="h-full">
                  <TiltCard maxTilt={4} className="h-full">
                    <div className="p-6 rounded-2xl bg-cream-dark/50 border border-gold/25 hover:border-gold transition-all duration-300 relative group flex flex-col justify-between h-full">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-2xl font-serif font-bold text-gold/60 group-hover:text-gold transition-colors">
                            {item.step}
                          </span>
                          <div className="w-10 h-10 rounded-xl bg-gold/15 text-gold flex items-center justify-center">
                            <Icon className="w-5 h-5" />
                          </div>
                        </div>
                        <h3 className="text-base font-bold text-espresso">{localize(item.title)}</h3>
                        <p className="text-xs text-taupe leading-relaxed">{localize(item.desc)}</p>
                      </div>
                    </div>
                  </TiltCard>
                </Reveal>
              );
            })}
          </RevealStagger>
        </section>
            )}
            {officeSeq && (
              <section className="relative">
                <ScrollVideoSection manifest={officeSeq} />
              </section>
            )}
          </React.Fragment>
        );

      case "stats":
        return isSecVisible("stats") && settings.features?.showStats !== false && stats.length > 0 ? (
          <section key="sec-stats" className="bg-espresso text-cream py-16 border-y border-gold/30 relative overflow-hidden">
            <h2 className="sr-only">
              {(statsSec?.data?.heading && localize(statsSec.data.heading)) ||
                (language === "ar" ? "أرقام وإنجازات طراز" : "Key Milestones & Numbers")}
            </h2>
            <div className="absolute inset-0 bg-gold/5 pointer-events-none" />
            <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                {stats.map((s) => (
                  <div key={s.id} className="space-y-2">
                    <div className="text-4xl sm:text-5xl font-bold font-serif text-gold-light">
                      <Counter to={s.value} suffix={s.suffix} />
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-cream">{localize(s.label)}</h3>
                    {s.description && (
                      <p className="text-xs text-cream/85 max-w-[200px] mx-auto leading-relaxed">
                        {localize(s.description)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : null;

      case "testimonials":
        return isSecVisible("testimonials") && settings.features?.showTestimonials !== false && testimonials.length > 0 ? (
          <section key="sec-testimonials" className="offscreen-section max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-12">
              <div className="text-center sm:text-start space-y-2">
                <span className={`text-xs font-bold text-gold ${language === "en" ? "uppercase tracking-widest" : ""}`}>
                  {(testimonialsSec?.data?.subheading && localize(testimonialsSec.data.subheading)) ||
                    (language === "ar" ? "شهادات نعتز بها" : "Client Voices")}
                </span>
                <h2 className="text-3xl font-bold text-espresso">
                  {(testimonialsSec?.data?.heading && localize(testimonialsSec.data.heading)) ||
                    (language === "ar" ? "ماذا يقول عملاؤنا عن تجربتهم مع طراز؟" : "Trusted by Discerning Homeowners & Designers")}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    setActiveTestimonial((prev) => (prev > 0 ? prev - 1 : testimonials.length - 1))
                  }
                  aria-label={language === "ar" ? "الشهادة السابقة" : "Previous Testimonial"}
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-gold/40 flex items-center justify-center text-espresso hover:bg-gold hover:text-white transition-all shadow-sm active:scale-95"
                >
                  {language === "ar" ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                </button>
                <button
                  onClick={() =>
                    setActiveTestimonial((prev) => (prev < testimonials.length - 1 ? prev + 1 : 0))
                  }
                  aria-label={language === "ar" ? "الشهادة التالية" : "Next Testimonial"}
                  className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-gold/40 flex items-center justify-center text-espresso hover:bg-gold hover:text-white transition-all shadow-sm active:scale-95"
                >
                  {language === "ar" ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <RevealStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {testimonials.map((t, idx) => {
                const safeRating = Math.max(1, Math.min(5, Math.round(Number(t.rating) || 5)));
                return (
                  <Reveal key={t.id} staggerIndex={idx} variant="up" className="h-full">
                    <TiltCard maxTilt={4} className="h-full">
                      <div
                        className={`p-6 rounded-2xl bg-cream-dark/60 border transition-all duration-300 flex flex-col justify-between space-y-4 h-full ${
                          idx === activeTestimonial
                            ? "border-gold shadow-xl scale-[1.02]"
                            : "border-gold/25 hover:border-gold"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="flex text-gold text-sm"
                              aria-label={`${safeRating} out of 5 stars`}
                            >
                              {"★".repeat(safeRating)}
                            </div>
                            {t.verified && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold/15 border border-gold/30 text-[10px] font-bold text-espresso shrink-0">
                                <ShieldCheck className="w-3 h-3 text-gold" />
                                <span>{language === "ar" ? "عميل موثق" : "Verified"}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-espresso/90 leading-relaxed italic">
                            &ldquo;{localize(t.content)}&rdquo;
                          </p>
                        </div>

                        <div className="pt-3 border-t border-gold/15 flex items-center gap-3">
                          {t.avatar && (
                            <div className="relative w-10 h-10 rounded-full overflow-hidden border border-gold/40 shrink-0 bg-espresso/10">
                              <Image
                                src={t.avatar}
                                alt={localize(t.name)}
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="text-xs font-bold text-espresso truncate">{localize(t.name)}</h3>
                            <span className="text-[11px] text-taupe block truncate">{localize(t.roleLocation)}</span>
                          </div>
                        </div>
                      </div>
                    </TiltCard>
                  </Reveal>
                );
              })}
            </RevealStagger>
          </section>
        ) : null;

      case "faq":
        return isSecVisible("faq") && faqs.length > 0 ? (
          <section key="sec-faq" className="offscreen-section max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center space-y-3 mb-10">
              <span className={`text-xs font-bold text-gold ${language === "en" ? "uppercase tracking-widest" : ""}`}>
                {(faqSec?.data?.subheading && localize(faqSec.data.subheading)) ||
                  (language === "ar" ? "الأسئلة الشائعة" : "Frequently Asked Questions")}
              </span>
              <h2 className="text-3xl font-bold text-espresso">
                {(faqSec?.data?.heading && localize(faqSec.data.heading)) ||
                  (language === "ar" ? "إجابات واضحة لكل ما يدور بذهنك" : "Everything You Need to Know")}
              </h2>
              {faqSec?.data?.body && localize(faqSec.data.body) && (
                <p className="text-sm text-taupe max-w-xl mx-auto">{localize(faqSec.data.body)}</p>
              )}
            </div>

          <RevealStagger className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === faq.id;
              return (
                <Reveal
                  key={faq.id}
                  staggerIndex={idx}
                  variant="up"
                  className="rounded-2xl border border-gold/25 bg-cream-dark/50 overflow-hidden transition-colors"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                    className="w-full p-5 text-start flex items-center justify-between gap-4"
                  >
                    <h3 className="text-sm font-bold text-espresso">{localize(faq.question)}</h3>
                    <ChevronDown
                      className={`w-4 h-4 text-gold shrink-0 transition-transform duration-300 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs text-taupe leading-relaxed border-t border-gold/15">
                      {localize(faq.answer)}
                    </div>
                  )}
                </Reveal>
              );
            })}
          </RevealStagger>
        </section>
        ) : null;

      case "cta":
        return isSecVisible("cta") ? (
          <section key="sec-cta" className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <Reveal
            variant="clip"
            className="relative rounded-3xl overflow-hidden bg-espresso text-cream p-8 sm:p-14 lg:p-16 border border-gold/40 shadow-2xl text-center space-y-6"
          >
            <div className="absolute inset-0 z-0">
              <Parallax speed={0.2} className="w-full h-[120%] -top-[10%]">
                <Image
                  src={
                    ctaSec?.data?.mediaUrl ||
                    "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1600&q=80"
                  }
                  alt="Kitchen Interior"
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 100vw, 800px"
                  className="object-cover opacity-20"
                />
              </Parallax>
              <div className="absolute inset-0 bg-gradient-to-r from-espresso via-espresso/90 to-espresso" />
            </div>

            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <span className={`text-xs font-bold text-gold-light inline-block ${language === "en" ? "uppercase tracking-widest" : ""}`}>
                {(ctaSec?.data?.subheading && localize(ctaSec.data.subheading)) ||
                  (language === "ar" ? "ابدأ اليوم • عِش الأناقة" : "Begin Today • Live in Elegance")}
              </span>

              <h2 className={`page-display-h1 font-extrabold text-cream ${language === "ar" ? "leading-[1.35]" : "leading-[1.15]"}`}>
                <SplitText
                  text={
                    (ctaSec?.data?.heading && localize(ctaSec.data.heading)) ||
                    (language === "ar"
                      ? "جاهز لتحويل منزلك إلى مساحة تفيض بالفخامة؟"
                      : "Ready to Transform Your Living Space?")
                  }
                />
              </h2>

              <p className="prose-measure mx-auto text-sm sm:text-base text-cream/85">
                {(ctaSec?.data?.body && localize(ctaSec.data.body)) ||
                  (language === "ar"
                    ? "تواصل مع مهندسينا الآن لطلب المعاينة المجانية، رفع المقاسات الهندسية، والحصول على عرض سعر مفصل."
                    : "Connect with our engineering team now for a free spatial survey, consultation, and tailored estimate.")}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <Magnetic strength={0.3}>
                  <Link
                    href={ctaSec?.data?.ctaLink || "/quote"}
                    className="px-8 py-3.5 rounded-full bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all flex items-center gap-2 shadow-xl pulse-gold active:scale-95"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {(ctaSec?.data?.ctaText && localize(ctaSec.data.ctaText)) ||
                        (language === "ar" ? "طلب عرض سعر ومقايسة مجانية" : "Request a Quote & Survey")}
                    </span>
                  </Link>
                </Magnetic>

                <Magnetic strength={0.3}>
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-6 py-3.5 rounded-full bg-[#25D366] text-white font-bold text-xs flex items-center gap-2 hover:bg-green-600 transition-colors shadow-lg active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{language === "ar" ? "محادثة فورية على واتساب" : "Chat on WhatsApp"}</span>
                  </a>
                </Magnetic>
              </div>
            </div>
          </Reveal>
        </section>
        ) : null;

      default:
        return null;
    }
  };

  return (
    <div className="space-y-24 sm:space-y-36">
      {orderedSectionTypes.map((secType) => renderSectionBlock(secType))}
    </div>
  );
}
