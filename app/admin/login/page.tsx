"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, KeyRound, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase/config";

const GENERIC_LOGIN_ERROR =
  "البريد الإلكتروني أو كلمة المرور غير صحيحة، أو الحساب غير مصرح له بالدخول. • Invalid credentials or unauthorized account.";

function AdminLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "/admin";

  const [mode, setMode] = useState<"login" | "reset">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetNotice, setResetNotice] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (!isFirebaseConfigured || !auth) {
        setError(
          "خدمة المصادقة غير مهيأة في هذه البيئة. يرجى ضبط متغيرات Firebase أولاً. • Firebase Auth is not configured."
        );
        setLoading(false);
        return;
      }

      // 1. Server-side IP rate-limit check
      const guardRes = await fetch("/api/auth/session", { method: "PUT" });
      if (guardRes.status === 429) {
        const guardJson = await guardRes.json().catch(() => ({}));
        setError(guardJson.error || "تم تجاوز محاولات الدخول. يرجى الانتظار قليلاً.");
        setLoading(false);
        return;
      }

      // 2. Authenticate with Firebase Auth
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await cred.user.getIdToken(true);

      // 3. Exchange ID token for HttpOnly session cookie + role check
      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      if (!sessionRes.ok) {
        const sessionJson = await sessionRes.json().catch(() => ({}));
        setError(sessionJson.error || GENERIC_LOGIN_ERROR);
        setLoading(false);
        return;
      }

      const data = await sessionRes.json();
      const target =
        data?.user?.role === "sales" && !redirectTarget.startsWith("/admin/leads")
          ? "/admin/leads"
          : redirectTarget;

      router.replace(target);
      router.refresh();
    } catch {
      // Never disclose whether the email exists in Firebase Auth
      setError(GENERIC_LOGIN_ERROR);
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResetNotice("");

    try {
      if (isFirebaseConfigured && auth && email.trim()) {
        await sendPasswordResetEmail(auth, email.trim()).catch(() => {});
      }
    } finally {
      // Neutral message regardless of email existence to prevent user enumeration
      setResetNotice(
        "إذا كان البريد الإلكتروني مسجلاً لدينا، فسيتم إرسال رابط إعادة تعيين كلمة المرور خلال لحظات. • If that email is registered, a password reset link has been sent."
      );
      setLoading(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen flex items-center justify-center p-4 bg-[#140F0D] text-cream relative overflow-hidden"
    >
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[400px] bg-gold/10 rounded-full blur-[140px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md p-8 sm:p-10 rounded-3xl bg-espresso border border-gold/40 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="relative w-44 h-12 mx-auto mb-3">
            <Image
              src="/brand/logo-light.svg"
              alt="TERAZ Furniture & Kitchens"
              fill
              priority
              className="object-contain"
            />
          </div>
          <h1 className="text-xl font-bold text-cream">
            لوحة الإدارة والتحكم (TERAZ CMS)
          </h1>
          <p className="text-xs text-cream/70">
            {mode === "login"
              ? "سجّل الدخول بحساب Firebase المصرح لإدارة الموقع والعملاء"
              : "أدخل البريد الإلكتروني لإرسال رابط إعادة تعيين كلمة المرور"}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {resetNotice && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{resetNotice}</span>
          </div>
        )}

        {mode === "login" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="text-xs font-bold text-cream/90 block">
                البريد الإلكتروني • Email
              </label>
              <div className="relative">
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@teraz.eg"
                  className="w-full px-4 py-2.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold-light transition-colors pl-10"
                />
                <Mail className="w-4 h-4 text-gold-light/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="admin-password" className="font-bold text-cream/90 block">
                  كلمة المرور • Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("reset");
                    setError("");
                    setResetNotice("");
                  }}
                  className="text-[11px] text-gold-light hover:underline"
                >
                  نسيت كلمة المرور؟
                </button>
              </div>
              <div className="relative">
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-4 py-2.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold-light transition-colors pl-10"
                />
                <Lock className="w-4 h-4 text-gold-light/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all shadow-xl flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4 text-espresso" />
              <span>{loading ? "جاري التحقق..." : "تسجيل الدخول • Sign In"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="reset-email" className="text-xs font-bold text-cream/90 block">
                البريد الإلكتروني المسجل • Registered Email
              </label>
              <div className="relative">
                <input
                  id="reset-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@teraz.eg"
                  className="w-full px-4 py-2.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none focus:border-gold-light transition-colors pl-10"
                />
                <Mail className="w-4 h-4 text-gold-light/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all shadow-xl flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? "جاري الإرسال..." : "إرسال رابط استعادة كلمة المرور"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError("");
                setResetNotice("");
              }}
              className="w-full text-xs text-cream/75 hover:text-cream flex items-center justify-center gap-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة لتسجيل الدخول</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-gold/20 text-center">
          <Link href="/" className="text-xs text-cream/70 hover:text-cream transition-colors inline-block">
            ← العودة إلى الموقع الرئيسي (Live Website)
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#140F0D] flex items-center justify-center text-cream/70 text-xs">
          جاري تحميل بوابة الدخول...
        </div>
      }
    >
      <AdminLoginContent />
    </React.Suspense>
  );
}
