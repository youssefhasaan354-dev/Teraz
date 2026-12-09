import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";
import {
  ibmPlexSansArabic,
  amiriHeading,
  notoNaskhHeading,
  cormorantGaramond,
  manropeBody,
  arefRuqaaAccent,
} from "./fonts";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://teraz-eg.vercel.app").replace(
  /\/$/,
  ""
);
const isPreviewEnv = process.env.VERCEL_ENV === "preview";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
    template: "%s | طِراز للأثاث والمطابخ (TERAZ)",
  },
  description:
    "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر. اطلب استشارة وعرض سعر مجاني.",
  keywords: [
    "مطابخ خشب",
    "مطابخ ألوميتال",
    "كلادينج جدران",
    "موبيليا مودرن",
    "أثاث مكتبي",
    "طراز للأثاث",
    "TERAZ Furniture",
    "مطابخ مصر",
  ],
  authors: [{ name: "TERAZ Furniture & Kitchens" }],
  alternates: {
    canonical: siteUrl,
  },
  robots: isPreviewEnv
    ? { index: false, follow: false }
    : { index: true, follow: true },
  icons: {
    icon: [
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/brand/logo-mark.svg", type: "image/svg+xml" },
    ],
    shortcut: "/brand/favicon-32.png",
    apple: "/brand/apple-touch-icon.png",
  },
  openGraph: {
    title: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
    description:
      "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر.",
    url: siteUrl,
    siteName: "TERAZ Furniture",
    images: [
      {
        url: `${siteUrl}/brand/og-image.png`,
        width: 1200,
        height: 630,
        alt: "TERAZ Furniture & Kitchens",
      },
    ],
    locale: "ar_EG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
    description:
      "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر.",
    images: [`${siteUrl}/brand/og-image.png`],
  },
};

const jsonLdSchema = {
  "@context": "https://schema.org",
  "@type": "FurnitureStore",
  name: "طِراز للأثاث والمطابخ — TERAZ Furniture & Kitchens",
  url: siteUrl,
  logo: `${siteUrl}/brand/icon-512.png`,
  image: `${siteUrl}/brand/og-image.png`,
  telephone: "+201005423809",
  email: "terazfurneture@gmail.com",
  areaServed: {
    "@type": "Country",
    name: "Egypt",
  },
  sameAs: [
    "https://www.facebook.com/profile.php?id=61596909988938",
    "https://www.instagram.com/furnitureteraz/",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fontVars = [
    ibmPlexSansArabic.variable,
    amiriHeading.variable,
    notoNaskhHeading.variable,
    cormorantGaramond.variable,
    manropeBody.variable,
    arefRuqaaAccent.variable,
  ].join(" ");

  return (
    <html lang="ar" dir="rtl" className={fontVars}>
      <head>
        <link
          rel="preload"
          href="/sequences/kitchen-hero/poster.webp"
          as="image"
          type="image/webp"
          fetchPriority="high"
        />
        <meta name="theme-color" content="#1C1512" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdSchema) }}
        />
      </head>
      <body className="bg-cream text-espresso min-h-screen selection:bg-gold selection:text-cream-light antialiased font-sans">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
