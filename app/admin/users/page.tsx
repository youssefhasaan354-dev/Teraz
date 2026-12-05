"use client";

import React, { useState, useEffect } from "react";
import { ShieldCheck, Plus, UserCheck, Ban, AlertCircle, CheckCircle2, X } from "lucide-react";
import type { AdminUser } from "@/lib/types";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"superadmin" | "editor" | "sales">("editor");

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "تعذر تحميل المستخدمين");
      setUsers(json.users || []);
    } catch (err: any) {
      setError(err?.message || "تعذر تحميل المستخدمين");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", email, displayName, password, role }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "تعذر إنشاء المستخدم");
      setIsModalOpen(false);
      setEmail("");
      setDisplayName("");
      setPassword("");
      setNotice("تم إنشاء الحساب وتعيين الصلاحية بنجاح.");
      setTimeout(() => setNotice(null), 3500);
      await loadUsers();
    } catch (err: any) {
      setError(err?.message || "خطأ في إنشاء المستخدم");
    }
  };

  const handleRoleUpdate = async (uid: string, nextRole: string, disabled?: boolean) => {
    setError(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_role", uid, role: nextRole, disabled }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "تعذر تحديث الصلاحية");
      setNotice("تم تحديث صلاحيات المستخدم بنجاح.");
      setTimeout(() => setNotice(null), 3000);
      await loadUsers();
    } catch (err: any) {
      setError(err?.message || "تعذر التحديث");
    }
  };

  return (
    <div className="space-y-6 max-w-5xl pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gold/20">
        <div>
          <h2 className="text-xl font-bold text-cream flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-gold-light" />
            <span>إدارة المستخدمين والصلاحيات (Users &amp; Roles)</span>
          </h2>
          <p className="text-xs text-cream/70 mt-1">
            Super Admin: تحكم كامل | Editor: المحتوى والوسائط وفيديوهات التمرير | Sales: العملاء والوارد فقط
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-gold-light text-espresso font-bold text-xs hover:bg-cream transition-all flex items-center gap-1.5 shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة موظف جديد</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-cream/70">جاري تحميل حسابات الفريق...</div>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const normRole = u.role === "super_admin" ? "superadmin" : u.role;
            return (
              <div
                key={u.uid}
                className="p-5 rounded-2xl bg-espresso border border-gold/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-cream">{u.displayName || u.email}</span>
                    {u.disabled && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-bold">
                        معطّل
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-cream/70" dir="ltr">
                    {u.email}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <select
                    aria-label={`دور ${u.email}`}
                    value={normRole}
                    onChange={(e) => handleRoleUpdate(u.uid, e.target.value, u.disabled)}
                    className="px-3 py-1.5 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream outline-none"
                  >
                    <option value="superadmin">Super Admin</option>
                    <option value="editor">Editor (المحتوى)</option>
                    <option value="sales">Sales (الوارد والمبيعات)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleRoleUpdate(u.uid, normRole, !u.disabled)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border ${
                      u.disabled
                        ? "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                        : "border-red-500/40 text-red-300 hover:bg-red-500/10"
                    }`}
                  >
                    {u.disabled ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>تفعيل</span>
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" />
                        <span>تعطيل</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUser}
            className="w-full max-w-md rounded-3xl bg-espresso border border-gold/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-gold/20 pb-3">
              <h3 className="text-sm font-bold text-cream">إضافة حساب إداري جديد</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-cream/70">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-cream/90 block">الاسم</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-cream/90 block">البريد الإلكتروني</label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-cream/90 block">كلمة المرور (12 حرفاً على الأقل)</label>
              <input
                type="password"
                required
                minLength={12}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-cream/90 block">الصلاحية (Role)</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl bg-espresso-400 border border-gold/30 text-xs text-cream"
              >
                <option value="editor">Editor (المحتوى والوسائط)</option>
                <option value="sales">Sales (الوارد فقط)</option>
                <option value="superadmin">Super Admin (صلاحية كاملة)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-gold/30 text-xs text-cream/80"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-gold-light text-espresso text-xs font-bold"
              >
                إنشاء الحساب
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
