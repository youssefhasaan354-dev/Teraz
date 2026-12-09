"use client";

import React, { useState, useEffect } from "react";
import {
  Save,
  CheckCircle2,
  Phone,
  Palette,
  Globe,
  Shield,
  Sparkles,
  Mail,
  Navigation,
  BarChart3,
  Plus,
  Trash2,
  Loader2,
} from "lucide-react";
import { getSiteSettings, updateSiteSettings } from "@/lib/firebase/firestore-service";
import { initialSiteSettings } from "@/lib/initial-data";
import { SiteSettings } from "@/lib/types";
import { BilingualInput } from "@/components/admin/BilingualInput";
import { ImagePicker } from "@/components/admin/ImagePicker";
import { useUnsavedChangesWarning } from "@/components/admin/AdminContext";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    getSiteSettings().then((loaded) => {
      setSettings({
        ...initialSiteSettings,
        ...loaded,
        logo: { ...initialSiteSettings.logo, ...loaded.logo },
        contact: { ...initialSiteSettings.contact, ...loaded.contact },
        emailSettings: {
          adminRecipientEmail:
            loaded.emailSettings?.adminRecipientEmail ||
            initialSiteSettings.emailSettings?.adminRecipientEmail ||
            "terazfurneture@gmail.com",
          senderName: loaded.emailSettings?.senderName || "طراز للأثاث والمطابخ — TERAZ",
          sendCustomerConfirmation:
            loaded.emailSettings?.sendCustomerConfirmation ?? true,
          ...(loaded.emailSettings?.customerSubject
            ? { customerSubject: loaded.emailSettings.customerSubject }
            : {}),
          ...(loaded.emailSettings?.customerBody
            ? { customerBody: loaded.emailSettings.customerBody }
            : {}),
        },
        cookieConsent: {
          enabled: loaded.cookieConsent?.enabled ?? initialSiteSettings.cookieConsent!.enabled,
          message: loaded.cookieConsent?.message || initialSiteSettings.cookieConsent!.message,
          acceptLabel: loaded.cookieConsent?.acceptLabel || initialSiteSettings.cookieConsent!.acceptLabel,
          declineLabel: loaded.cookieConsent?.declineLabel || initialSiteSettings.cookieConsent!.declineLabel,
        },
        navigation: {
          links:
            loaded.navigation?.links && loaded.navigation.links.length > 0
              ? loaded.navigation.links
              : initialSiteSettings.navigation!.links,
        },
        footer: {
          aboutSummary:
            loaded.footer?.aboutSummary || initialSiteSettings.footer!.aboutSummary,
          copyrightText:
            loaded.footer?.copyrightText || initialSiteSettings.footer!.copyrightText,
          ...(loaded.footer?.onlineNotice ? { onlineNotice: loaded.footer.onlineNotice } : {}),
        },
        seoDefaults: { ...initialSiteSettings.seoDefaults, ...loaded.seoDefaults },
        features: { ...initialSiteSettings.features, ...loaded.features },
        analytics: { ...initialSiteSettings.analytics, ...loaded.analytics },
      });
    });
  }, []);

  const updateSettings = (next: SiteSettings) => {
    setSettings(next);
    setIsDirty(true);
  };

  if (!settings) {
    return (
      <div className="py-20 text-center text-taupe text-xs">
        جاري تحميل إعدادات الموقع...
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    setError(null);
    try {
      await updateSiteSettings(settings);
      setIsDirty(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ الإعدادات.");
    } finally {
      setSaving(false);
    }
  };

  const navLinks = settings.navigation?.links || [];

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-5xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream">
            إعدادات الموقع وهوية العلامة التجارية
          </h2>
          <p className="text-xs text-taupe">
            تحكم كامل في الهوية، القوائم، التذييل، إشعارات البريد، ملفات الارتباط، ووضع الصيانة
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-full bg-gold text-espresso font-bold text-xs hover:bg-gold-light transition-all flex items-center gap-2 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? "جاري الحفظ..." : "حفظ كافة التغييرات"}</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs">
          {error}
        </div>
      )}

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>تم حفظ الإعدادات وتحديث الموقع بنجاح! Settings saved live.</span>
        </div>
      )}

      {/* 1. Brand Identity & Logos */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-5">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Sparkles className="w-4 h-4" />
          <span>هوية البراند والشعارات (Brand Identity &amp; Logos)</span>
        </div>

        <BilingualInput
          label="اسم البراند • Brand Name"
          value={settings.brandName}
          onChange={(brandName) => updateSettings({ ...settings, brandName })}
          required
        />

        <BilingualInput
          label="شعار البراند (Tagline)"
          value={settings.tagline}
          onChange={(tagline) => updateSettings({ ...settings, tagline })}
          required
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gold/15">
          <ImagePicker
            label="الشعار الرئيسي (الهيدر الفاتح)"
            value={settings.logo.full}
            folder="teraz/brand"
            onChange={(full) =>
              updateSettings({ ...settings, logo: { ...settings.logo, full } })
            }
          />
          <ImagePicker
            label="الشعار الفاتح (التذييل الداكن)"
            value={settings.logo.light}
            folder="teraz/brand"
            onChange={(light) =>
              updateSettings({ ...settings, logo: { ...settings.logo, light } })
            }
          />
          <ImagePicker
            label="أيقونة البراند / Favicon"
            value={settings.logo.favicon || settings.logo.mark}
            folder="teraz/brand"
            onChange={(favicon) =>
              updateSettings({
                ...settings,
                logo: { ...settings.logo, favicon, mark: favicon },
              })
            }
          />
          <ImagePicker
            label="صورة المشاركة الاجتماعية (OG Image 1200x630)"
            value={settings.seoDefaults.ogImage || ""}
            folder="teraz/seo"
            onChange={(ogImage) =>
              updateSettings({ ...settings, seoDefaults: { ...settings.seoDefaults, ogImage } })
            }
          />
        </div>
      </div>

      {/* 2. Contact & Hours */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-6">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Phone className="w-4 h-4" />
          <span>بيانات التواصل وساعات العمل (Contact &amp; Operating Hours)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-cream/90 block">
              رقم الهاتف المباشر • Phone Number
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.contact.phone}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  contact: { ...settings.contact, phone: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-cream/90 block">
              رقم الواتساب بالصيغة الدولية • WhatsApp
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.contact.whatsapp}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  contact: { ...settings.contact, whatsapp: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-cream/90 block">
              البريد الإلكتروني الرسمي • Email
            </label>
            <input
              type="email"
              dir="ltr"
              value={settings.contact.email}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  contact: { ...settings.contact, email: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-cream/90 block">
              رابط صفحة فيسبوك • Facebook Page
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.contact.facebook}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  contact: { ...settings.contact, facebook: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
            />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-espresso-400/50 border border-gold/20 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-cream block">
              نظام العمل: متاحون دائمًا (24/7)
            </span>
            <span className="text-[11px] text-taupe block">
              يعرض عبارة &ldquo;متاحون دائمًا 24/7&rdquo; وتلقي الاستفسارات بدون تقييد بمواعيد إغلاق.
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.contact.isAlwaysOpen}
            onChange={(e) =>
              updateSettings({
                ...settings,
                contact: { ...settings.contact, isAlwaysOpen: e.target.checked },
              })
            }
            className="w-5 h-5 accent-gold cursor-pointer"
          />
        </div>

        <div className="p-4 rounded-2xl bg-espresso-400/50 border border-gold/20 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-cream block">
              عرض العنوان الفعلي وخريطة جوجل (Show Address &amp; Map)
            </span>
            <span className="text-[11px] text-taupe block">
              معطل افتراضيًا لأن النشاط يعمل بنظام الأونلاين والتوريد المباشر بدون معرض.
            </span>
          </div>
          <input
            type="checkbox"
            checked={settings.contact.showAddressMap}
            onChange={(e) =>
              updateSettings({
                ...settings,
                contact: { ...settings.contact, showAddressMap: e.target.checked },
              })
            }
            className="w-5 h-5 accent-gold cursor-pointer"
          />
        </div>
      </div>

      {/* 3. Navigation Links Manager */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
            <Navigation className="w-4 h-4" />
            <span>روابط القائمة العلوية (Header Navigation)</span>
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                ...settings,
                navigation: {
                  links: [
                    ...navLinks,
                    {
                      href: "/projects",
                      label: { ar: "رابط جديد", en: "New Link" },
                      visible: true,
                    },
                  ],
                },
              })
            }
            className="px-3 py-1 rounded-xl bg-gold/20 text-gold-light text-xs font-bold flex items-center gap-1 hover:bg-gold hover:text-espresso"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة رابط</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {navLinks.map((item, idx) => (
            <div
              key={`${item.href}-${idx}`}
              className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center bg-espresso-400/40 p-3 rounded-2xl border border-gold/15"
            >
              <input
                type="text"
                placeholder="العربية"
                value={item.label.ar}
                onChange={(e) => {
                  const next = [...navLinks];
                  next[idx] = { ...item, label: { ...item.label, ar: e.target.value } };
                  updateSettings({ ...settings, navigation: { links: next } });
                }}
                className="md:col-span-3 px-3 py-1.5 rounded-lg bg-espresso border border-gold/25 text-xs text-cream outline-none"
              />
              <input
                type="text"
                placeholder="English"
                value={item.label.en}
                onChange={(e) => {
                  const next = [...navLinks];
                  next[idx] = { ...item, label: { ...item.label, en: e.target.value } };
                  updateSettings({ ...settings, navigation: { links: next } });
                }}
                className="md:col-span-3 px-3 py-1.5 rounded-lg bg-espresso border border-gold/25 text-xs text-cream outline-none"
              />
              <input
                type="text"
                dir="ltr"
                placeholder="/path"
                value={item.href}
                onChange={(e) => {
                  const next = [...navLinks];
                  next[idx] = { ...item, href: e.target.value };
                  updateSettings({ ...settings, navigation: { links: next } });
                }}
                className="md:col-span-3 px-3 py-1.5 rounded-lg bg-espresso border border-gold/25 text-xs text-cream outline-none font-mono"
              />
              <label className="md:col-span-2 flex items-center gap-1.5 text-xs text-cream cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.visible}
                  onChange={(e) => {
                    const next = [...navLinks];
                    next[idx] = { ...item, visible: e.target.checked };
                    updateSettings({ ...settings, navigation: { links: next } });
                  }}
                  className="accent-gold w-4 h-4"
                />
                <span>مرئي</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  updateSettings({
                    ...settings,
                    navigation: { links: navLinks.filter((_, i) => i !== idx) },
                  })
                }
                className="md:col-span-1 text-red-400 hover:text-red-300 justify-self-end"
                title="حذف الرابط"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Footer Content */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Globe className="w-4 h-4" />
          <span>نصوص التذييل ورسائل الواتساب (Footer &amp; WhatsApp)</span>
        </div>

        <BilingualInput
          label="الفقرة التعريفية في التذييل (Footer Summary)"
          value={settings.footer?.aboutSummary || { ar: "", en: "" }}
          onChange={(aboutSummary) =>
            updateSettings({
              ...settings,
              footer: {
                aboutSummary,
                copyrightText: settings.footer?.copyrightText || { ar: "", en: "" },
                onlineNotice: settings.footer?.onlineNotice,
              },
            })
          }
          multiline
          rows={2}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <BilingualInput
            label="ملاحظة التوصيل الأونلاين (Online Delivery Notice)"
            value={settings.footer?.onlineNotice || { ar: "", en: "" }}
            onChange={(onlineNotice) =>
              updateSettings({
                ...settings,
                footer: {
                  aboutSummary: settings.footer?.aboutSummary || { ar: "", en: "" },
                  copyrightText: settings.footer?.copyrightText || { ar: "", en: "" },
                  onlineNotice,
                },
              })
            }
          />
          <BilingualInput
            label="حقوق النشر (Copyright Line)"
            value={settings.footer?.copyrightText || { ar: "", en: "" }}
            onChange={(copyrightText) =>
              updateSettings({
                ...settings,
                footer: {
                  aboutSummary: settings.footer?.aboutSummary || { ar: "", en: "" },
                  copyrightText,
                  onlineNotice: settings.footer?.onlineNotice,
                },
              })
            }
          />
        </div>

        <BilingualInput
          label="الرسالة التلقائية عند الضغط على زر واتساب العام"
          value={settings.whatsappMessages.defaultMsg}
          onChange={(defaultMsg) =>
            updateSettings({
              ...settings,
              whatsappMessages: { ...settings.whatsappMessages, defaultMsg },
            })
          }
          multiline
          rows={2}
        />
      </div>

      {/* 5. Lead Email Notifications */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Mail className="w-4 h-4" />
          <span>إشعارات البريد للطلبات (Lead Email Notifications)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-cream/90 block mb-1">
              بريد استقبال إشعارات العملاء • Admin Alert Email
            </label>
            <input
              type="email"
              dir="ltr"
              value={settings.emailSettings?.adminRecipientEmail || ""}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  emailSettings: {
                    adminRecipientEmail: e.target.value,
                    sendCustomerConfirmation:
                      settings.emailSettings?.sendCustomerConfirmation ?? true,
                    senderName: settings.emailSettings?.senderName,
                  },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold"
            />
          </div>

          <label className="flex items-center gap-3 p-4 rounded-2xl bg-espresso-400/40 border border-gold/20 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.emailSettings?.sendCustomerConfirmation !== false}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  emailSettings: {
                    adminRecipientEmail:
                      settings.emailSettings?.adminRecipientEmail || settings.contact.email,
                    sendCustomerConfirmation: e.target.checked,
                    senderName: settings.emailSettings?.senderName,
                  },
                })
              }
              className="w-5 h-5 accent-gold"
            />
            <span className="text-xs text-cream font-bold">
              إرسال رسالة تأكيد تلقائية للعميل عند إدخال بريده الإلكتروني
            </span>
          </label>
        </div>
      </div>

      {/* 6. Cookie Consent, Analytics & Maintenance Mode */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-5">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Shield className="w-4 h-4" />
          <span>الخصوصية، التحليلات، ووضع الصيانة (Consent, Analytics &amp; Maintenance)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex items-center justify-between p-4 rounded-2xl bg-espresso-400/50 border border-gold/20 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-cream block">
                تفعيل إشعار ملفات الارتباط (Cookie Consent Banner)
              </span>
              <span className="text-[11px] text-taupe block">
                يُحجب تشغيل Google Analytics / Pixel حتى موافقة الزائر
              </span>
            </div>
            <input
              type="checkbox"
              checked={settings.cookieConsent?.enabled !== false}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  cookieConsent: {
                    enabled: e.target.checked,
                    message:
                      settings.cookieConsent?.message ||
                      initialSiteSettings.cookieConsent!.message,
                    acceptLabel:
                      settings.cookieConsent?.acceptLabel ||
                      initialSiteSettings.cookieConsent!.acceptLabel,
                    declineLabel:
                      settings.cookieConsent?.declineLabel ||
                      initialSiteSettings.cookieConsent!.declineLabel,
                  },
                })
              }
              className="w-5 h-5 accent-gold"
            />
          </label>

          <label className="flex items-center justify-between p-4 rounded-2xl bg-amber-950/30 border border-amber-500/30 cursor-pointer">
            <div>
              <span className="text-xs font-bold text-amber-200 block">
                وضع الصيانة (Maintenance Mode)
              </span>
              <span className="text-[11px] text-amber-200/70 block">
                يعرض شاشة صيانة أنيقة للزوار بينما تبقى لوحة الإدارة متاحة للمشرفين
              </span>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.features.maintenanceMode)}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  features: { ...settings.features, maintenanceMode: e.target.checked },
                })
              }
              className="w-5 h-5 accent-gold"
            />
          </label>
        </div>

        <BilingualInput
          label="نص شريط الكوكيز (Cookie Consent Text)"
          value={
            settings.cookieConsent?.message || initialSiteSettings.cookieConsent!.message
          }
          onChange={(message) =>
            updateSettings({
              ...settings,
              cookieConsent: {
                enabled: settings.cookieConsent?.enabled !== false,
                message,
                acceptLabel:
                  settings.cookieConsent?.acceptLabel ||
                  initialSiteSettings.cookieConsent!.acceptLabel,
                declineLabel:
                  settings.cookieConsent?.declineLabel ||
                  initialSiteSettings.cookieConsent!.declineLabel,
              },
            })
          }
        />

        {settings.features.maintenanceMode && (
          <BilingualInput
            label="رسالة وضع الصيانة للزوار (Maintenance Message)"
            value={
              settings.features.maintenanceMessage || {
                ar: "نقوم حالياً بتحديث المعرض الإلكتروني لنقدم لكم تجربة أرقى. نعود إليكم خلال دقائق.",
                en: "We are curating an upgraded showroom experience. Back shortly.",
              }
            }
            onChange={(maintenanceMessage) =>
              updateSettings({
                ...settings,
                features: { ...settings.features, maintenanceMessage },
              })
            }
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gold/15">
          <div>
            <label className="text-xs font-bold text-cream/90 flex items-center gap-1.5 mb-1">
              <BarChart3 className="w-3.5 h-3.5 text-gold" />
              <span>معرف Google Analytics (GA4 Measurement ID)</span>
            </label>
            <input
              type="text"
              dir="ltr"
              placeholder="G-XXXXXXXXXX"
              value={settings.analytics.ga4Id || ""}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  analytics: { ...settings.analytics, ga4Id: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-cream/90 block mb-1">
              معرف Meta Pixel ID (Facebook/Instagram)
            </label>
            <input
              type="text"
              dir="ltr"
              placeholder="123456789012345"
              value={settings.analytics.metaPixelId || ""}
              onChange={(e) =>
                updateSettings({
                  ...settings,
                  analytics: { ...settings.analytics, metaPixelId: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none font-mono"
            />
          </div>
        </div>
      </div>

      {/* 7. Theme Colors Tokens */}
      <div className="p-6 rounded-3xl bg-espresso border border-gold/25 shadow-xl space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-gold-light">
          <Palette className="w-4 h-4" />
          <span>ألوان البراند (Design Palette Tokens)</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(
            [
              ["espresso", "Espresso Dark"],
              ["gold", "Brushed Gold"],
              ["cream", "Warm Cream"],
              ["taupe", "Warm Taupe"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-1">
              <label className="text-xs text-taupe block font-semibold">{label}</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.themeTokens[key]}
                  onChange={(e) =>
                    updateSettings({
                      ...settings,
                      themeTokens: { ...settings.themeTokens, [key]: e.target.value },
                    })
                  }
                  className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <span className="text-xs text-cream font-mono">{settings.themeTokens[key]}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </form>
  );
}
