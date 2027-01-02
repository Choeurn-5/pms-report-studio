import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { getYmdWeekdayShort } from "@/lib/datasets";
import type { NormalizedRow } from "@/types/pms";

export interface HistoryForecastDayItem {
  section: "History" | "Forecast";
  dateYmd: string;
  dateShort: string; // MM-DD-YY (matches OPERA history_forecast PDF)
  dayName: string;
  totalOcc: number;
  arrRooms: number;
  compRooms: number;
  houseUse: number;
  deductIndiv: number;
  nonDedIndiv: number;
  deductGroup: number;
  nonDedGroup: number;
  occPct: number;
  roomRevenue: number;
  adr: number;
  depRooms: number;
  dayUseRooms: number;
  noShowRooms: number;
  oooRooms: number;
  adlChl: number;
  availableRooms: number;
}

export interface HistoryForecastTotals {
  nights: number;
  totalOcc: number;
  arrRooms: number;
  compRooms: number;
  houseUse: number;
  deductIndiv: number;
  nonDedIndiv: number;
  deductGroup: number;
  nonDedGroup: number;
  occPct: number;
  roomRevenue: number;
  adr: number;
  depRooms: number;
  dayUseRooms: number;
  noShowRooms: number;
  oooRooms: number;
  adlChl: number;
  availableRoomNights: number;
}

export interface HistoryForecastParsed {
  periodStart: string;
  periodEnd: string;
  todayYmd: string;
  nights: number;
  physicalRooms: number;
  historyRows: HistoryForecastDayItem[];
  historyTotals: HistoryForecastTotals;
  forecastRows: HistoryForecastDayItem[];
  forecastTotals: HistoryForecastTotals;
  grandTotals: HistoryForecastTotals;
}

export function formatHfMmDdYy(ymd: string): string {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return ymd || "—";
  return `${m[2]}-${m[3]}-${m[1].slice(2)}`;
}

export function calcHistoryForecastTotals(
  items: HistoryForecastDayItem[]
): HistoryForecastTotals {
  const nights = items.length;
  const totalOcc = items.reduce((s, r) => s + r.totalOcc, 0);
  const arrRooms = items.reduce((s, r) => s + r.arrRooms, 0);
  const compRooms = items.reduce((s, r) => s + r.compRooms, 0);
  const houseUse = items.reduce((s, r) => s + r.houseUse, 0);
  const deductIndiv = items.reduce((s, r) => s + r.deductIndiv, 0);
  const nonDedIndiv = items.reduce((s, r) => s + r.nonDedIndiv, 0);
  const deductGroup = items.reduce((s, r) => s + r.deductGroup, 0);
  const nonDedGroup = items.reduce((s, r) => s + r.nonDedGroup, 0);
  const depRooms = items.reduce((s, r) => s + r.depRooms, 0);
  const dayUseRooms = items.reduce((s, r) => s + r.dayUseRooms, 0);
  const noShowRooms = items.reduce((s, r) => s + r.noShowRooms, 0);
  const oooRooms = items.reduce((s, r) => s + r.oooRooms, 0);
  const adlChl = items.reduce((s, r) => s + r.adlChl, 0);
  const availableRoomNights = items.reduce((s, r) => s + r.availableRooms, 0);

  const roomRevenue = Number(
    items.reduce((s, r) => s + r.roomRevenue, 0).toFixed(2)
  );
  const occPct =
    availableRoomNights > 0
      ? Number(((totalOcc / availableRoomNights) * 100).toFixed(2))
      : 0;
  const adr = totalOcc > 0 ? Number((roomRevenue / totalOcc).toFixed(2)) : 0;

  return {
    nights,
    totalOcc,
    arrRooms,
    compRooms,
    houseUse,
    deductIndiv,
    nonDedIndiv,
    deductGroup,
    nonDedGroup,
    occPct,
    roomRevenue,
    adr,
    depRooms,
    dayUseRooms,
    noShowRooms,
    oooRooms,
    adlChl,
    availableRoomNights,
  };
}

