"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AdminSessionUser } from "@/lib/auth/session";

interface AdminContextValue {
  user: AdminSessionUser | null;
  isCloudConfigured: boolean;
  isDirty: boolean;
  setIsDirty: (dirty: boolean) => void;
  unreadLeadsCount: number;
  setUnreadLeadsCount: (count: number) => void;
  refreshUnreadLeads: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue>({
  user: null,
  isCloudConfigured: false,
  isDirty: false,
  setIsDirty: () => {},
  unreadLeadsCount: 0,
  setUnreadLeadsCount: () => {},
  refreshUnreadLeads: async () => {},
});

export function AdminProvider({
  user,
  isCloudConfigured,
  children,
}: {
  user: AdminSessionUser | null;
  isCloudConfigured: boolean;
  children: React.ReactNode;
}) {
  const [isDirty, setIsDirty] = useState(false);
  const [unreadLeadsCount, setUnreadLeadsCount] = useState(0);

  const refreshUnreadLeads = useCallback(async () => {
    try {
      const { getLeads } = await import("@/lib/firebase/firestore-service");
      const leads = await getLeads();
      setUnreadLeadsCount(leads.filter((l) => l.status === "new").length);
    } catch {
      // ignore
    }
  }, []);

  // Live unread leads listener when Firestore is active; fallback fetch otherwise
  useEffect(() => {
    if (!user) return;
    let unsubscribe: (() => void) | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;

    (async () => {
      try {
        const { db, isFirebaseConfigured } = await import("@/lib/firebase/config");
        if (isFirebaseConfigured && db) {
          const { collection, query, where, onSnapshot } = await import("firebase/firestore");
          const q = query(collection(db, "leads"), where("status", "==", "new"));
          unsubscribe = onSnapshot(
            q,
            (snap) => setUnreadLeadsCount(snap.size),
            () => refreshUnreadLeads()
          );
          return;
        }
      } catch {
        // Fallback below
      }
      refreshUnreadLeads();
      timer = setInterval(refreshUnreadLeads, 30000);
    })();

    return () => {
      if (unsubscribe) unsubscribe();
      if (timer) clearInterval(timer);
    };
  }, [user, refreshUnreadLeads]);

  // Warn on tab close/reload if unsaved edits are present
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  return (
    <AdminContext.Provider
      value={{
        user,
        isCloudConfigured,
        isDirty,
        setIsDirty,
        unreadLeadsCount,
        setUnreadLeadsCount,
        refreshUnreadLeads,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdminContext() {
  return useContext(AdminContext);
}

export function useUnsavedChangesWarning(hasUnsavedChanges: boolean) {
  const { setIsDirty } = useAdminContext();
  useEffect(() => {
    setIsDirty(hasUnsavedChanges);
    return () => setIsDirty(false);
  }, [hasUnsavedChanges, setIsDirty]);
}
