"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Script from "next/script";
import { ShieldCheck, MessageCircle, Phone } from "lucide-react";
import { initialCategories, initialSiteSettings } from "@/lib/initial-data";
import type { Category, SiteSettings } from "@/lib/types";
import { useLanguage } from "@/lib/i18n/LanguageContext";

const hasRemoteFirebase = Boolean(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
);

type ConsentState = "unknown" | "accepted" | "declined";

interface SiteSettingsContextValue {
  settings: SiteSettings;
  categories: Category[];
  consent: ConsentState;
  acceptCookies: () => void;
  declineCookies: () => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: initialSiteSettings,
  categories: initialCategories,
  consent: "unknown",
  acceptCookies: () => {},
  declineCookies: () => {},
});

const CONSENT_STORAGE_KEY = "teraz_cookie_consent_v1";

function normalizeSiteSettings(raw: SiteSettings): SiteSettings {
  return {
    ...initialSiteSettings,
    ...raw,
    logo: { ...initialSiteSettings.logo, ...raw.logo },
    contact: { ...initialSiteSettings.contact, ...raw.contact },
    footer: { ...initialSiteSettings.footer!, ...raw.footer },
    navigation:
      raw.navigation?.links && raw.navigation.links.length > 0
        ? raw.navigation
        : initialSiteSettings.navigation,
    cookieConsent: raw.cookieConsent || initialSiteSettings.cookieConsent,
    analytics: { ...initialSiteSettings.analytics, ...raw.analytics },
    features: { ...initialSiteSettings.features, ...raw.features },
  };
}

export function SiteSettingsProvider({
  initialSettings,
  initialCategories: serverCategories,
  children,
}: {
  initialSettings?: SiteSettings;
  initialCategories?: Category[];
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<SiteSettings>(() =>
    normalizeSiteSettings(initialSettings || initialSiteSettings)
  );
  const [categories, setCategories] = useState<Category[]>(
    serverCategories ?? initialCategories
  );
  const [consent, setConsent] = useState<ConsentState>("unknown");

  useEffect(() => {
    if (initialSettings) {
      setSettings(normalizeSiteSettings(initialSettings));
    }
  }, [initialSettings]);

  useEffect(() => {
    if (serverCategories) {
      setCategories(serverCategories);
    }
  }, [serverCategories]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved === "accepted" || saved === "declined") {
        setConsent(saved);
      }
    } catch {
      // ignore storage errors
    }

    // Production public layout already receives server-rendered settings + on-demand ISR;
    // only read localStorage fallback store in offline dev mode.
    if (hasRemoteFirebase) return;

    const hydrateSettings = () => {
      import("@/lib/firebase/firestore-service")
        .then(({ getSiteSettings }) => getSiteSettings())
        .then((remote) => {
          if (remote) {
            setSettings({
              ...initialSiteSettings,
              ...remote,
              logo: { ...initialSiteSettings.logo, ...remote.logo },
              contact: { ...initialSiteSettings.contact, ...remote.contact },
              footer: { ...initialSiteSettings.footer!, ...remote.footer },
              navigation:
                remote.navigation?.links && remote.navigation.links.length > 0
                  ? remote.navigation
                  : initialSiteSettings.navigation,
              cookieConsent: remote.cookieConsent || initialSiteSettings.cookieConsent,
              analytics: { ...initialSiteSettings.analytics, ...remote.analytics },
              features: { ...initialSiteSettings.features, ...remote.features },
            });
          }
        })
        .catch(() => {
          // Keep initialSiteSettings
        });
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = (window as any).requestIdleCallback(hydrateSettings, { timeout: 1500 });
      return () => (window as any).cancelIdleCallback(id);
    }
    const timer = setTimeout(hydrateSettings, 300);
    return () => clearTimeout(timer);
  }, []);

  const acceptCookies = () => {
    setConsent("accepted");
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, "accepted");
    } catch {
      // ignore
    }
  };

  const declineCookies = () => {
    setConsent("declined");
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, "declined");
    } catch {
      // ignore
    }
  };

  return (
    <SiteSettingsContext.Provider
      value={{ settings, categories, consent, acceptCookies, declineCookies }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  return useContext(SiteSettingsContext);
}

export function CookieConsentBanner() {
  const { settings, consent, acceptCookies, declineCookies } = useSiteSettings();
  const { localize } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;
  if (settings.cookieConsent?.enabled === false) return null;
  if (consent !== "unknown") return null;

  const message = settings.cookieConsent?.message || initialSiteSettings.cookieConsent!.message;
  const acceptLabel =
    settings.cookieConsent?.acceptLabel || initialSiteSettings.cookieConsent!.acceptLabel;
  const declineLabel =
    settings.cookieConsent?.declineLabel || initialSiteSettings.cookieConsent!.declineLabel;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-50 rounded-2xl bg-espresso text-cream border border-gold/40 shadow-2xl p-4 flex flex-col gap-3"
    >
      <div className="flex items-start gap-2.5 text-xs leading-relaxed text-cream/90">
        <ShieldCheck className="w-4 h-4 text-gold-light shrink-0 mt-0.5" />
        <p>{localize(message)}</p>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={declineCookies}
          className="px-3.5 py-1.5 rounded-full border border-gold/30 text-[11px] font-semibold text-cream/80 hover:text-cream hover:border-gold transition-colors"
        >
          {localize(declineLabel)}
        </button>
        <button
          type="button"
          onClick={acceptCookies}
          className="px-4 py-1.5 rounded-full bg-gold-light text-espresso text-[11px] font-bold hover:bg-cream transition-colors"
        >
          {localize(acceptLabel)}
        </button>
      </div>
    </div>
  );
}

