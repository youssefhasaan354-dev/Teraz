"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
  Ruler,
  Compass,
  Hammer,
  Truck,
  HeartHandshake,
  ChevronDown,
  Phone,
  MessageCircle,
  Award,
  Layers,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  getCategories,
  getProjects,
  getTestimonials,
  getFAQs,
  getStats,
  getServices,
} from "@/lib/firebase/firestore-service";
import {
  initialCategories,
  initialProjects,
  initialTestimonials,
  initialFAQs,
  initialStats,
  initialServices,
} from "@/lib/initial-data";
import {
  Category,
  Project,
  Testimonial,
  FAQItem,
  StatItem,
  ServiceItem,
} from "@/lib/types";
import { Reveal, RevealStagger } from "@/components/motion/Reveal";
import { SplitText } from "@/components/motion/SplitText";
import { Magnetic } from "@/components/motion/Magnetic";
import { Counter } from "@/components/motion/Counter";
import { Marquee } from "@/components/motion/Marquee";
import { Parallax } from "@/components/motion/Parallax";
import { LineDraw } from "@/components/motion/LineDraw";
import { ScrubTextHighlight } from "@/components/motion/ScrubTextHighlight";
import { TiltCard } from "@/components/motion/TiltCard";

// Dynamic-import heavy below-the-fold components to reduce initial JS execution and boost LCP
const PinnedStory = dynamic(
  () => import("@/components/motion/PinnedStory").then((mod) => mod.PinnedStory),
  { ssr: false, loading: () => <div className="min-h-[40vh]" /> }
);
const HorizontalScroll = dynamic(
  () => import("@/components/motion/HorizontalScroll").then((mod) => mod.HorizontalScroll),
  { ssr: false, loading: () => <div className="min-h-[30vh]" /> }
);
const BeforeAfter = dynamic(
  () => import("@/components/motion/BeforeAfter").then((mod) => mod.BeforeAfter),
  { ssr: false, loading: () => <div className="min-h-[30vh]" /> }
);
const KitchenConfigurator = dynamic(
  () => import("@/components/public/KitchenConfigurator").then((mod) => mod.KitchenConfigurator),
  { ssr: false, loading: () => <div className="min-h-[30vh]" /> }
);

