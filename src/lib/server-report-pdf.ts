import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { DATASET_DEFINITIONS } from "@/lib/datasets";
import { formatYmd, getTodayYmd, parseYmd, resolveDatePreset } from "@/lib/dates";
import {
  buildHistoryForecastPdfDoc,
  parseHistoryForecastRows,
} from "@/lib/history-forecast";
import type {
  NormalizedRow,
  PropertyConfig,
  ReportTemplate,
  ScheduleDateMode,
} from "@/types/pms";

function fmtMoney(val: number, decimals = 2): string {
  const n = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

function fmtUsDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[2]}/${m[3]}/${m[1]}`;
}

function fmtSlashDate(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function fmtShortDate(ymd: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[3]} ${months[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

function safeFile(base: string): string {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${clean || "report"}-${new Date().toISOString().slice(0, 10)}.pdf`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function resolveScheduleDateRange(
  mode: ScheduleDateMode,
  timeZone = "Asia/Phnom_Penh"
): { startDate: string; endDate: string; label: string; periodKey: string } {
  const today = getTodayYmd(timeZone);
  if (mode === "today") {
    return {
      startDate: today,
      endDate: today,
      label: fmtSlashDate(today),
      periodKey: `day:${today}`,
    };
  }
  if (mode === "yesterday") {
    const r = resolveDatePreset("yesterday", timeZone);
    return {
      ...r,
      label: fmtSlashDate(r.startDate),
      periodKey: `day:${r.startDate}`,
    };
  }
  if (mode === "last_7_days") {
    const r = resolveDatePreset("last_7_days", timeZone);
    return {
      ...r,
      label: `${fmtSlashDate(r.startDate)} – ${fmtSlashDate(r.endDate)}`,
      periodKey: `7d:${r.endDate}`,
    };
  }
  if (mode === "last_month") {
    const r = resolveDatePreset("last_month", timeZone);
    const p = parseYmd(r.startDate);
    return {
      ...r,
      label: `${fmtSlashDate(r.startDate)} – ${fmtSlashDate(r.endDate)}`,
      periodKey: p
        ? `mo:${formatYmd({ year: p.year, month: p.month, day: 1 }).slice(0, 7)}`
        : `mo:${r.startDate}`,
    };
  }
  const r = resolveDatePreset("this_month", timeZone);
  return {
    ...r,
    label: `${fmtSlashDate(r.startDate)} – ${fmtSlashDate(r.endDate)}`,
    periodKey: `mtd:${r.endDate}`,
  };
}

export interface BuiltReportPackage {
  pdfBuffer: Buffer;
  pdfFilename: string;
  summaryText: string;
  summaryHtml: string;
  metrics: { label: string; value: string }[];
}