export function parseHistoryForecastRows(
  rows: NormalizedRow[]
): HistoryForecastParsed {
  const first = rows[0] ?? {};
  const historyRows: HistoryForecastDayItem[] = [];
  const forecastRows: HistoryForecastDayItem[] = [];

  for (const r of rows) {
    const ymd = String(r.date ?? "");
    const section =
      String(r.section ?? "Forecast") === "History" ? "History" : "Forecast";
    const item: HistoryForecastDayItem = {
      section,
      dateYmd: ymd,
      dateShort: formatHfMmDdYy(ymd),
      dayName: String(r.day_name || getYmdWeekdayShort(ymd)),
      totalOcc: Number(r.total_occ ?? 0),
      arrRooms: Number(r.arr_rooms ?? 0),
      compRooms: Number(r.comp_rooms ?? 0),
      houseUse: Number(r.house_use ?? 0),
      deductIndiv: Number(r.deduct_indiv ?? 0),
      nonDedIndiv: Number(r.non_ded_indiv ?? 0),
      deductGroup: Number(r.deduct_group ?? 0),
      nonDedGroup: Number(r.non_ded_group ?? 0),
      occPct: Number(r.occ_pct ?? 0),
      roomRevenue: Number(Number(r.room_revenue ?? 0).toFixed(2)),
      adr: Number(Number(r.adr ?? 0).toFixed(2)),
      depRooms: Number(r.dep_rooms ?? 0),
      dayUseRooms: Number(r.day_use_rooms ?? 0),
      noShowRooms: Number(r.no_show_rooms ?? 0),
      oooRooms: Number(r.ooo_rooms ?? 0),
      adlChl: Number(r.adl_chl ?? 0),
      availableRooms: Number(r.available_rooms ?? r.physical_rooms ?? 0),
    };

    if (section === "History") historyRows.push(item);
    else forecastRows.push(item);
  }

  const allItems = [...historyRows, ...forecastRows];
  return {
    periodStart: String(first.period_start ?? allItems[0]?.dateYmd ?? ""),
    periodEnd: String(
      first.period_end ?? allItems[allItems.length - 1]?.dateYmd ?? ""
    ),
    todayYmd: String(first.today_ymd ?? ""),
    nights: Math.max(1, Number(first.nights ?? (allItems.length || 1))),
    physicalRooms: Number(first.physical_rooms ?? 0),
    historyRows,
    historyTotals: calcHistoryForecastTotals(historyRows),
    forecastRows,
    forecastTotals: calcHistoryForecastTotals(forecastRows),
    grandTotals: calcHistoryForecastTotals(allItems),
  };
}