export default function HomePage() {
  const { language, localize } = useLanguage();
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(initialTestimonials);
  const [faqs, setFaqs] = useState<FAQItem[]>(initialFAQs);
  const [stats, setStats] = useState<StatItem[]>(initialStats);
  const [services, setServices] = useState<ServiceItem[]>(initialServices);
  const [openFaq, setOpenFaq] = useState<string | null>("faq-1");
  const [activeTestimonial, setActiveTestimonial] = useState(0);

  useEffect(() => {
    const fetchRemoteData = () => {
      getCategories().then((res) => { if (res && res.length > 0) setCategories(res); });
      getProjects().then((res) => { if (res && res.length > 0) setProjects(res); });
      getTestimonials().then((res) => { if (res && res.length > 0) setTestimonials(res); });
      getFAQs().then((res) => { if (res && res.length > 0) setFaqs(res); });
      getStats().then((res) => { if (res && res.length > 0) setStats(res); });
      getServices().then((res) => { if (res && res.length > 0) setServices(res); });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const handle = (window as any).requestIdleCallback(fetchRemoteData, { timeout: 2000 });
      return () => (window as any).cancelIdleCallback(handle);
    } else {
      const timer = setTimeout(fetchRemoteData, 600);
      return () => clearTimeout(timer);
    }
  }, []);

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

  return (
    <div className="space-y-24 sm:space-y-36">
      {/* ============================================================ */}
      {/* 1. CINEMATIC HERO SECTION                                    */}
      {/* ============================================================ */}
      <section className="relative min-h-[95vh] flex items-center justify-center overflow-hidden bg-espresso text-cream -mt-20 pt-24 pb-16">
        {/* Luxury Architectural Background Layer */}
        <div className="absolute inset-0 z-0 pointer-events-none">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(179,139,84,0.18),rgba(28,21,18,0.98))]" />
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-gold/10 rounded-full blur-[140px]" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#b38b540a_1px,transparent_1px),linear-gradient(to_bottom,#b38b540a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          {/* Eyebrow Pill: Priority for LCP */}
          <Reveal variant="down" priority={true}>
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-gold/15 text-gold-light border border-gold/40 backdrop-blur-md shadow-lg">
              <Sparkles className="w-4 h-4 text-gold md:animate-spin-slow" />
              <span className="text-xs font-bold tracking-widest uppercase">
                {language === "ar" ? "حرفية استثنائية • لمسات فندقية هادئة" : "Bespoke Egyptian Craftsmanship • Quiet Luxury"}
              </span>
            </div>
          </Reveal>

          {/* Headline with High-Contrast Typography: Priority for LCP */}
          <div className="space-y-2">
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-cream leading-[1.15]">
              <SplitText
                priority={true}
                text={language === "ar" ? "حيث يلتقي الإبداع" : "Where Artistry Meets"}
                className="block text-cream"
              />
              <span className="text-gold-gradient font-serif italic block mt-1">
                {language === "ar" ? "بفخامة التفاصيل الخالدة" : "Architectural Precision"}
              </span>
            </h1>
          </div>

          {/* Subtitle */}
          <Reveal variant="up" priority={true}>
            <p className="max-w-2xl mx-auto text-base sm:text-lg text-cream/80 font-normal leading-relaxed">
              {language === "ar"
                ? "نبتكر لك مطابخ عصرية، تجاليد كلادينج فاخرة، وقطع موبيليا تُصنع خصيصًا لتعكس ذوقك الرفيع بجودة متوارثة تدوم لأجيال."
                : "Tailor-made kitchens, architectural wall claddings, and statement furniture crafted to elevate your living and workspaces across Egypt."}
            </p>
          </Reveal>

          {/* Magnetic CTA Buttons */}
          <Reveal variant="up" priority={true}>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
              <Magnetic strength={0.25}>
                <Link
                  href="/quote"
                  className="px-8 py-4 rounded-full bg-gold text-espresso font-bold text-sm tracking-wide shadow-2xl hover:bg-gold-light transition-all flex items-center gap-2.5 pulse-gold active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-espresso" />
                  <span>{language === "ar" ? "اطلب استشارة وتصميم مجاني" : "Request Free Consultation & Quote"}</span>
                </Link>
              </Magnetic>

              <Magnetic strength={0.25}>
                <Link
                  href="/projects"
                  className="px-8 py-4 rounded-full bg-cream/10 text-cream font-semibold text-sm hover:bg-cream/20 border border-gold/40 transition-all flex items-center gap-2 backdrop-blur-sm active:scale-95"
                >
                  <span>{language === "ar" ? "استكشف أحدث أعمالنا" : "Explore Portfolio"}</span>
                  <span>{language === "ar" ? "←" : "→"}</span>
                </Link>
              </Magnetic>
            </div>
          </Reveal>

          {/* Trust Badges */}
          <Reveal variant="fade" delay={0.35}>
            <div className="pt-8 flex flex-wrap justify-center items-center gap-6 sm:gap-10 text-xs text-cream/70 border-t border-gold/20 max-w-2xl mx-auto">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-gold" />
                {language === "ar" ? "ضمان 10 سنوات معتمد" : "10-Year Certified Warranty"}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-gold" />
                {language === "ar" ? "توريد وتركيب لكافة المحافظات" : "Nationwide Delivery & Assembly"}
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-gold" />
                {language === "ar" ? "متاحون 24/7 أونلاين" : "Available 24/7 Online"}
              </span>
            </div>
          </Reveal>

          {/* Pulsing Scroll Cue Indicator */}
          <div className="pt-4 flex justify-center">
            <div className="w-6 h-10 rounded-full border-2 border-gold/40 flex items-start justify-center p-1.5">
              <div className="w-1.5 h-2.5 rounded-full bg-gold md:animate-bounce" />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. INFINITE MARQUEE STRIP                                    */}
      {/* ============================================================ */}
      <Marquee items={marqueeItems} speed={32} />

      {/* ============================================================ */}
      {/* 3. BRAND EDITORIAL INTRO & CRAFTSMANSHIP (SCRUB HIGHLIGHT)   */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs font-bold text-gold uppercase tracking-widest block">
              {language === "ar" ? "فلسفة طِراز (TERAZ)" : "The TERAZ Philosophy"}
            </span>

            {/* Scrubbed Text Highlight */}
            <ScrubTextHighlight
              text={
                language === "ar"
                  ? "الأناقة الهادئة ليست مجرد مظهر خارجي، بل هي دقة هندسية في كل مليمتر ومفصل وخامة طبيعية نختارها بعناية."
                  : "Quiet luxury is not an outward appearance; it is engineering precision in every millimeter, joint, and hand-selected natural finish."
              }
              textClassName="text-2xl sm:text-3xl font-extrabold"
            />

            <LineDraw variant="horizontal" className="w-32 my-4" />

            <p className="text-sm sm:text-base text-taupe leading-relaxed">
              {language === "ar"
                ? "في طراز، نؤمن بأن المنزل المعاصر يستحق حلولاً تُفصّل بدقة هندسية لا تقبل المساومة. نعمل بدون معارض تقليدية باهظة لنوفر لك أعلى خامات الأخشاب الطبيعية المعالجة، الألومنيوم التركي الثقيل، ومفصلات بلوم (Blum) النمساوية بتكلفة تصنيع عادلة ومباشرة."
                : "At TERAZ, we champion custom architectural living. Operating direct-from-workshop allows us to channel maximum investment into premium hardwoods, Turkish aluminum, and Austrian Blum hardware without inflated retail overheads."}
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
                src="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80"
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

      {/* Section Divider */}
      <div className="max-w-4xl mx-auto px-4">
        <LineDraw variant="arc" className="w-full h-8 opacity-60" />
      </div>

      {/* ============================================================ */}
      {/* 4. PINNED STORYTELLING CATEGORIES                            */}
      {/* ============================================================ */}
      <section className="relative">
        <PinnedStory categories={categories} />
      </section>

      {/* Section Divider */}
      <div className="max-w-4xl mx-auto px-4">
        <LineDraw variant="horizontal" className="w-full opacity-40" />
      </div>

      {/* ============================================================ */}
      {/* 5. FEATURED PROJECTS (HORIZONTAL SCROLL)                     */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <HorizontalScroll projects={projects} />
      </section>

      {/* ============================================================ */}
      {/* 6. BEFORE & AFTER TRANSFORMATION HIGHLIGHT                   */}
      {/* ============================================================ */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-8">
          <span className="text-xs font-bold text-gold uppercase tracking-widest">
            {language === "ar" ? "المقارنة الحية" : "Visual Transformation"}
          </span>
          <h2 className="text-3xl font-bold text-espresso">
            {language === "ar" ? "شاهد الفارق الملموس قبل وبعد التنفيذ" : "Compare Before & After Installation"}
          </h2>
          <p className="text-sm text-taupe max-w-xl mx-auto">
            {language === "ar"
              ? "اسحب المؤشر لترى كيف حوّل مهندسو طراز مطبخ قديم إلى تحفة عصرية متكاملة بوحدات أرو وكوارتز كالاكاتا."
              : "Drag the slider to witness how our design engineering revived an outdated kitchen space."}
          </p>
        </div>

        <Reveal variant="clip">
          <BeforeAfter
            beforeImage="https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1200&q=80"
            afterImage="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80"
            caption={
              language === "ar"
                ? "مشروع فيلا التجمع الخامس — تجديد شامل للمطبخ وتجاليد الجدران"
                : "New Cairo Villa Project — Comprehensive Kitchen & Wall Cladding Renovation"
            }
          />
        </Reveal>
      </section>

      {/* ============================================================ */}
      {/* 7. INTERACTIVE KITCHEN CONFIGURATOR                          */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-10">
          <span className="text-xs font-bold text-gold uppercase tracking-widest">
            {language === "ar" ? "المحاكي التفاعلي الذكي" : "Interactive Studio"}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-espresso">
            {language === "ar" ? "صمّم مطبخك وشاهد نتيجتك التقديرية فورًا" : "Customize Your Bespoke Kitchen Live"}
          </h2>
          <p className="text-sm text-taupe max-w-xl mx-auto">
            {language === "ar"
              ? "اختر شكل التوزيع، نوع الدرف، الكوارتز أو الجرانيت، والمقابض واطلب تسعيرًا مباشرًا بنقرة واحدة."
              : "Select layout, door materials, countertops, and handles to visualize and request an instant tailored quote."}
          </p>
        </div>

        <KitchenConfigurator />
      </section>

      {/* ============================================================ */}
      {/* 8. OUR SEAMLESS PROCESS (WITH VERTICAL LINE DRAW)             */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-12">
          <span className="text-xs font-bold text-gold uppercase tracking-widest">
            {language === "ar" ? "خطوات العمل المنظمة" : "Our Seamless Workflow"}
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold text-espresso">
            {language === "ar" ? "من الفكرة إلى التسليم بأعلى معايير الإتقان" : "From Concept to Turnkey Handover"}
          </h2>
          <p className="text-sm text-taupe max-w-xl mx-auto">
            {language === "ar"
              ? "خطوات مدروسة تضمن لك دقة المقاسات وجمال التنفيذ بدون مفاجآت."
              : "A transparent six-stage engineering journey ensuring precision, punctuality, and excellence."}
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
              <Reveal
                key={idx}
                staggerIndex={idx}
                variant="up"
                className="h-full"
              >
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

      {/* ============================================================ */}
      {/* 9. STATS COUNTERS                                            */}
      {/* ============================================================ */}
      <section className="bg-espresso text-cream py-16 border-y border-gold/30 relative overflow-hidden">
        <h2 className="sr-only">
          {language === "ar" ? "أرقام وإنجازات طراز" : "Key Milestones & Numbers"}
        </h2>
        <div className="absolute inset-0 bg-gold/5 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {stats.map((s) => (
              <div key={s.id} className="space-y-2">
                <div className="text-4xl sm:text-5xl font-bold font-serif text-gold-gradient">
                  <Counter to={s.value} suffix={s.suffix} />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-cream">{localize(s.label)}</h3>
                {s.description && (
                  <p className="text-[11px] text-cream/60 max-w-[180px] mx-auto">
                    {localize(s.description)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 10. CLIENT TESTIMONIALS (WITH SMOOTH SLIDER)                */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-12">
          <div className="text-center sm:text-start space-y-2">
            <span className="text-xs font-bold text-gold uppercase tracking-widest">
              {language === "ar" ? "شهادات نعتز بها" : "Client Voices"}
            </span>
            <h2 className="text-3xl font-bold text-espresso">
              {language === "ar" ? "ماذا يقول عملاؤنا عن تجربتهم مع طراز؟" : "Trusted by Discerning Homeowners & Designers"}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTestimonial((prev) => (prev > 0 ? prev - 1 : testimonials.length - 1))}
              aria-label={language === "ar" ? "الشهادة السابقة" : "Previous Testimonial"}
              className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-gold/40 flex items-center justify-center text-espresso hover:bg-gold hover:text-white transition-all shadow-sm active:scale-95"
            >
              {language === "ar" ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setActiveTestimonial((prev) => (prev < testimonials.length - 1 ? prev + 1 : 0))}
              aria-label={language === "ar" ? "الشهادة التالية" : "Next Testimonial"}
              className="w-11 h-11 min-h-[44px] min-w-[44px] rounded-full border border-gold/40 flex items-center justify-center text-espresso hover:bg-gold hover:text-white transition-all shadow-sm active:scale-95"
            >
              {language === "ar" ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <RevealStagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {testimonials.map((t, idx) => (
            <Reveal
              key={t.id}
              staggerIndex={idx}
              variant="up"
              className="h-full"
            >
              <TiltCard maxTilt={4} className="h-full">
                <div
                  className={`p-6 rounded-2xl bg-cream-dark/60 border transition-all duration-300 flex flex-col justify-between space-y-4 h-full ${
                    idx === activeTestimonial ? "border-gold shadow-xl scale-[1.02]" : "border-gold/25 hover:border-gold"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex text-gold text-sm">
                      {"★".repeat(t.rating)}
                    </div>
                    <p className="text-xs text-espresso/90 leading-relaxed italic">
                      &ldquo;{localize(t.content)}&rdquo;
                    </p>
                  </div>

                  <div className="pt-3 border-t border-gold/15">
                    <h3 className="text-xs font-bold text-espresso">{localize(t.name)}</h3>
                    <span className="text-[11px] text-taupe block">{localize(t.roleLocation)}</span>
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </RevealStagger>
      </section>

      {/* ============================================================ */}
      {/* 11. FAQ ACCORDION                                            */}
      {/* ============================================================ */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center space-y-3 mb-10">
          <span className="text-xs font-bold text-gold uppercase tracking-widest">
            {language === "ar" ? "الأسئلة الشائعة" : "Frequently Asked Questions"}
          </span>
          <h2 className="text-3xl font-bold text-espresso">
            {language === "ar" ? "إجابات واضحة لكل ما يدور بذهنك" : "Everything You Need to Know"}
          </h2>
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

      {/* ============================================================ */}
      {/* 12. FINAL CTA BANNER (PARALLAX + PULSE)                     */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <Reveal
          variant="clip"
          className="relative rounded-3xl overflow-hidden bg-espresso text-cream p-8 sm:p-14 lg:p-16 border border-gold/40 shadow-2xl text-center space-y-6"
        >
          <div className="absolute inset-0 z-0">
            <Parallax speed={0.2} className="w-full h-[120%] -top-[10%]">
              <Image
                src="https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=1600&q=80"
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
            <span className="text-xs font-bold text-gold-light uppercase tracking-widest inline-block">
              {language === "ar" ? "ابدأ اليوم • عِش الأناقة" : "Begin Today • Live in Elegance"}
            </span>

            <h2 className="text-3xl sm:text-5xl font-extrabold text-cream leading-tight">
              <SplitText
                text={
                  language === "ar"
                    ? "جاهز لتحويل منزلك إلى مساحة تفيض بالفخامة؟"
                    : "Ready to Transform Your Living Space?"
                }
              />
            </h2>

            <p className="text-sm sm:text-base text-cream/80">
              {language === "ar"
                ? "تواصل مع مهندسينا الآن لطلب المعاينة المجانية، رفع المقاسات الهندسية، والحصول على عرض سعر مفصل."
                : "Connect with our engineering team now for a free spatial survey, consultation, and tailored estimate."}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <Magnetic strength={0.3}>
                <Link
                  href="/quote"
                  className="px-8 py-3.5 rounded-full bg-gold text-espresso font-bold text-xs uppercase tracking-wider hover:bg-gold-light transition-all flex items-center gap-2 shadow-xl pulse-gold active:scale-95"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{language === "ar" ? "طلب عرض سعر ومقايسة مجانية" : "Request a Quote & Survey"}</span>
                </Link>
              </Magnetic>

              <Magnetic strength={0.3}>
                <a
                  href="https://wa.me/201005423809"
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
    </div>
  );
}