export function buildServerReportPackage(input: {
  property: PropertyConfig;
  template: ReportTemplate;
  rows: NormalizedRow[];
  startDate: string;
  endDate: string;
  dateRangeLabel: string;
  portalUrl?: string;
}): BuiltReportPackage {
  const { property, template, rows, dateRangeLabel, portalUrl } = input;
  const currency = property.currency || "USD";
  const sym = currency === "USD" ? "$" : `${currency} `;
  const metrics: { label: string; value: string }[] = [];

  let pdfBuffer: Buffer;

  if (template.dataset === "pos_checks") {
    const byFolio = new Map<number, NormalizedRow[]>();
    for (const r of rows) {
      const fid = Number(r.folio_id ?? 0);
      if (!byFolio.has(fid)) byFolio.set(fid, []);
      byFolio.get(fid)!.push(r);
    }

    const folios = Array.from(byFolio.entries())
      .map(([fid, lines]) => {
        const first = lines[0] ?? {};
        const items = lines.filter((l) => l.line_type !== "Settlement");
        const total = Number(
          items.reduce((s, l) => s + Number(l.extended_amt ?? 0), 0).toFixed(2)
        );
        const qty = Number(
          items.reduce((s, l) => s + Number(l.qty ?? 0), 0).toFixed(2)
        );
        return {
          folioId: fid,
          date: String(first.check_date ?? ""),
          time: String(first.check_time ?? ""),
          employee: String(first.employee ?? "—"),
          guestCount: Number(first.guest_count ?? 0),
          roomNo: String(first.room_no ?? ""),
          total,
          qty,
          lines,
        };
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) ||
          a.time.localeCompare(b.time) ||
          a.folioId - b.folioId
      );

    const totalFolios = folios.length;
    const totalSales = Number(
      folios.reduce((s, f) => s + f.total, 0).toFixed(2)
    );
    const totalItems = Number(
      folios.reduce((s, f) => s + f.qty, 0).toFixed(2)
    );
    const totalGuests = folios.reduce(
      (s, f) => s + (f.guestCount > 0 ? f.guestCount : 0),
      0
    );

    metrics.push(
      { label: "Total Folios (Bills)", value: String(totalFolios) },
      { label: "Total Items Sold", value: String(totalItems) },
      { label: "Total POS Sales", value: `${sym}${fmtMoney(totalSales)}` },
      { label: "Total Guests", value: String(totalGuests) }
    );

    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(`${template.name} — ${property.name}`, 32, 34);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Date: ${dateRangeLabel}  |  Total Folios: ${totalFolios}  |  Total Sales: ${sym}${fmtMoney(totalSales)}  |  Currency: ${currency}`,
      32,
      50
    );

    const body: (string | number | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] = [];
    for (const f of folios) {
      body.push([
        { content: `Folio: ${f.folioId}`, styles: { fontStyle: "bold", fillColor: [241, 245, 249] } },
        { content: `Employee: ${f.employee}`, colSpan: 2, styles: { fontStyle: "bold", fillColor: [241, 245, 249] } },
        { content: `Guests: ${f.guestCount > 0 ? f.guestCount : f.roomNo && f.roomNo !== "—" ? `Rm ${f.roomNo}` : "—"}`, colSpan: 2, styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
        { content: "Folio Total:", colSpan: 2, styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
        { content: fmtMoney(f.total), styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
      ]);
      for (const l of f.lines) {
        body.push([
          String(l.item_code ?? ""),
          String(l.description ?? ""),
          fmtUsDate(String(l.check_date ?? "")),
          String(l.check_time ?? ""),
          String(l.qty ?? 0),
          fmtMoney(Number(l.unit_price ?? 0)),
          fmtMoney(Number(l.discounts ?? 0)),
          fmtMoney(Number(l.extended_amt ?? 0)),
        ]);
      }
    }
    body.push([
      { content: `Total Folios: ${totalFolios}`, colSpan: 3, styles: { fontStyle: "bold", fillColor: [226, 232, 240] } },
      { content: `Total Guests: ${totalGuests}`, colSpan: 3, styles: { fontStyle: "bold", halign: "center", fillColor: [226, 232, 240] } },
      { content: `Total Sales: ${sym}${fmtMoney(totalSales)}`, colSpan: 2, styles: { fontStyle: "bold", halign: "right", fillColor: [226, 232, 240] } },
    ]);

    autoTable(doc, {
      startY: 64,
      margin: { left: 28, right: 28 },
      head: [["Item", "Description", "Date", "Time", "Qty", "Price", "Discounts", "Extended Amt"]],
      body,
      headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 7.5, cellPadding: 3 },
      columnStyles: {
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
      },
    });

    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  } else if (template.dataset === "night_audit") {
    const first = rows[0] ?? {};
    const dailyStats = rows.filter((r) => r.section === "Daily Stat");
    const cashier = rows.filter((r) => r.section === "Cashier");
    const deposits = rows.filter((r) => r.section === "Deposit");
    const itemSales = rows.filter((r) => r.section === "Item Sale");
    const extraCharges = rows.filter((r) => r.section === "Extra Charge");
    const inHouse = rows.filter((r) => r.section === "In-House Guest");
    const nextArr = rows.filter((r) => r.section === "Next Day Arrival");
    const nextDep = rows.filter((r) => r.section === "Next Day Departure");
    const cancels = rows.filter((r) => r.section === "Cancel / No-Show");
    const newRes = rows.filter((r) => r.section === "New Reservation");

    const revenue = Number(first.total_revenue ?? 0);
    const roomCharges = Number(first.room_charges ?? 0);
    const adr = Number(first.adr ?? 0);
    const revpar = Number(first.revpar ?? 0);
    const cap = Number(first.room_capacity ?? 0);
    const roomXNights = Number(first.room_nights_cap ?? 0);

    const extraChargesTotalAmt = extraCharges.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    metrics.push(
      { label: "In House", value: String(first.in_house_count ?? inHouse.length) },
      { label: "Arrivals / Departures", value: `${first.arrivals_count ?? 0} / ${first.departures_count ?? 0}` },
      { label: "Total Revenue", value: `${sym}${fmtMoney(revenue)}` },
      { label: "Room Charges", value: `${sym}${fmtMoney(roomCharges)}` },
      ...(extraChargesTotalAmt !== 0
        ? [{ label: "Extra Charges", value: `${sym}${fmtMoney(extraChargesTotalAmt)}` }]
        : []),
      { label: "ADR / REVPAR", value: `${sym}${fmtMoney(adr)} / ${sym}${fmtMoney(revpar)}` },
      { label: "New Reservations", value: `${first.new_res_count ?? newRes.length} (${sym}${fmtMoney(Number(first.new_res_rev ?? 0))})` }
    );

    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const pageW = 595.28;
    const margin = 32;
    doc.setFillColor(14, 165, 233);
    doc.rect(pageW - margin - 230, 24, 230, 22, "F");
    doc.setTextColor(255);
    doc.setFontSize(12);
    doc.text("Night Audit Report", pageW - margin - 10, 39, { align: "right" });
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.text(`${property.name} (${currency})`, margin, 40);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Date: ${dateRangeLabel}  |  Nights: ${first.period_nights ?? 1}  |  Rooms: ${cap} (${first.rented_rooms ?? 0} rented, ${first.blocked_rooms ?? 0} blocked)`,
      margin,
      56
    );

    const lastDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
    autoTable(doc, {
      startY: 70,
      margin: { left: margin, right: margin },
      head: [["In House", "Arrivals", "Departures", "Revenue", "ADR", "REVPAR"]],
      body: [[
        String(first.in_house_count ?? 0),
        String(first.arrivals_count ?? 0),
        String(first.departures_count ?? 0),
        fmtMoney(revenue),
        fmtMoney(adr),
        fmtMoney(revpar),
      ]],
      theme: "grid",
      headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontSize: 8.5 },
      bodyStyles: { lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontStyle: "bold", fontSize: 10 },
    });

    autoTable(doc, {
      startY: (lastDoc.lastAutoTable?.finalY ?? 120) + 6,
      margin: { left: margin, right: margin },
      head: [["Room Charges", "Room x Nights", "Cancel/NoShow", "Cancel Rev.", "New Res.", "New Res. Rev."]],
      body: [[
        fmtMoney(roomCharges),
        String(roomXNights),
        String(first.cancel_noshow_count ?? 0),
        fmtMoney(Number(first.cancel_noshow_rev ?? 0)),
        String(first.new_res_count ?? 0),
        fmtMoney(Number(first.new_res_rev ?? 0)),
      ]],
      theme: "grid",
      headStyles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontSize: 8 },
      bodyStyles: { lineColor: [220, 38, 38], lineWidth: 1, halign: "center", fontStyle: "bold", fontSize: 9.5 },
    });

    const dailyTotal = dailyStats.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    autoTable(doc, {
      startY: (lastDoc.lastAutoTable?.finalY ?? 180) + 14,
      margin: { left: margin, right: margin },
      head: [["Daily Statistics", "Revenue", "Total"]],
      body: [
        ...dailyStats.map((d) => [String(d.stat_label ?? "RENT"), fmtMoney(Number(d.amount ?? 0)), fmtMoney(Number(d.amount ?? 0))]),
        ["Total", fmtMoney(dailyTotal), fmtMoney(dailyTotal)],
      ],
      headStyles: { fillColor: [186, 230, 253], textColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 8 },
    });

    const cashierTot = cashier.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    const depTot = deposits.reduce((s, r) => s + Number(r.amount ?? 0), 0);
    autoTable(doc, {
      startY: (lastDoc.lastAutoTable?.finalY ?? 260) + 14,
      margin: { left: margin, right: margin },
      head: [["Cashier Type", "Amount", "Deposits Type", "Amount"]],
      body: [
        ...Array.from({ length: Math.max(cashier.length, deposits.length, 1) }, (_, i) => [
          String(cashier[i]?.stat_label ?? ""),
          cashier[i] ? fmtMoney(Number(cashier[i].amount ?? 0)) : "",
          String(deposits[i]?.stat_label ?? ""),
          deposits[i] ? fmtMoney(Number(deposits[i].amount ?? 0)) : "",
        ]),
        ["Total", fmtMoney(cashierTot), "Total", fmtMoney(depTot)],
      ],
      headStyles: { fillColor: [199, 210, 254], textColor: [15, 23, 42], fontSize: 8.5 },
      bodyStyles: { fontSize: 7.5 },
    });

    // Item Sales (POS / F&B)
    {
      const itAmt = itemSales.reduce((s, r) => s + Number(r.amount ?? 0), 0);
      const itQty = itemSales.reduce((s, r) => s + Number(r.qty ?? 0), 0);
      autoTable(doc, {
        startY: (lastDoc.lastAutoTable?.finalY ?? 360) + 14,
        margin: { left: margin, right: margin },
        head: [["Item Sales (POS)", "Category", "Qty", "Amount"]],
        body:
          itemSales.length === 0
            ? [
                [
                  {
                    content: "No POS item sales posted for this period",
                    colSpan: 4,
                    styles: { halign: "center" as const, textColor: [100, 116, 139] as [number, number, number] },
                  },
                ],
              ]
            : [
                ...itemSales.map((it) => [
                  String(it.product ?? ""),
                  String(it.category_name ?? ""),
                  { content: String(it.qty ?? 0), styles: { halign: "right" as const } },
                  { content: fmtMoney(Number(it.amount ?? 0)), styles: { halign: "right" as const } },
                ]),
                [
                  { content: "Total Item Sales", colSpan: 2, styles: { fontStyle: "bold" as const, fillColor: [241, 245, 249] as [number, number, number] } },
                  { content: String(itQty), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [241, 245, 249] as [number, number, number] } },
                  { content: fmtMoney(itAmt), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [241, 245, 249] as [number, number, number] } },
                ],
              ],
        columnStyles: {
          2: { halign: "right" },
          3: { halign: "right" },
        },
        headStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontSize: 8 },
        bodyStyles: { fontSize: 7.5 },
      });
    }

    // Extra Charge (Add-ons & Other Non-POS Charges)
    {
      const exAmt = extraCharges.reduce((s, r) => s + Number(r.amount ?? 0), 0);
      const exQty = extraCharges.reduce((s, r) => s + Number(r.qty ?? 0), 0);
      autoTable(doc, {
        startY: (lastDoc.lastAutoTable?.finalY ?? 420) + 14,
        margin: { left: margin, right: margin },
        head: [["Extra Charge", "Category / Type", "Qty", "Amount"]],
        body:
          extraCharges.length === 0
            ? [
                [
                  {
                    content: "No extra charges or add-ons posted for this period",
                    colSpan: 4,
                    styles: { halign: "center" as const, textColor: [100, 116, 139] as [number, number, number] },
                  },
                ],
              ]
            : [
                ...extraCharges.map((ex) => [
                  String(ex.product ?? ""),
                  String(ex.category_name ?? ""),
                  { content: String(ex.qty ?? 0), styles: { halign: "right" as const } },
                  { content: fmtMoney(Number(ex.amount ?? 0)), styles: { halign: "right" as const } },
                ]),
                [
                  { content: "Total Extra Charges", colSpan: 2, styles: { fontStyle: "bold" as const, fillColor: [254, 243, 199] as [number, number, number] } },
                  { content: String(exQty), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [254, 243, 199] as [number, number, number] } },
                  { content: fmtMoney(exAmt), styles: { fontStyle: "bold" as const, halign: "right" as const, fillColor: [254, 243, 199] as [number, number, number] } },
                ],
              ],
        columnStyles: {
          2: { halign: "right" },
          3: { halign: "right" },
        },
        headStyles: { fillColor: [254, 243, 199], textColor: [15, 23, 42], fontSize: 8 },
        bodyStyles: { fontSize: 7.5 },
      });
    }

    const addList = (title: string, list: NormalizedRow[], rgb: [number, number, number], roomTypeCol = false) => {
      doc.addPage();
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(`${title} (${list.length})`, margin, 36);
      const head = roomTypeCol
        ? [["First Name", "Last Name", "Room Type", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"]]
        : [["First Name", "Last Name", "Room", "Total", "Rate", "Occ.", "Arrival", "Departure", "Source"]];
      const body =
        list.length === 0
          ? [[{ content: "No records", colSpan: head[0].length, styles: { halign: "center" as const } }]]
          : list.map((r) =>
              roomTypeCol
                ? [String(r.firstname ?? ""), String(r.lastname ?? ""), String(r.roomtype ?? ""), String(r.roomno ?? ""), fmtMoney(Number(r.total_amount ?? 0)), fmtMoney(Number(r.rate ?? 0)), String(r.occupancy ?? 0), fmtShortDate(String(r.cindate ?? "")), fmtShortDate(String(r.coutdate ?? "")), String(r.source ?? "")]
                : [String(r.firstname ?? ""), String(r.lastname ?? ""), String(r.roomno ?? ""), fmtMoney(Number(r.total_amount ?? 0)), fmtMoney(Number(r.rate ?? 0)), String(r.occupancy ?? 0), fmtShortDate(String(r.cindate ?? "")), fmtShortDate(String(r.coutdate ?? "")), String(r.source ?? "")]
            );
      autoTable(doc, {
        startY: 46,
        margin: { left: margin, right: margin },
        head,
        body,
        headStyles: { fillColor: rgb, textColor: [15, 23, 42], fontSize: 7.5 },
        bodyStyles: { fontSize: 7 },
      });
    };

    addList("In-House guest list", inHouse, [199, 210, 254]);
    addList("Next Days Arrivals", nextArr, [167, 243, 208]);
    addList("Next Days Departures", nextDep, [254, 205, 211]);
    addList("Cancellations & NoShows", cancels, [254, 240, 138]);
    addList("New Reservations", newRes, [254, 205, 211], true);

    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  } else if (template.dataset === "breakfast_breakdown") {
    const monthsLong = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthsShort = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const bfDate = String(rows[0]?.breakfast_date ?? input.startDate);
    const dm = bfDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const titleDate = dm ? `${Number(dm[3])} ${monthsLong[Number(dm[2]) - 1] ?? dm[2]} ${dm[1]}` : bfDate;

    let occupied = 0, outToday = 0, realA = 0, realK = 0, bfA = 0, bfK = 0;
    const occupiedRows = rows.filter((r) => Boolean(r.is_occupied));
    const body = occupiedRows.map((r) => {
      const occ = true;
      if (occ) {
        occupied += 1;
        if (r.is_checking_out) outToday += 1;
      }
      const ra = occ ? Number(r.real_adult ?? 0) : 0;
      const rk = occ ? Number(r.real_kid ?? 0) : 0;
      const ba = occ ? Number(r.bf_adult ?? 0) : 0;
      const bk = occ ? Number(r.bf_kid ?? 0) : 0;
      realA += ra; realK += rk; bfA += ba; bfK += bk;
      const cm = String(r.coutdate ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
      const coutStr = occ && cm ? `${cm[3]}-${monthsShort[Number(cm[2]) - 1] ?? cm[2]}-${cm[1].slice(2)}` : "";
      const promo = String(r.promo_note ?? "").trim();
      return [
        occ ? String(r.guest_name ?? "") : "",
        String(r.roomno ?? ""),
        ra > 0 ? String(ra) : "",
        rk > 0 ? String(rk) : "",
        occ ? (ba > 0 ? String(ba) : bk === 0 ? "RO" : "") : "",
        bk > 0 ? String(bk) : "",
        occ ? String(r.nationality ?? "") : "",
        occ ? `${String(r.company ?? "")}${promo ? `\n${promo}` : ""}` : "",
        coutStr,
      ];
    });

    body.push([
      "", "TOTAL", String(realA), String(realK), String(bfA), String(bfK), "", "", "",
    ]);

    metrics.push(
      { label: "Occupied Rooms", value: String(occupied) },
      { label: "Real of Pax", value: `${realA} Adult / ${realK} Kid` },
      { label: "Breakfast Include", value: `${bfA} Adult / ${bfK} Kid` },
      { label: "Checking Out Today", value: String(outToday) }
    );

    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    doc.setFontSize(14);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.text(`List Breakfast Break down ${titleDate}`, 595.28 / 2, 38, { align: "center" });

    autoTable(doc, {
      startY: 52,
      margin: { left: 24, right: 24 },
      head: [
        [
          { content: "Name", rowSpan: 2 },
          { content: "Room Nº", rowSpan: 2 },
          { content: "Real of Pax", colSpan: 2 },
          { content: "Breakfast Include", colSpan: 2 },
          { content: "Nationality", rowSpan: 2 },
          { content: "Company", rowSpan: 2 },
          { content: "Checking Out", rowSpan: 2 },
        ],
        ["Adult", "Kid", "Adult", "Kid"],
      ],
      body,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 3, halign: "center", lineColor: [0, 0, 0], lineWidth: 0.7, textColor: [0, 0, 0] },
      headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: "bold" },
    });

    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  } else if (template.dataset === "revenue_analysis") {
    const rtRows = rows.filter((r) => r.section === "Room Type Analysis");
    const dayRows = rows.filter((r) => r.section === "Daily Analysis");
    const first = rows[0] ?? {};
    const periodStart = String(first.period_start ?? input.startDate);
    const periodEnd = String(first.period_end ?? input.endDate);
    const nights = Math.max(1, Number(first.nights ?? (dayRows.length || 1)));

    const rtTotalRoom = rtRows.reduce((s, r) => s + Number(r.total_room ?? 0), 0);
    const rtRented = rtRows.reduce((s, r) => s + Number(r.rented ?? 0), 0);
    const rtAvail = rtTotalRoom - rtRented;
    const rtRev = Number(rtRows.reduce((s, r) => s + Number(r.revenue ?? 0), 0).toFixed(2));
    const rtAdr = rtRented > 0 ? rtRev / rtRented : 0;
    const rtOcp = rtTotalRoom > 0 ? (rtRented / rtTotalRoom) * 100 : 0;
    const rtRevPar = rtTotalRoom > 0 ? rtRev / rtTotalRoom : 0;

    metrics.push(
      { label: "Total Room Nights", value: String(rtTotalRoom) },
      { label: "Rented / Available", value: `${rtRented} / ${rtAvail}` },
      { label: "Occupancy", value: `${rtOcp.toFixed(1)}%` },
      { label: "Room Revenue", value: `${sym}${fmtMoney(rtRev)}` },
      { label: "ADR / RevPAR", value: `${sym}${fmtMoney(rtAdr)} / ${sym}${fmtMoney(rtRevPar)}` }
    );

    const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const pageW = 595.28;
    const margin = 28;
    doc.setFillColor(14, 165, 233);
    doc.rect(pageW - margin - 230, 22, 230, 20, "F");
    doc.setTextColor(255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Revenue Analysis", pageW - margin - 10, 36, { align: "right" });

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    doc.text(`${property.name} (${currency})`, margin, 50);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Starting Date: ${fmtSlashDate(periodStart)}   Ending Date: ${fmtSlashDate(periodEnd)}   Nights: ${nights}`, margin, 68);

    const lastDoc = doc as unknown as { lastAutoTable?: { finalY?: number } };
    autoTable(doc, {
      startY: 84,
      margin: { left: margin, right: margin },
      head: [[
        "Room Type",
        { content: "Total Room", styles: { halign: "center" } },
        { content: "Rented", styles: { halign: "center" } },
        { content: "Available", styles: { halign: "center" } },
        { content: "Revenue", styles: { halign: "right" } },
        { content: "ADR", styles: { halign: "right" } },
        { content: "Ocp", styles: { halign: "right" } },
        { content: "RevPar", styles: { halign: "right" } },
      ]],
      body: [
        ...rtRows.map((r) => [
          String(r.room_type ?? ""),
          String(r.total_room ?? 0),
          String(r.rented ?? 0),
          String(r.available ?? 0),
          fmtMoney(Number(r.revenue ?? 0)),
          fmtMoney(Number(r.adr ?? 0)),
          `${Number(r.ocp ?? 0).toFixed(1)}%`,
          fmtMoney(Number(r.revpar ?? 0)),
        ]),
        ["Total", String(rtTotalRoom), String(rtRented), String(rtAvail), fmtMoney(rtRev), fmtMoney(rtAdr), `${rtOcp.toFixed(1)}%`, fmtMoney(rtRevPar)],
      ],
      theme: "plain",
      styles: { fontSize: 8, cellPadding: 3, textColor: [15, 23, 42] },
      headStyles: { fontStyle: "bold", lineWidth: { bottom: 0.8 }, lineColor: [51, 65, 85] },
      columnStyles: {
        1: { halign: "center" },
        2: { halign: "center" },
        3: { halign: "center" },
        4: { halign: "right" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
      },
    });

    autoTable(doc, {
      startY: (lastDoc.lastAutoTable?.finalY ?? 260) + 18,
      margin: { left: margin, right: margin },
      head: [[
        "Date",
        "Day",
        { content: "Total Room", styles: { halign: "center" } },
        { content: "Rented", styles: { halign: "center" } },
        { content: "Available", styles: { halign: "center" } },
        { content: "Revenue", styles: { halign: "right" } },
        { content: "ADR", styles: { halign: "right" } },
        { content: "Ocp", styles: { halign: "right" } },
        { content: "RevPAR", styles: { halign: "right" } },
      ]],
      body: dayRows.map((d) => [
        fmtSlashDate(String(d.date ?? "")),
        String(d.day_name ?? ""),
        String(d.total_room ?? 0),
        String(d.rented ?? 0),
        String(d.available ?? 0),
        fmtMoney(Number(d.revenue ?? 0)),
        fmtMoney(Number(d.adr ?? 0)),
        `${Number(d.ocp ?? 0).toFixed(1)}%`,
        fmtMoney(Number(d.revpar ?? 0)),
      ]),
      theme: "plain",
      styles: { fontSize: 8, cellPadding: 3, textColor: [15, 23, 42] },
      headStyles: { fontStyle: "bold", lineWidth: { bottom: 0.8 }, lineColor: [51, 65, 85] },
      columnStyles: {
        2: { halign: "center" },
        3: { halign: "center" },
        4: { halign: "center" },
        5: { halign: "right" },
        6: { halign: "right" },
        7: { halign: "right" },
        8: { halign: "right" },
      },
    });

    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  } else if (template.dataset === "history_forecast") {
    const hf = parseHistoryForecastRows(rows);
    metrics.push(
      { label: "Total Occupied", value: `${hf.grandTotals.totalOcc} (Hist ${hf.historyTotals.totalOcc} / Fcast ${hf.forecastTotals.totalOcc})` },
      { label: "Occupancy %", value: `${hf.grandTotals.occPct.toFixed(2)}%` },
      { label: "Room Revenue", value: `${sym}${fmtMoney(hf.grandTotals.roomRevenue)}` },
      { label: "Average Rate (ADR)", value: `${sym}${fmtMoney(hf.grandTotals.adr)}` }
    );
    const doc = buildHistoryForecastPdfDoc({
      propertyName: property.name,
      rows,
    });
    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  } else {
    // Generic branded PDF for any future custom report template
    const def = DATASET_DEFINITIONS[template.dataset];
    const cols = template.visibleColumns.map((k) => {
      const f = def?.fields.find((item) => item.key === k);
      return { key: k, label: template.columnAliases[k] || f?.label || k };
    });
    metrics.push({ label: "Total Rows", value: String(rows.length) });

    const doc = new jsPDF({
      orientation: cols.length > 6 ? "landscape" : "portrait",
      unit: "pt",
      format: "a4",
    });
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(`${template.name} — ${property.name}`, 32, 36);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Date: ${dateRangeLabel}  |  Rows: ${rows.length}`, 32, 52);

    autoTable(doc, {
      startY: 66,
      margin: { left: 28, right: 28 },
      head: [cols.map((c) => c.label)],
      body: rows.slice(0, 500).map((r) => cols.map((c) => String(r[c.key] ?? "—"))),
      headStyles: { fillColor: [2, 132, 199], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7 },
    });

    pdfBuffer = Buffer.from(doc.output("arraybuffer"));
  }

  // Build crisp summary text (Telegram) & branded HTML (Email)
  const textLines = [
    `📊 ${template.name}`,
    `🏨 ${property.name} (${property.code})`,
    `📅 ${dateRangeLabel}`,
    "",
    ...metrics.map((m) => `• ${m.label}: ${m.value}`),
  ];
  if (portalUrl) {
    textLines.push("", `🔗 Open Live Report: ${portalUrl}`);
  }
  const summaryText = textLines.join("\n");

  const metricCardsHtml = metrics
    .map(
      (m) => `
      <td style="padding:10px 12px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;vertical-align:top;">
        <div style="font-size:11px;color:#64748b;margin-bottom:4px;">${escapeHtml(m.label)}</div>
        <div style="font-size:16px;font-weight:700;color:#0f172a;font-family:monospace;">${escapeHtml(m.value)}</div>
      </td>`
    )
    .join("");

  const summaryHtml = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden;">
      <div style="background:linear-gradient(120deg,#0284c7,#2563eb);padding:20px 24px;color:#ffffff;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;opacity:0.85;">Automated PMS Report</div>
        <div style="font-size:20px;font-weight:700;margin-top:4px;">${escapeHtml(template.name)}</div>
        <div style="font-size:13px;opacity:0.92;margin-top:4px;">${escapeHtml(property.name)} (${escapeHtml(property.code)}) · ${escapeHtml(dateRangeLabel)}</div>
      </div>
      <div style="padding:20px 24px;">
        <p style="font-size:13px;color:#334155;margin:0 0 14px;">Here is your scheduled summary report. The full PDF is attached to this email.</p>
        <table style="width:100%;border-collapse:separate;border-spacing:6px;">
          <tr>${metricCardsHtml}</tr>
        </table>
        ${
          portalUrl
            ? `<div style="margin-top:20px;">
                <a href="${escapeHtml(portalUrl)}" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:10px 18px;border-radius:8px;">Open Live Hotel Portal &rarr;</a>
              </div>`
            : ""
        }
        <p style="font-size:11px;color:#94a3b8;margin-top:22px;border-top:1px solid #e2e8f0;padding-top:12px;">Sent automatically by Report Studio · Only your hotel's data is accessible from your private link.</p>
      </div>
    </div>`;

  return {
    pdfBuffer,
    pdfFilename: safeFile(`${property.code}-${template.name}`),
    summaryText,
    summaryHtml,
    metrics,
  };
}