function fmtPdfMoney(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function toPdfDayRow(item: HistoryForecastDayItem, isForecast: boolean): string[] {
  return [
    `${item.dateShort} ${item.dayName}`,
    String(item.totalOcc),
    String(item.arrRooms),
    String(item.compRooms),
    String(item.houseUse),
    String(item.deductIndiv),
    String(item.nonDedIndiv),
    String(item.deductGroup),
    String(item.nonDedGroup),
    `${item.occPct.toFixed(2)}%`,
    fmtPdfMoney(item.roomRevenue),
    fmtPdfMoney(item.adr),
    String(item.depRooms),
    String(item.dayUseRooms),
    isForecast && item.noShowRooms === 0 ? "" : String(item.noShowRooms),
    String(item.oooRooms),
    String(item.adlChl),
  ];
}

function toPdfSummaryRow(
  label: string,
  t: HistoryForecastTotals,
  isGrand = false
) {
  const borderWidth = isGrand ? { top: 1, bottom: 1 } : { top: 0.6, bottom: 0.6 };
  const style = {
    fontStyle: "bold" as const,
    lineWidth: borderWidth,
    lineColor: [30, 41, 59] as [number, number, number],
  };
  const cells = [
    label,
    String(t.totalOcc),
    String(t.arrRooms),
    String(t.compRooms),
    String(t.houseUse),
    String(t.deductIndiv),
    String(t.nonDedIndiv),
    String(t.deductGroup),
    String(t.nonDedGroup),
    `${t.occPct.toFixed(2)}%`,
    fmtPdfMoney(t.roomRevenue),
    fmtPdfMoney(t.adr),
    String(t.depRooms),
    String(t.dayUseRooms),
    String(t.noShowRooms),
    String(t.oooRooms),
    String(t.adlChl),
  ];
  return cells.map((content) => ({ content, styles: style }));
}

export function buildHistoryForecastPdfDoc(params: {
  propertyName: string;
  rows: NormalizedRow[];
}): jsPDF {
  const data = parseHistoryForecastRows(params.rows);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = 841.89;
  const pageH = 595.28;
  const margin = 24;

  const stampDate = formatHfMmDdYy(data.todayYmd || data.periodStart);
  const stampTime = new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Phnom_Penh",
  });

  const drawHeader = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(params.propertyName || "Property", pageW / 2, 24, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("History and Forecast", pageW / 2, 42, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(stampDate, pageW - margin, 22, { align: "right" });
    doc.text(stampTime, pageW - margin, 36, { align: "right" });
  };

  drawHeader();

  const body: (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] = [];
  if (data.historyRows.length > 0) {
    body.push([
      { content: "History", colSpan: 17, styles: { fontStyle: "bold", textColor: [15, 23, 42] } },
    ]);
    for (const r of data.historyRows) body.push(toPdfDayRow(r, false));
    body.push(toPdfSummaryRow("Subtotal", data.historyTotals));
  }
  if (data.forecastRows.length > 0) {
    body.push([
      { content: "Forecast", colSpan: 17, styles: { fontStyle: "bold", textColor: [15, 23, 42] } },
    ]);
    for (const r of data.forecastRows) body.push(toPdfDayRow(r, true));
    body.push(toPdfSummaryRow("Subtotal", data.forecastTotals));
  }
  body.push(toPdfSummaryRow("Total", data.grandTotals, true));

  const rightHeader = (text: string) => ({ content: text, styles: { halign: "right" as const } });

  autoTable(doc, {
    startY: 54,
    margin: { left: margin, right: margin, top: 54, bottom: 48 },
    head: [[
      "Date",
      rightHeader("Total\nOcc."),
      rightHeader("Arr.\nRooms"),
      rightHeader("Comp.\nRooms"),
      rightHeader("House\nUse"),
      rightHeader("Deduct\nIndiv."),
      rightHeader("Non-Ded.\nIndiv."),
      rightHeader("Deduct\nGroup"),
      rightHeader("Non-Ded.\nGroup"),
      rightHeader("Occ.%"),
      rightHeader("Room Revenue"),
      rightHeader("Average Rate"),
      rightHeader("Dep.\nRooms"),
      rightHeader("Day Use\nRooms"),
      rightHeader("No Show\nRooms"),
      rightHeader("OOO\nRooms"),
      rightHeader("Adl. &\nChl."),
    ]],
    body,
    theme: "plain",
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [15, 23, 42] },
    headStyles: {
      fontStyle: "bold",
      fontSize: 7.5,
      textColor: [15, 23, 42],
      lineWidth: { bottom: 0.8 },
      lineColor: [30, 41, 59],
    },
    columnStyles: {
      0: { cellWidth: 64 },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right" },
      9: { halign: "right" },
      10: { halign: "right" },
      11: { halign: "right" },
      12: { halign: "right" },
      13: { halign: "right" },
      14: { halign: "right" },
      15: { halign: "right" },
      16: { halign: "right" },
    },
    didDrawPage: () => {
      if (doc.getNumberOfPages() > 1) drawHeader();
    },
  });

  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Filter  From Date ${formatHfMmDdYy(data.periodStart)}  To Date ${formatHfMmDdYy(data.periodEnd)}   Pseudo Rooms N  Include House Use in Occ.% and ADR Y  Exclude OOO from Occ.% Y   Room Revenue Net`,
      margin,
      pageH - 26
    );
    doc.text(`Page ${p} of ${pageCount}`, pageW / 2, pageH - 14, { align: "center" });
    doc.text("history_forecast", pageW - margin, pageH - 14, { align: "right" });
  }

  return doc;
}
