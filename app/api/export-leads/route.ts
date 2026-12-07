import { NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth/session";
import { adminDb, isAdminConfigured } from "@/lib/firebase/admin";
import { localStore } from "@/lib/firebase/firestore-service";
import { Lead } from "@/lib/types";

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission(req, "leads:export");
  if ("errorResponse" in auth) {
    return auth.errorResponse;
  }

  try {
    let leads: Lead[] = [];
    if (isAdminConfigured && adminDb) {
      const snap = await adminDb
        .collection("leads")
        .orderBy("createdAt", "desc")
        .get();
      leads = snap.docs.map((d) => ({ ...(d.data() as Lead), id: d.id }));
    } else {
      leads = localStore.getLeads();
    }

    const headers = [
      "ID",
      "Date",
      "Type",
      "Full Name",
      "Phone",
      "Email",
      "Service Type",
      "Space Details",
      "Materials / Countertop",
      "Budget Range",
      "Preferred Time",
      "Status",
      "Notes",
    ];

    const escapeCsv = (str?: string) => {
      if (!str) return '""';
      let safe = String(str);
      // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
      if (/^[\s]*[=+\-@\t\r]/.test(safe)) {
        safe = `'${safe}`;
      }
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const rows = leads.map((l) => [
      escapeCsv(l.id),
      escapeCsv(new Date(l.createdAt).toLocaleDateString("en-GB")),
      escapeCsv(l.type),
      escapeCsv(l.fullName),
      escapeCsv(l.phone),
      escapeCsv(l.email || ""),
      escapeCsv(l.serviceType),
      escapeCsv(l.spaceDetails || ""),
      escapeCsv(l.selectedMaterial || ""),
      escapeCsv(l.budgetRange || ""),
      escapeCsv(l.preferredContactTime || ""),
      escapeCsv(l.status),
      escapeCsv(l.notes || ""),
    ]);

    const csvContent =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="teraz-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to export leads" }, { status: 500 });
  }
}