export function ConsentAnalytics() {
  const { settings, consent } = useSiteSettings();
  const [idleReady, setIdleReady] = useState(false);
  const ga4Id = settings.analytics?.ga4Id?.trim();
  const metaPixelId = settings.analytics?.metaPixelId?.trim();

  useEffect(() => {
    if (consent !== "accepted") return;
    if (typeof window === "undefined") return;
    let cancelled = false;
    const arm = () => {
      if (!cancelled) setIdleReady(true);
    };
    const rafId = requestAnimationFrame(() => {
      if ("requestIdleCallback" in window) {
        (window as any).requestIdleCallback(arm, { timeout: 2500 });
      } else {
        setTimeout(arm, 1200);
      }
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [consent]);

  if (consent !== "accepted" || !idleReady) return null;

  return (
    <>
      {ga4Id && /^G-[A-Z0-9]+$/i.test(ga4Id) && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
            strategy="lazyOnload"
          />
          <Script id="teraz-ga4" strategy="lazyOnload">
            {`window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${ga4Id}', { anonymize_ip: true });`}
          </Script>
        </>
      )}
      {metaPixelId && /^\d+$/.test(metaPixelId) && (
        <Script id="teraz-meta-pixel" strategy="lazyOnload">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js'); fbq('init', '${metaPixelId}'); fbq('track', 'PageView');`}
        </Script>
      )}
    </>
  );
}

export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { settings } = useSiteSettings();
  const { language, localize } = useLanguage();
  const [isAdminBypass, setIsAdminBypass] = useState(false);

  useEffect(() => {
    if (!settings.features?.maintenanceMode) return;
    fetch("/api/auth/session")
      .then((res) => {
        if (res.ok) setIsAdminBypass(true);
      })
      .catch(() => {});
  }, [settings.features?.maintenanceMode]);

  if (!settings.features?.maintenanceMode || isAdminBypass) {
    return <>{children}</>;
  }

  const maintenanceMsg = settings.features.maintenanceMessage || {
    ar: "نقوم حالياً بتحديث المعرض الإلكتروني لنقدم لكم تجربة أرقى. تواصلوا معنا مباشرة عبر الهاتف أو واتساب.",
    en: "We are upgrading our digital showroom to bring you an elevated experience. Reach us directly via phone or WhatsApp.",
  };

  return (
    <div className="min-h-screen bg-espresso text-cream flex items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full text-center space-y-6 p-8 rounded-3xl border border-gold/35 bg-espresso-400/50 shadow-2xl">
        <div className="relative w-44 h-12 mx-auto">
          <Image
            src={settings.logo.light || "/brand/logo-light.svg"}
            alt={localize(settings.brandName)}
            fill
            className="object-contain"
          />
        </div>
        <h1 className="text-2xl font-extrabold text-gold-light">
          {language === "ar" ? "تحديثات جارية • نعود قريباً" : "Scheduled Upgrade • Back Soon"}
        </h1>
        <p className="text-sm text-cream/85 leading-relaxed">{localize(maintenanceMsg)}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a
            href={`https://wa.me/${settings.contact.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-full bg-[#1F9D55] text-white text-xs font-bold flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{language === "ar" ? "واتساب مباشر" : "WhatsApp"}</span>
          </a>
          <a
            href={`tel:${settings.contact.phoneInternational || settings.contact.phone}`}
            className="px-5 py-2.5 rounded-full bg-gold text-espresso text-xs font-bold flex items-center gap-2"
          >
            <Phone className="w-4 h-4" />
            <span dir="ltr">{settings.contact.phone}</span>
          </a>
          <Link
            href="/admin"
            className="text-xs text-taupe hover:text-gold-light underline block w-full pt-2"
          >
            {language === "ar" ? "دخول المشرفين" : "Admin Sign-In"}
          </Link>
        </div>
      </div>
    </div>
  );
}
