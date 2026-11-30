/* eslint-disable @next/next/no-page-custom-font */
import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/i18n/LanguageContext";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://teraz-eg.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
  description: "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر. اطلب استشارة وعرض سعر مجاني.",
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
  icons: {
    icon: "/brand/logo-mark.svg",
    shortcut: "/brand/logo-mark.svg",
    apple: "/brand/logo-mark.svg",
  },
  openGraph: {
    title: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
    description: "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر.",
    url: siteUrl,
    siteName: "TERAZ Furniture",
    images: [
      {
        url: `${siteUrl}/brand/logo-full.svg`,
        width: 1200,
        height: 630,
        alt: "TERAZ Furniture & Kitchens Logo",
      },
    ],
    locale: "ar_EG",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "طِراز للأثاث والمطابخ (TERAZ) — Live in Elegance",
    description: "تصميم وتنفيذ أفخم المطابخ الخشبية والألوميتال، الكلادينج المعماري، والموبيليا الفاخرة للأفراد والشركات في مصر.",
    images: [`${siteUrl}/brand/logo-full.svg`],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="preload"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap"
          as="style"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap"
        />
        <link rel="icon" href="/brand/logo-mark.svg" type="image/svg+xml" />
        <link
          rel="preload"
          href="/sequences/kitchen-hero/poster.webp"
          as="image"
          type="image/webp"
          fetchPriority="high"
        />
        <meta name="theme-color" content="#1C1512" />
      </head>
      <body className="bg-cream text-espresso min-h-screen selection:bg-gold selection:text-cream-light antialiased font-sans">
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
