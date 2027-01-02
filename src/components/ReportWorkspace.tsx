"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  Layers,
  Loader2,
  Lock,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BreakfastBreakdownView } from "@/components/BreakfastBreakdownView";
import { CustomizeModal } from "@/components/CustomizeModal";
import { DateRangePicker } from "@/components/DateRangePicker";
import { HistoryForecastView } from "@/components/HistoryForecastView";
import { NightAuditReportView } from "@/components/NightAuditReportView";
import { PosCheckReportView } from "@/components/PosCheckReportView";
import { ReportCharts } from "@/components/ReportCharts";
import { ReportTable, type TableColumnSpec } from "@/components/ReportTable";
import { RevenueAnalysisView } from "@/components/RevenueAnalysisView";
import { SaveTemplateDialog } from "@/components/SaveTemplateDialog";
import {
  decodeShareTemplate,
  encodeShareTemplate,
  loadBrowserProperties,
  loadBrowserTemplates,
  mergeProperties,
  mergeTemplates,
  saveBrowserTemplate,
} from "@/lib/client-store";
import {
  buildDynamicDatasetDefinition,
  DATASET_DEFINITIONS,
  isTemplateVisibleForProperty,
} from "@/lib/datasets";
import { resolveDatePreset, utcIsoToLocalHms } from "@/lib/dates";
import {
  exportBreakfastPdf,
  exportBreakfastXlsx,
  exportNightAuditPdf,
  exportNightAuditXlsx,
  exportPosChecksPdf,
  exportPosChecksXlsx,
  exportReportDelimited,
  exportReportJson,
  exportReportPdf,
  exportReportXlsx,
  exportHistoryForecastPdf,
  exportHistoryForecastXlsx,
  exportRevenueAnalysisPdf,
  exportRevenueAnalysisXlsx,
  type ExportPayload,
} from "@/lib/exporters";
import { applyCalculatedFields, applyFilterRules } from "@/lib/formula";
import {
  fetchUnlimitedPosChecksInBrowser,
  type PmsPagerProgress,
} from "@/lib/pms-pager";
import {
  recomputeRevenueFromCache,
  syncRevenueAnalysis,
  type RevenueSyncProgress,
} from "@/lib/revenue-sync";
import type {
  AggregationType,
  CalculatedFieldDef,
  ColumnType,
  DatasetKey,
  DatePreset,
  FilterOperator,
  FilterRule,
  KpiCardConfig,
  NormalizedRow,
  PublicPropertyConfig,
  ReportChartConfig,
  ReportTemplate,
} from "@/types/pms";

function computeAggregation(
  rows: NormalizedRow[],
  field: string,
  agg: AggregationType
): number {
  if (agg === "count") return rows.length;
  if (agg === "distinct") {
    const set = new Set(
      rows.map((r) => String(r[field] ?? "").trim()).filter(Boolean)
    );
    return set.size;
  }
  const nums = rows
    .map((r) => Number(r[field]))
    .filter((n) => Number.isFinite(n));
  if (nums.length === 0) return 0;
  if (agg === "sum") return nums.reduce((a, b) => a + b, 0);
  if (agg === "avg") return nums.reduce((a, b) => a + b, 0) / nums.length;
  if (agg === "min") return Math.min(...nums);
  if (agg === "max") return Math.max(...nums);
  return 0;
}

function formatKpiValue(
  value: number,
  format: "currency" | "number",
  currency: string
): string {
  if (format === "currency") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

const MULTI_TYPE_FIELDS = new Set([
  "product_all_types",
  "product_tags",
  "account_group_1",
  "account_group_2",
  "account_group_3",
]);

const FACET_FIELDS: Record<DatasetKey, string[]> = {
  combined_ledger: [
    "entry_type",
    "shiftname",
    "paytype",
    "source",
    "roomtype",
    "category_name",
    "pos_point_name",
    "staff_user",
    "charge_category",
    "account_scope",
  ],
  combined_reservations: [
    "state_label",
    "source",
    "roomtype",
    "country",
    "balance_status",
    "payment_methods",
    "roomno",
    "staff_user",
  ],
  combined_shifts: ["shiftname", "staff_user", "active", "started_day"],
  combined_daily: ["date"],
  pos_checks: [
    "employee",
    "pos_point_name",
    "category_name",
    "settlement_method",
    "product_name",
  ],
  night_audit: [
    "section",
    "roomtype",
    "source",
    "payment_method",
    "category_name",
    "state_label",
  ],
  breakfast_breakdown: [
    "breakfast_status",
    "company",
    "nationality",
    "is_checking_out",
    "is_occupied",
    "roomtype",
  ],
  revenue_analysis: ["section", "room_type", "day_name"],
  history_forecast: ["section", "day_name"],
  paymentsdb: [
    "paytype",
    "paymenttype",
    "staff_user",
    "account_scope",
    "is_credit_card",
    "is_deposit_tx",
    "room",
  ],
  reservationdetaileddb: [
    "state_label",
    "source",
    "roomtype",
    "country",
    "balance_status",
    "roomno",
    "staff_user",
  ],
  FullProductList: [
    "product_all_types",
    "account_group_1",
    "account_group_2",
    "account_group_3",
    "pos_point_name",
    "category_name",
    "sheet_sync_status",
    "product_enabled",
    "has_toppings",
    "tax_only_label",
    "service_charge_label",
    "account_code",
    "custom_product",
  ],
  chargesdb: [
    "charge_category",
    "typeofcharge",
    "whopays",
    "tax",
    "staff_user",
    "account_scope",
    "is_discount",
  ],
  shift_activations: ["shiftname", "staff_user", "active", "started_day"],
};

export function ReportWorkspace({
  mode,
  initialClientToken,
  initialPropertyId,
  initialTemplateId,
  initialPropertyToken,
  initialEncodedReport,
}: {
  mode: "studio" | "portal";
  initialClientToken?: string;
  initialPropertyId?: string;
  initialTemplateId?: string;
  initialPropertyToken?: string;
  initialEncodedReport?: string;
}) {
  const [properties, setProperties] = useState<PublicPropertyConfig[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [portalAccessError, setPortalAccessError] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  // Active report working config
  const [dataset, setDataset] = useState<DatasetKey>("pos_checks");
  const isDateOnlyFilter =
    dataset === "revenue_analysis" || dataset === "history_forecast";
  const [reportName, setReportName] = useState<string>(
    "POS Check Detail (Bills per Day)"
  );
  const [dateField, setDateField] = useState<string>("check_date");
  const [datePreset, setDatePreset] = useState<DatePreset>("today");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [visibleColumns, setVisibleColumns] = useState<string[]>([]);
  const [columnAliases, setColumnAliases] = useState<Record<string, string>>({});
  const [columnFormats, setColumnFormats] = useState<Record<string, ColumnType>>({});
  const [quickFilterFields, setQuickFilterFields] = useState<string[] | undefined>(
    undefined
  );
  const [calculatedFields, setCalculatedFields] = useState<CalculatedFieldDef[]>([]);
  const [filters, setFilters] = useState<FilterRule[]>([]);
  const [filterLogic, setFilterLogic] = useState<"AND" | "OR">("AND");
  const [groupBy, setGroupBy] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<{ field: string; desc: boolean } | null>(null);
  const [chart, setChart] = useState<ReportChartConfig>({
    type: "bar",
    xField: "paytype",
    yField: "net_amount",
    aggregation: "sum",
  });
  const [kpis, setKpis] = useState<KpiCardConfig[]>([]);

  // Quick interactive controls
  const [searchQuery, setSearchQuery] = useState("");
  const [facetValues, setFacetValues] = useState<Record<string, string>>({});
  const [quickRules, setQuickRules] = useState<FilterRule[]>([]);
  const [draftFilterField, setDraftFilterField] = useState<string>("");
  const [draftFilterOp, setDraftFilterOp] = useState<FilterOperator>("contains");
  const [draftFilterVal, setDraftFilterVal] = useState<string>("");
  const [showCharts, setShowCharts] = useState(false);
  const [liveSync, setLiveSync] = useState(true);
  const [posTableMode, setPosTableMode] = useState(false);

  // Data fetching states
  const [bootLoading, setBootLoading] = useState(true);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [rawRows, setRawRows] = useState<NormalizedRow[]>([]);
  const [fetchMeta, setFetchMeta] = useState<{
    pagesFetched: number;
    totalRawRows: number;
    truncated: boolean;
    fetchedAt: string;
  } | null>(null);
  const [revenueSyncProgress, setRevenueSyncProgress] =
    useState<RevenueSyncProgress | null>(null);
  const [syncBackendEnabled, setSyncBackendEnabled] = useState(false);
  const revenueAbortRef = useRef<AbortController | null>(null);
  const revenueSyncRunningRef = useRef(false);
  const [posPagerProgress, setPosPagerProgress] =
    useState<PmsPagerProgress | null>(null);
  const posPagerAbortRef = useRef<AbortController | null>(null);
  const [sheetSyncMeta, setSheetSyncMeta] = useState<{
    sheetConfigured: boolean;
    sheetUrl?: string;
    sheetError?: string;
    mappedCount: number;
    newCount: number;
    autoSyncedCount: number;
  } | null>(null);
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [sheetSyncResult, setSheetSyncResult] = useState<{
    ok?: boolean;
    message?: string;
    csvFallback?: string;
    activationUrl?: string;
    serviceAccountEmail?: string;
  } | null>(null);

  // Modals / Popovers
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [filtersPanelOpen, setFiltersPanelOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const selectedProperty = useMemo(
    () => properties.find((p) => p.id === selectedPropertyId) ?? properties[0],
    [properties, selectedPropertyId]
  );

  const datasetDef = useMemo(
    () => buildDynamicDatasetDefinition(DATASET_DEFINITIONS[dataset], rawRows),
    [dataset, rawRows]
  );

  const groupedAllFields = useMemo(() => {
    const order = [
      "Core",
      "Funds",
      "Reservations",
      "Charges",
      "Products",
      "Shifts",
      "Calculated",
      "Discovered",
    ];
    const map = new Map<string, { key: string; label: string }[]>();
    for (const f of datasetDef.fields) {
      const grp = f.sourceGroup || "Core";
      const list = map.get(grp) ?? [];
      list.push({ key: f.key, label: columnAliases[f.key] || f.label });
      map.set(grp, list);
    }
    for (const c of calculatedFields) {
      const list = map.get("Calculated") ?? [];
      list.push({ key: c.key, label: columnAliases[c.key] || c.label });
      map.set("Calculated", list);
    }
    return Array.from(map.entries()).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      if (ia === -1 && ib === -1) return a[0].localeCompare(b[0]);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [datasetDef.fields, calculatedFields, columnAliases]);

  const applyTemplateToWorkspace = useCallback(
    (tpl: ReportTemplate, propTimezone?: string) => {
      setSelectedTemplateId(tpl.id);
      setDataset(tpl.dataset);
      setReportName(tpl.name);
      setDateField(tpl.dateField);
      setDatePreset(tpl.defaultDatePreset);
      const resolved = resolveDatePreset(tpl.defaultDatePreset, propTimezone);
      setStartDate(resolved.startDate);
      setEndDate(resolved.endDate);
      setVisibleColumns(tpl.visibleColumns);
      setColumnAliases(tpl.columnAliases || {});
      setColumnFormats(tpl.columnFormats || {});
      setQuickFilterFields(tpl.quickFilterFields);
      setCalculatedFields(tpl.calculatedFields || []);
      setFilters(tpl.filters || []);
      setFilterLogic(tpl.filterLogic || "AND");
      setGroupBy(tpl.groupBy || null);
      setSortBy(tpl.sortBy ?? null);
      setChart(tpl.chart);
      setKpis(tpl.kpis || []);
      setFacetValues({});
      setQuickRules([]);
      setDraftFilterVal("");
      setSearchQuery("");
      setShowCharts(false);
      setPosTableMode(false);
    },
    []
  );

  // Initial load of properties & templates
  useEffect(() => {
    let active = true;
    async function loadBoot() {
      setBootLoading(true);
      setPortalAccessError(null);
      try {
        if (mode === "portal") {
          if (!initialClientToken && !initialPropertyToken && !initialPropertyId) {
            if (active) {
              setProperties([]);
              setTemplates([]);
              setPortalAccessError(
                "This Client Report Portal requires a private hotel link provided by your administrator."
              );
              setBootLoading(false);
            }
            return;
          }

          let props: PublicPropertyConfig[] = [];
          let isDurable = true;

          if (initialClientToken) {
            const propRes = await fetch(
              `/api/properties?clientToken=${encodeURIComponent(initialClientToken)}`,
              { cache: "no-store" }
            );
            const propJson = (await propRes.json()) as {
              properties?: PublicPropertyConfig[];
              health?: { persistent?: boolean };
              syncBackend?: boolean;
              error?: string;
            };
            if (active && propJson.syncBackend) setSyncBackendEnabled(true);
            if (!propRes.ok || !propJson.properties || propJson.properties.length === 0) {
              if (active) {
                setProperties([]);
                setTemplates([]);
                setPortalAccessError(
                  propJson.error || "This hotel client link is invalid or disabled."
                );
                setBootLoading(false);
              }
              return;
            }
            props = propJson.properties.slice(0, 1);
            isDurable = Boolean(propJson.health?.persistent);
          } else if (initialPropertyToken) {
            const inspectRes = await fetch("/api/properties/inspect", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sealedToken: initialPropertyToken }),
            });
            const inspectJson = (await inspectRes.json()) as {
              property?: PublicPropertyConfig;
              error?: string;
            };
            if (!inspectRes.ok || !inspectJson.property) {
              if (active) {
                setProperties([]);
                setTemplates([]);
                setPortalAccessError(
                  inspectJson.error || "Invalid or expired hotel share token."
                );
                setBootLoading(false);
              }
              return;
            }
            props = [inspectJson.property];
            isDurable = false;
          } else if (initialPropertyId) {
            const propRes = await fetch(
              `/api/properties?propertyId=${encodeURIComponent(initialPropertyId)}`,
              { cache: "no-store" }
            );
            const propJson = (await propRes.json()) as {
              properties?: PublicPropertyConfig[];
              health?: { persistent?: boolean };
              syncBackend?: boolean;
            };
            if (active && propJson.syncBackend) setSyncBackendEnabled(true);
            props = (propJson.properties ?? []).slice(0, 1);
            isDurable = Boolean(propJson.health?.persistent);
            if (props.length === 0) {
              if (active) {
                setProperties([]);
                setTemplates([]);
                setPortalAccessError("Hotel not found or currently disabled.");
                setBootLoading(false);
              }
              return;
            }
          }

          const pickedProp = props[0];
          const tplRes = await fetch(
            `/api/templates?clientOnly=1&propertyId=${encodeURIComponent(pickedProp.id)}`,
            { cache: "no-store" }
          );
          const tplJson = (await tplRes.json()) as { templates?: ReportTemplate[] };

          let tpls = isDurable
            ? (tplJson.templates ?? [])
            : mergeTemplates(
                tplJson.templates ?? [],
                loadBrowserTemplates().filter((t) =>
                  isTemplateVisibleForProperty(t, pickedProp.id, {
                    clientOnly: true,
                  })
                )
              );
          const decodedSharedTpl = decodeShareTemplate(initialEncodedReport);
          if (decodedSharedTpl) {
            tpls = mergeTemplates(tpls, [decodedSharedTpl]);
          }

          if (!active) return;
          setProperties([pickedProp]);
          setTemplates(tpls);
          setSelectedPropertyId(pickedProp.id);

          const pickedTpl =
            decodedSharedTpl ??
            tpls.find((t) => t.id === initialTemplateId) ??
            tpls[0];
          if (pickedTpl) {
            applyTemplateToWorkspace(pickedTpl, pickedProp.timezone);
          }
          return;
        }

        const [propRes, tplRes] = await Promise.all([
          fetch("/api/properties?enabledOnly=1", { cache: "no-store" }),
          fetch("/api/templates", {
            cache: "no-store",
          }),
        ]);
        const propJson = (await propRes.json()) as {
          properties?: PublicPropertyConfig[];
          health?: { persistent?: boolean };
          syncBackend?: boolean;
        };
        if (active && propJson.syncBackend) setSyncBackendEnabled(true);
        const tplJson = (await tplRes.json()) as { templates?: ReportTemplate[] };

        if (!active) return;
        const isDurable = Boolean(propJson.health?.persistent);
        let props = isDurable
          ? (propJson.properties ?? [])
          : mergeProperties(
              propJson.properties ?? [],
              loadBrowserProperties().filter((p) => p.enabled)
            );
        if (initialPropertyToken) {
          try {
            const inspectRes = await fetch("/api/properties/inspect", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ sealedToken: initialPropertyToken }),
            });
            if (inspectRes.ok) {
              const inspectJson = (await inspectRes.json()) as {
                property?: PublicPropertyConfig;
              };
              if (inspectJson.property) {
                props = mergeProperties(props, [inspectJson.property]);
              }
            }
          } catch {
            // ignore invalid token
          }
        }

        let tpls = isDurable
          ? (tplJson.templates ?? [])
          : mergeTemplates(tplJson.templates ?? [], loadBrowserTemplates());
        const decodedSharedTpl = decodeShareTemplate(initialEncodedReport);
        if (decodedSharedTpl) {
          tpls = mergeTemplates(tpls, [decodedSharedTpl]);
        }

        if (!active) return;
        setProperties(props);
        setTemplates(tpls);

        const pickedProp =
          (initialPropertyToken
            ? props.find((p) => p.sealedToken === initialPropertyToken)
            : undefined) ??
          props.find((p) => p.id === initialPropertyId) ??
          props[0];
        if (pickedProp) {
          setSelectedPropertyId(pickedProp.id);
        }

        const visibleForPicked = pickedProp
          ? tpls.filter((t) => isTemplateVisibleForProperty(t, pickedProp.id))
          : tpls;
        const pickedTpl =
          decodedSharedTpl ??
          visibleForPicked.find((t) => t.id === initialTemplateId) ??
          visibleForPicked[0] ??
          tpls[0];
        if (pickedTpl) {
          applyTemplateToWorkspace(pickedTpl, pickedProp?.timezone);
        }
      } catch (err) {
        if (active) {
          setQueryError(
            err instanceof Error ? err.message : "Failed to initialize workspace"
          );
        }
      } finally {
        if (active) setBootLoading(false);
      }
    }
    loadBoot();
    return () => {
      active = false;
    };
  }, [
    mode,
    initialClientToken,
    initialPropertyId,
    initialTemplateId,
    initialPropertyToken,
    initialEncodedReport,
    applyTemplateToWorkspace,
  ]);

  // Close export menu on Escape key
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exportMenuOpen]);

  // Progressive IndexedDB sync specifically for Revenue Analysis (all properties, all dates, zero timeouts)
  const runRevenueSync = useCallback(
    async (
      syncMode: "auto" | "delta" | "full" | "older",
      forceRefresh = false,
      silent = false
    ) => {
      if (!selectedProperty) return;
      if (silent && revenueSyncRunningRef.current) return;

      revenueAbortRef.current?.abort();
      const controller = new AbortController();
      revenueAbortRef.current = controller;
      revenueSyncRunningRef.current = true;

      if (!silent) {
        setQueryError(null);
      }

      try {
        await syncRevenueAnalysis({
          property: selectedProperty,
          clientToken: mode === "portal" ? initialClientToken : undefined,
          startDate: startDate || endDate,
          endDate: endDate || startDate,
          mode: syncMode,
          forceRefresh,
          signal: controller.signal,
          onUpdate: ({ rows: nextRows, progress }) => {
            if (controller.signal.aborted && progress.phase !== "stopped") return;
            setRawRows(nextRows);
            setRevenueSyncProgress(progress);
            setQueryLoading(false);
            setFetchMeta({
              pagesFetched: progress.pagesFetched,
              totalRawRows: progress.resCount + progress.chgCount,
              truncated: !progress.resReachedEnd || !progress.chgReachedEnd,
              fetchedAt: progress.fetchedAt ?? new Date().toISOString(),
            });
          },
        });
      } finally {
        if (revenueAbortRef.current === controller) {
          revenueSyncRunningRef.current = false;
        }
      }
    },
    [selectedProperty, mode, initialClientToken, startDate, endDate]
  );

  // Abort background revenue sync & deep POS pager when leaving report or switching hotel/dates
  useEffect(() => {
    if (dataset !== "revenue_analysis") {
      revenueAbortRef.current?.abort();
      revenueSyncRunningRef.current = false;
    }
    posPagerAbortRef.current?.abort();
    return () => {
      revenueAbortRef.current?.abort();
      revenueSyncRunningRef.current = false;
      posPagerAbortRef.current?.abort();
    };
  }, [dataset, selectedPropertyId, startDate, endDate]);

  const handleLoadAllPosPages = useCallback(async () => {
    if (!selectedProperty || dataset !== "pos_checks") return;
    posPagerAbortRef.current?.abort();
    const controller = new AbortController();
    posPagerAbortRef.current = controller;
    setQueryError(null);
    setPosPagerProgress({
      meta: "chargesdb",
      stageLabel: "POS Charges (chargesdb)",
      pagesFetched: 0,
      rowsCollected: 0,
      oldestDate: "",
      newestDate: "",
      reachedEnd: false,
      stoppedEarly: false,
    });
    try {
      const res = await fetchUnlimitedPosChecksInBrowser({
        property: selectedProperty,
        clientToken: mode === "portal" ? initialClientToken : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        signal: controller.signal,
        onProgress: (p) => setPosPagerProgress(p),
      });
      if (!controller.signal.aborted) {
        setRawRows(res.rows);
        setFetchMeta({
          pagesFetched: res.pagesFetched,
          totalRawRows: res.totalRawRows,
          truncated: res.truncated,
          fetchedAt: res.fetchedAt,
        });
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setQueryError(
          err instanceof Error ? err.message : "Failed to load deeper POS pages"
        );
      }
    } finally {
      if (posPagerAbortRef.current === controller) {
        posPagerAbortRef.current = null;
        setPosPagerProgress(null);
      }
    }
  }, [selectedProperty, dataset, mode, initialClientToken, startDate, endDate]);

  // Fetch live PMS data whenever property, dataset, date range, or maxPages changes
  const runQuery = useCallback(async (forceRefresh = false, silent = false) => {
    if (!selectedProperty) return;
    if (dataset === "revenue_analysis" && !syncBackendEnabled) {
      await runRevenueSync(silent ? "delta" : "auto", forceRefresh, silent);
      return;
    }
    await Promise.resolve();
    if (!silent) {
      setQueryLoading(true);
      setQueryError(null);
    }
    try {
      const res = await fetch("/api/reports/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyId: selectedProperty.id,
          clientToken: mode === "portal" ? initialClientToken : undefined,
          sealedProperty: selectedProperty.sealedToken,
          dataset,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          dateField,
          maxPages: startDate ? 48 : 12,
          forceRefresh,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load report data");
      }
      setRawRows(data.rows ?? []);
      setQueryError(null);
      setSheetSyncMeta(data.sheetSync ?? null);
      if (forceRefresh) setSheetSyncResult(null);
      setFetchMeta({
        pagesFetched: data.pagesFetched ?? 1,
        totalRawRows: data.totalRawRows ?? 0,
        truncated: Boolean(data.truncated),
        fetchedAt: data.fetchedAt ?? new Date().toISOString(),
      });
    } catch (err) {
      if (!silent) {
        setQueryError(err instanceof Error ? err.message : "Query error");
        setRawRows([]);
      }
    } finally {
      if (!silent) {
        setQueryLoading(false);
      }
    }
  }, [
    selectedProperty,
    mode,
    initialClientToken,
    dataset,
    startDate,
    endDate,
    dateField,
    runRevenueSync,
    syncBackendEnabled,
  ]);

  useEffect(() => {
    if (bootLoading || !selectedProperty) return;
    const timer = setTimeout(() => {
      void runQuery();
    }, 0);
    return () => clearTimeout(timer);
  }, [bootLoading, selectedProperty, runQuery]);

  // Real-time background live sync every 30s (and immediately when tab becomes visible)
  useEffect(() => {
    if (!liveSync || bootLoading || !selectedProperty) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void runQuery(true, true);
      }
    }, 30000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void runQuery(true, true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [liveSync, bootLoading, selectedProperty, runQuery]);

  // Compute calculated fields + filter rules + facets + search
  const rowsWithCalc = useMemo(
    () => applyCalculatedFields(rawRows, calculatedFields),
    [rawRows, calculatedFields]
  );

  const facetOptions = useMemo(() => {
    const isPosChecks = dataset === "pos_checks";
    const baseKeys = isPosChecks
      ? FACET_FIELDS.pos_checks
      : (quickFilterFields ?? FACET_FIELDS[dataset] ?? []);
    const candidateKeys: string[] = [...baseKeys];
    const seenKeys = new Set(baseKeys);

    // Append extra groupable/categorical columns so clicking Filter reveals rich options
    if (!isPosChecks) {
      for (const f of datasetDef.fields) {
        if (candidateKeys.length >= 12) break;
        if (seenKeys.has(f.key)) continue;
        if (
          f.key.endsWith("_json") ||
          f.key === "usernote" ||
          f.key === "toppings" ||
          f.key === "entry_uid" ||
          f.type === "currency" ||
          f.type === "datetime"
        ) {
          continue;
        }
        if (f.groupable || f.type === "badge" || f.type === "boolean") {
          seenKeys.add(f.key);
          candidateKeys.push(f.key);
        }
      }
    }

    const out: { key: string; label: string; values: { value: string; count: number }[] }[] =
      [];
    for (const key of candidateKeys) {
      if (out.length >= 10) break;
      const counts = new Map<string, number>();
      const splitMulti = MULTI_TYPE_FIELDS.has(key);
      for (const r of rowsWithCalc) {
        const raw = r[key];
        if (raw === null || raw === undefined) continue;
        const val =
          typeof raw === "boolean" ? (raw ? "Yes" : "No") : String(raw).trim();
        if (!val || val === "-" || val === "—") continue;
        if (splitMulti) {
          const seenInRow = new Set<string>();
          for (const part of val.split(",")) {
            const token = part.trim();
            if (!token || token === "-" || token === "—") continue;
            const norm = token.toLowerCase();
            if (seenInRow.has(norm)) continue;
            seenInRow.add(norm);
            counts.set(token, (counts.get(token) ?? 0) + 1);
          }
        } else {
          counts.set(val, (counts.get(val) ?? 0) + 1);
        }
      }
      if (counts.size > 0 && counts.size <= 160) {
        const label =
          columnAliases[key] ||
          datasetDef.fields.find((f) => f.key === key)?.label ||
          calculatedFields.find((c) => c.key === key)?.label ||
          key;
        const values = Array.from(counts.entries())
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 80);
        out.push({ key, label, values });
      }
    }
    return out;
  }, [rowsWithCalc, dataset, quickFilterFields, columnAliases, datasetDef, calculatedFields]);

  const filteredRows = useMemo(() => {
    let current = applyFilterRules(rowsWithCalc, filters, filterLogic);
    if (quickRules.length > 0) {
      current = applyFilterRules(current, quickRules, "AND");
    }

    for (const [fKey, fVal] of Object.entries(facetValues)) {
      if (fVal) {
        const targetLower = fVal.trim().toLowerCase();
        const isMulti = MULTI_TYPE_FIELDS.has(fKey);
        current = current.filter((r) => {
          const raw = r[fKey];
          const normalized =
            typeof raw === "boolean"
              ? raw
                ? "Yes"
                : "No"
              : String(raw ?? "").trim();
          if (isMulti) {
            return normalized
              .split(",")
              .some((part) => part.trim().toLowerCase() === targetLower);
          }
          return normalized === fVal;
        });
      }
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      current = current.filter((r) =>
        Object.values(r).some((val) =>
          String(val ?? "").toLowerCase().includes(q)
        )
      );
    }
    return current;
  }, [rowsWithCalc, filters, filterLogic, quickRules, facetValues, searchQuery]);

  const activeColumns: TableColumnSpec[] = useMemo(() => {
    return visibleColumns.map((key) => {
      const base = datasetDef.fields.find((f) => f.key === key);
      const calc = calculatedFields.find((c) => c.key === key);
      const customFmt = columnFormats[key];
      const effType = customFmt || base?.type || calc?.type || "string";
      const aggregatable = customFmt
        ? customFmt === "currency" || customFmt === "number"
        : (base?.aggregatable ?? Boolean(calc));
      return {
        key,
        label: columnAliases[key] || base?.label || calc?.label || key,
        type: effType,
        aggregatable,
      };
    });
  }, [visibleColumns, datasetDef.fields, calculatedFields, columnAliases, columnFormats]);

  const totalsRow = useMemo(() => {
    const sums: Record<string, number> = {};
    for (const col of activeColumns) {
      const isIdLike =
        col.key === "id" ||
        col.key.endsWith("_id") ||
        col.key === "state" ||
        col.key === "res_state" ||
        col.key === "pos_point_type" ||
        col.key === "category_display_order";
      if (
        (col.type === "currency" || col.type === "number" || col.aggregatable) &&
        (!isIdLike || col.type === "currency")
      ) {
        const total = filteredRows.reduce((acc, r) => {
          const n = Number(r[col.key]);
          return Number.isFinite(n) ? acc + n : acc;
        }, 0);
        sums[col.key] = Number(total.toFixed(2));
      }
    }
    return sums;
  }, [activeColumns, filteredRows]);

  const computedKpis = useMemo(() => {
    const currency = selectedProperty?.currency || "USD";
    return kpis.map((k) => {
      const val = computeAggregation(filteredRows, k.field, k.aggregation);
      return {
        id: k.id,
        label: k.label,
        value: formatKpiValue(val, k.format, currency),
      };
    });
  }, [kpis, filteredRows, selectedProperty?.currency]);

  const dateRangeLabel =
    startDate || endDate
      ? `${startDate || "Start"} to ${endDate || "Latest"}`
      : "All Loaded Records";

  const buildExportPayload = (): ExportPayload => ({
    title: reportName,
    propertyName: selectedProperty?.name || "Property",
    propertyCode: selectedProperty?.code || "PMS",
    currency: selectedProperty?.currency || "USD",
    dateRangeLabel,
    columns: activeColumns.map((c) => ({ key: c.key, label: c.label, type: c.type })),
    rows: filteredRows,
    summaryStats: computedKpis.map((k) => ({ label: k.label, value: k.value })),
    totalsRow,
  });

  const handleExport = (format: "xlsx" | "csv" | "tsv" | "json" | "pdf" | "print") => {
    setExportMenuOpen(false);
    if (format === "print") {
      window.print();
      return;
    }
    const payload = buildExportPayload();
    if (format === "xlsx") {
      if (dataset === "pos_checks") exportPosChecksXlsx(payload);
      else if (dataset === "night_audit") exportNightAuditXlsx(payload);
      else if (dataset === "breakfast_breakdown") exportBreakfastXlsx(payload);
      else if (dataset === "revenue_analysis") exportRevenueAnalysisXlsx(payload);
      else if (dataset === "history_forecast") exportHistoryForecastXlsx(payload);
      else exportReportXlsx(payload);
    } else if (format === "csv") exportReportDelimited(payload, "csv");
    else if (format === "tsv") exportReportDelimited(payload, "tsv");
    else if (format === "json") exportReportJson(payload);
    else if (format === "pdf") {
      if (dataset === "pos_checks") exportPosChecksPdf(payload);
      else if (dataset === "night_audit") exportNightAuditPdf(payload);
      else if (dataset === "breakfast_breakdown") exportBreakfastPdf(payload);
      else if (dataset === "revenue_analysis") exportRevenueAnalysisPdf(payload);
      else if (dataset === "history_forecast") exportHistoryForecastPdf(payload);
      else exportReportPdf(payload);
    }
  };

  const handleSyncCatalogToSheet = async () => {
    if (!selectedProperty) return;
    setSyncingSheet(true);
    setSheetSyncResult(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const storedPass = sessionStorage.getItem("studio_admin_passcode");
      if (storedPass) headers["x-admin-password"] = storedPass;

      const res = await fetch("/api/properties/sync-sheet", {
        method: "POST",
        headers,
        body: JSON.stringify({
          propertyId: selectedProperty.id,
          sealedToken: selectedProperty.sealedToken,
        }),
      });
      const data = await res.json();
      setSheetSyncResult(data);
      if (data.ok) {
        setToast(data.message || "Google Sheet synced!");
        setTimeout(() => setToast(null), 3500);
        await runQuery(true, true);
      }
    } catch (err) {
      setSheetSyncResult({
        ok: false,
        message: err instanceof Error ? err.message : "Sync failed",
      });
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleSaveTemplate = async (meta: {
    mode: "update" | "create";
    name: string;
    description: string;
    category: string;
    propertyIds: string[];
    clientVisible: boolean;
  }) => {
    const existing = templates.find((t) => t.id === selectedTemplateId);
    const payload: Partial<ReportTemplate> = {
      id: meta.mode === "update" && existing ? existing.id : undefined,
      name: meta.name,
      description: meta.description,
      category: meta.category,
      dataset,
      propertyIds: meta.propertyIds,
      hiddenPropertyIds:
        meta.mode === "update" && existing ? existing.hiddenPropertyIds ?? [] : [],
      clientVisible: meta.clientVisible,
      dateField,
      defaultDatePreset: datePreset,
      visibleColumns,
      columnAliases,
      columnFormats,
      quickFilterFields,
      calculatedFields,
      filters,
      filterLogic,
      groupBy,
      sortBy,
      chart,
      kpis,
    };

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const storedPass = sessionStorage.getItem("studio_admin_passcode");
    if (storedPass) headers["x-admin-password"] = storedPass;

    const res = await fetch("/api/templates", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not save template");
    }
    const saved = data.template as ReportTemplate;
    if (!data.health?.persistent) {
      saveBrowserTemplate(saved);
    }
    setTemplates((prev) => {
      const idx = prev.findIndex((t) => t.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
    setSelectedTemplateId(saved.id);
    setReportName(saved.name);
    setToast(`Saved report "${saved.name}"`);
    setTimeout(() => setToast(null), 3500);
  };

  const currentTemplateObj: ReportTemplate = useMemo(() => {
    const existing = templates.find((t) => t.id === selectedTemplateId);
    return (
      existing ?? {
        id: "",
        name: reportName,
        description: "",
        category: "Custom",
        dataset,
        propertyIds: [],
        clientVisible: true,
        dateField,
        defaultDatePreset: datePreset,
        visibleColumns,
        columnAliases,
        columnFormats,
        quickFilterFields,
        calculatedFields,
        filters,
        filterLogic,
        groupBy,
        sortBy,
        chart,
        kpis,
        createdAt: "",
        updatedAt: "",
      }
    );
  }, [
    templates,
    selectedTemplateId,
    reportName,
    dataset,
    dateField,
    datePreset,
    visibleColumns,
    columnAliases,
    columnFormats,
    quickFilterFields,
    calculatedFields,
    filters,
    filterLogic,
    groupBy,
    sortBy,
    chart,
    kpis,
  ]);

  const copyPortalShareLink = () => {
    const useShort = Boolean(
      selectedProperty?.portalSlug && !selectedProperty?.sealedToken
    );
    const url = new URL(
      window.location.origin +
        (useShort ? `/p/${selectedProperty!.portalSlug}` : "/portal")
    );
    if (!useShort && selectedProperty) {
      if (selectedProperty.clientToken) {
        url.searchParams.set("c", selectedProperty.clientToken);
      } else if (selectedProperty.sealedToken) {
        url.searchParams.set("p", selectedProperty.sealedToken);
      } else {
        url.searchParams.set("property", selectedProperty.id);
      }
    }
    if (selectedTemplateId && !selectedProperty?.sealedToken) {
      url.searchParams.set("report", selectedTemplateId);
    } else {
      const shareTpl: ReportTemplate = {
        ...currentTemplateObj,
        id: selectedTemplateId || "shared-custom",
        name: reportName,
        dataset,
        dateField,
        defaultDatePreset: datePreset,
        visibleColumns,
        columnAliases,
        columnFormats,
        quickFilterFields,
        calculatedFields,
        filters,
        filterLogic,
        groupBy,
        sortBy,
        chart,
        kpis,
      };
      url.searchParams.set("r", encodeShareTemplate(shareTpl));
    }
    navigator.clipboard.writeText(url.toString());
    setToast(
      `Short client link copied: ${url.pathname}${url.search}`
    );
    setTimeout(() => setToast(null), 3000);
  };

  const propertyTemplates = useMemo(() => {
    if (!selectedProperty) {
      return mode === "portal"
        ? templates.filter((t) => t.clientVisible)
        : templates;
    }
    return templates.filter((t) =>
      isTemplateVisibleForProperty(t, selectedProperty.id, {
        clientOnly: mode === "portal",
      })
    );
  }, [templates, selectedProperty, mode]);

  const activeFacetEntries = useMemo(
    () => Object.entries(facetValues).filter(([, val]) => Boolean(val)),
    [facetValues]
  );

  const propertySelectorSlot =
    properties.length > 0 ? (
      mode === "portal" ? (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 h-9 md:h-8 w-full md:w-auto">
          <Lock className="h-3 w-3 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: selectedProperty?.accentColor || "#0ea5e9" }}
          />
          <span className="text-xs font-medium text-[var(--text-primary)] truncate md:max-w-[220px]">
            {selectedProperty?.code} · {selectedProperty?.name}
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] md:bg-[var(--bg-elevated)] px-2.5 h-9 md:h-8 w-full md:w-auto">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: selectedProperty?.accentColor || "#0ea5e9" }}
          />
          <select
            aria-label="Active property"
            value={selectedProperty?.id || ""}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedPropertyId(nextId);
              const nextProp = properties.find((p) => p.id === nextId);
              if (!nextProp) return;
              const visible = templates.filter((t) =>
                isTemplateVisibleForProperty(t, nextProp.id)
              );
              if (
                visible.length > 0 &&
                selectedTemplateId &&
                !visible.some((t) => t.id === selectedTemplateId)
              ) {
                applyTemplateToWorkspace(visible[0], nextProp.timezone);
              }
            }}
            className="bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none flex-1 md:flex-none md:max-w-[190px] min-w-0 truncate"
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} · {p.name}
              </option>
            ))}
          </select>
        </div>
      )
    ) : null;

  return (
    <AppShell
      rightSlot={propertySelectorSlot}
      hideNav={mode === "portal"}
      brandTitle={
        mode === "portal"
          ? selectedProperty?.name || "Client Report Portal"
          : undefined
      }
      brandSubtitle={
        mode === "portal" ? "Private Hotel Report Portal" : undefined
      }
    >
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 z-50 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium text-center md:text-left shadow-lg"
        >
          {toast}
        </div>
      )}

      {mode === "portal" && (portalAccessError || (!bootLoading && properties.length === 0)) ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center max-w-xl mx-auto my-8 space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold">Private Hotel Access Link Required</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {portalAccessError ||
              "Each hotel has its own private Client Report Portal link so clients can view only their own property's reports."}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Please use the direct client link sent by your administrator.
          </p>
        </div>
      ) : !bootLoading && properties.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center max-w-xl mx-auto my-8 space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold">No InnGenius Properties Configured Yet</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Connect your first InnGenius PMS property in the Admin Panel (using its PID
            and credentials) to start building and exporting custom reports.
          </p>
          <Link
            href="/admin"
            className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold"
          >
            Open Admin Panel
          </Link>
        </div>
      ) : (
        <div className="space-y-3.5 sm:space-y-4">
          {/* Top Header & Report Selector */}
          <div className="no-print rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4 space-y-3 sm:space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-semibold">
                    {mode === "portal" ? "Client Download Portal" : "Report Studio"}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {selectedProperty?.name} ({selectedProperty?.currency})
                  </span>
                  {fetchMeta && (
                    <span className="text-[11px] text-[var(--text-muted)]">
                      · {filteredRows.length.toLocaleString()} rows
                      {fetchMeta.truncated
                        ? ` (sampled ${fetchMeta.pagesFetched} pages)`
                        : ` (${fetchMeta.pagesFetched} page${fetchMeta.pagesFetched === 1 ? "" : "s"})`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setLiveSync((v) => !v)}
                    title={
                      liveSync
                        ? "Real-time auto-sync active (updates every 30s) — click to pause"
                        : "Real-time auto-sync paused — click to resume"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-semibold border cursor-pointer transition-colors ${
                      liveSync
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 rounded-full ${
                        liveSync ? "bg-emerald-500 animate-pulse" : "bg-[var(--text-muted)]"
                      }`}
                    />
                    <span>
                      {liveSync ? "Live" : "Paused"}
                      {fetchMeta?.fetchedAt
                        ? ` · ${utcIsoToLocalHms(fetchMeta.fetchedAt, selectedProperty?.timezone || "Asia/Phnom_Penh")}`
                        : ""}
                    </span>
                  </button>
                </div>
                <h1 className="text-base sm:text-xl font-semibold tracking-tight leading-snug">
                  {reportName}
                </h1>
              </div>

              <div
                className={`${
                  mode === "studio"
                    ? "grid grid-cols-2"
                    : "flex items-center justify-end"
                } sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto`}
              >
                {mode === "studio" && (
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(true)}
                    className="customize-cta-btn sm:order-1 justify-center h-10 sm:h-9 px-3.5 sm:px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-white shrink-0" />
                    <span>Customize</span>
                  </button>
                )}

                {/* Multi-format Export Dropdown / Mobile Action Sheet */}
                <div
                  className={`relative sm:order-5 ${
                    mode === "portal" ? "col-span-1" : ""
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={exportMenuOpen}
                    onClick={() => setExportMenuOpen((v) => !v)}
                    className="w-full sm:w-auto justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:opacity-90 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>Export</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  </button>

                  {exportMenuOpen && (
                    <>
                      <div
                        aria-hidden="true"
                        onClick={() => setExportMenuOpen(false)}
                        className="fixed inset-0 z-40 bg-slate-950/35 sm:bg-transparent"
                      />
                      <div
                        role="menu"
                        className="fixed inset-x-3 bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] sm:absolute sm:inset-auto sm:right-0 sm:mt-1.5 sm:w-56 rounded-2xl sm:rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl sm:shadow-xl p-2 sm:p-1.5 z-50 space-y-0.5 text-xs"
                      >
                        <div className="flex sm:hidden items-center justify-between px-2 py-1.5 mb-1 border-b border-[var(--border-subtle)]">
                          <span className="font-semibold text-xs text-[var(--text-primary)]">
                            Export Report
                          </span>
                          <button
                            type="button"
                            aria-label="Close export menu"
                            onClick={() => setExportMenuOpen(false)}
                            className="p-1 rounded-md text-[var(--text-secondary)]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("xlsx")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-500 shrink-0" />
                          <div>
                            <div className="font-medium">Excel (.xlsx)</div>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              Summary + formatted sheet
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("pdf")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <FileText className="h-4 w-4 text-rose-500 shrink-0" />
                          <div>
                            <div className="font-medium">PDF Report (.pdf)</div>
                            <div className="text-[10px] text-[var(--text-muted)]">
                              Client-ready A4 layout
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("csv")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <FileText className="h-4 w-4 text-sky-500 shrink-0" />
                          <span>CSV (.csv UTF-8)</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("tsv")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                          <span>TSV (.tsv)</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("json")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <Database className="h-4 w-4 text-amber-500 shrink-0" />
                          <span>JSON (.json)</span>
                        </button>
                        <hr className="border-[var(--border-subtle)] my-1" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleExport("print")}
                          className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2.5 sm:py-2 hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                        >
                          <Printer className="h-4 w-4 text-[var(--text-secondary)] shrink-0" />
                          <span>Print / System PDF</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {mode === "studio" ? (
                  <div className="col-span-2 grid grid-cols-[1fr_1fr_auto] gap-2 sm:contents">
                    <button
                      type="button"
                      onClick={() => setSaveOpen(true)}
                      className="sm:order-2 justify-center h-9 px-2.5 sm:px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5 shrink-0" />
                      <span>Save</span>
                      <span className="hidden sm:inline">Report</span>
                    </button>

                    <button
                      type="button"
                      onClick={copyPortalShareLink}
                      title="Copy client portal link"
                      aria-label="Copy client portal link"
                      className="sm:order-3 justify-center h-9 px-2.5 sm:px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void runQuery(true)}
                      disabled={queryLoading}
                      title="Refresh live data"
                      aria-label="Refresh live PMS data"
                      className="sm:order-4 justify-center h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 shrink-0 ${queryLoading ? "animate-spin" : ""}`}
                      />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void runQuery(true)}
                    disabled={queryLoading}
                    title="Refresh live data"
                    aria-label="Refresh live PMS data"
                    className="sm:order-4 justify-center h-10 w-10 sm:h-9 sm:w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 ${queryLoading ? "animate-spin" : ""}`}
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Saved Reports + Dataset Switcher Row */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-1.5 text-xs min-w-0 w-full sm:w-auto">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="font-medium text-[var(--text-secondary)] shrink-0">Report:</span>
                <select
                  aria-label="Select saved report"
                  value={selectedTemplateId}
                  onChange={(e) => {
                    const tpl = propertyTemplates.find((t) => t.id === e.target.value);
                    if (tpl) applyTemplateToWorkspace(tpl, selectedProperty?.timezone);
                  }}
                  className="flex-1 sm:flex-none min-w-0 h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium sm:max-w-[290px]"
                >
                  {!selectedTemplateId && <option value="">Custom Ad-Hoc View</option>}
                  {propertyTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {mode === "studio" && (
                <div className="flex items-center gap-1.5 text-xs min-w-0 w-full sm:w-auto">
                  <Layers className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  <select
                    aria-label="Group rows by column"
                    value={groupBy ?? ""}
                    onChange={(e) => setGroupBy(e.target.value || null)}
                    className="flex-1 sm:flex-none min-w-0 h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium"
                  >
                    <option value="">Flat Rows (No Grouping)</option>
                    {groupedAllFields.map(([grp, items]) => (
                      <optgroup key={grp} label={grp}>
                        {items.map((f) => (
                          <option key={f.key} value={f.key}>
                            Group by: {f.label}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
                <span className="text-[11px] text-[var(--text-muted)] font-mono truncate hidden md:inline">
                  {dateRangeLabel}
                </span>

                {dataset !== "pos_checks" && !isDateOnlyFilter && (
                  <button
                    type="button"
                    aria-expanded={filtersPanelOpen}
                    onClick={() => setFiltersPanelOpen((v) => !v)}
                    className={`flex-1 sm:flex-none justify-center h-9 sm:h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                      filtersPanelOpen ||
                      activeFacetEntries.length > 0 ||
                      quickRules.length > 0 ||
                      searchQuery.trim().length > 0
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-[var(--text-primary)]"
                    }`}
                  >
                    <Filter className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{filtersPanelOpen ? "Hide Filter" : "Filter"}</span>
                    {(activeFacetEntries.length +
                      quickRules.length +
                      (searchQuery.trim() ? 1 : 0)) > 0 && (
                      <span className="rounded-full bg-[var(--accent)] text-[var(--accent-fg)] px-1.5 py-0.2 text-[10px] font-bold">
                        {activeFacetEntries.length +
                          quickRules.length +
                          (searchQuery.trim() ? 1 : 0)}
                      </span>
                    )}
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                        filtersPanelOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Active Filter Chips when Filter Panel is Collapsed */}
            {dataset !== "pos_checks" &&
              !isDateOnlyFilter &&
              !filtersPanelOpen &&
              (activeFacetEntries.length > 0 ||
                quickRules.length > 0 ||
                searchQuery.trim().length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--border-subtle)]">
                  <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
                    Active filters:
                  </span>
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                    >
                      <span>Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {activeFacetEntries.map(([key, val]) => {
                    const fLabel =
                      facetOptions.find((f) => f.key === key)?.label || key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          setFacetValues((prev) => ({ ...prev, [key]: "" }))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                      >
                        <span className="truncate max-w-[200px]">
                          {fLabel}: {val}
                        </span>
                        <X className="h-3 w-3 shrink-0" />
                      </button>
                    );
                  })}
                  {quickRules.map((rule) => {
                    const fLabel =
                      columnAliases[rule.field] ||
                      datasetDef.fields.find((f) => f.key === rule.field)?.label ||
                      rule.field;
                    return (
                      <button
                        key={rule.id}
                        type="button"
                        onClick={() =>
                          setQuickRules((prev) => prev.filter((r) => r.id !== rule.id))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                      >
                        <span className="truncate max-w-[220px]">
                          {fLabel} {rule.operator.replace("_", " ")} {rule.value}
                        </span>
                        <X className="h-3 w-3 shrink-0" />
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setFacetValues({});
                      setQuickRules([]);
                    }}
                    className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--danger)] underline ml-1 cursor-pointer"
                  >
                    Clear all
                  </button>
                </div>
              )}

            {/* Filter Bar (date-only on Revenue Analysis & History/Forecast; streamlined on POS Check Detail; collapsible on other reports) */}
            {(filtersPanelOpen || dataset === "pos_checks" || isDateOnlyFilter) && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 p-3 sm:p-3.5 space-y-3">
                {/* Row 1: Date Range + Reset */}
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
                  <DateRangePicker
                    preset={datePreset}
                    startDate={startDate}
                    endDate={endDate}
                    timeZone={selectedProperty?.timezone}
                    onChange={(next) => {
                      setDatePreset(next.preset);
                      setStartDate(next.startDate);
                      setEndDate(next.endDate);
                    }}
                  />

                  {!isDateOnlyFilter &&
                    (activeFacetEntries.length > 0 ||
                      quickRules.length > 0 ||
                      searchQuery.trim().length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setFacetValues({});
                        setQuickRules([]);
                        setDraftFilterVal("");
                      }}
                      className="h-9 sm:h-8 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer self-start xl:self-auto"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset Filters</span>
                    </button>
                  )}
                </div>

                {/* Row 2: Quick Search + Category Facet Dropdowns */}
                {!isDateOnlyFilter && (
                <div
                  className={`grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)] ${
                    dataset === "pos_checks"
                      ? "lg:grid-cols-5"
                      : "lg:grid-cols-4 xl:grid-cols-5"
                  }`}
                >
                  {dataset !== "pos_checks" && (
                    <div className="relative">
                      <Search
                        className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Search all fields"
                        placeholder="Search folio, item, guest, room..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="h-9 sm:h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] pl-8 pr-2.5 text-xs"
                      />
                    </div>
                  )}

                  {facetOptions.map((facet) => (
                    <select
                      key={facet.key}
                      aria-label={`Filter by ${facet.label}`}
                      value={facetValues[facet.key] || ""}
                      onChange={(e) =>
                        setFacetValues((prev) => ({
                          ...prev,
                          [facet.key]: e.target.value,
                        }))
                      }
                      className="h-9 sm:h-8 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs min-w-0"
                    >
                      <option value="">All {facet.label}</option>
                      {facet.values.map((v) => (
                        <option key={v.value} value={v.value}>
                          {v.value} ({v.count})
                        </option>
                      ))}
                    </select>
                  ))}
                </div>
                )}

                {/* Row 3: Custom Column / Amount Condition Builder */}
                {dataset !== "pos_checks" && !isDateOnlyFilter && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)] shrink-0">
                      Custom Filter:
                    </span>
                    <select
                      aria-label="Filter column"
                      value={draftFilterField || datasetDef.fields[0]?.key || ""}
                      onChange={(e) => setDraftFilterField(e.target.value)}
                      className="h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs sm:max-w-[190px]"
                    >
                      {datasetDef.fields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {columnAliases[f.key] || f.label}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter condition"
                      value={draftFilterOp}
                      onChange={(e) =>
                        setDraftFilterOp(e.target.value as FilterOperator)
                      }
                      className="h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs sm:max-w-[140px]"
                    >
                      <option value="contains">Contains</option>
                      <option value="equals">Equals</option>
                      <option value="not_equals">Not Equals</option>
                      <option value="gte">Greater or Equal (&gt;=)</option>
                      <option value="lte">Less or Equal (&lt;=)</option>
                      <option value="gt">Greater Than (&gt;)</option>
                      <option value="lt">Less Than (&lt;)</option>
                      <option value="starts_with">Starts With</option>
                    </select>

                    <input
                      type="text"
                      aria-label="Filter value"
                      placeholder="Value (e.g. 24776, 20, Cash)..."
                      value={draftFilterVal}
                      onChange={(e) => setDraftFilterVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && draftFilterVal.trim()) {
                          const targetField =
                            draftFilterField || datasetDef.fields[0]?.key;
                          if (!targetField) return;
                          setQuickRules((prev) => [
                            ...prev,
                            {
                              id: `qr-${Date.now()}`,
                              field: targetField,
                              operator: draftFilterOp,
                              value: draftFilterVal.trim(),
                            },
                          ]);
                          setDraftFilterVal("");
                        }
                      }}
                      className="flex-1 h-9 sm:h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs min-w-0"
                    />

                    <button
                      type="button"
                      disabled={!draftFilterVal.trim()}
                      onClick={() => {
                        const targetField =
                          draftFilterField || datasetDef.fields[0]?.key;
                        if (!targetField || !draftFilterVal.trim()) return;
                        setQuickRules((prev) => [
                          ...prev,
                          {
                            id: `qr-${Date.now()}`,
                            field: targetField,
                            operator: draftFilterOp,
                            value: draftFilterVal.trim(),
                          },
                        ]);
                        setDraftFilterVal("");
                      }}
                      className="h-9 sm:h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Rule</span>
                    </button>
                  </div>

                  {quickRules.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {quickRules.map((rule) => {
                        const fLabel =
                          columnAliases[rule.field] ||
                          datasetDef.fields.find((f) => f.key === rule.field)
                            ?.label ||
                          rule.field;
                        return (
                          <span
                            key={rule.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium"
                          >
                            <span>
                              {fLabel} {rule.operator.replace("_", " ")}{" "}
                              <strong>{rule.value}</strong>
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${fLabel} filter`}
                              onClick={() =>
                                setQuickRules((prev) =>
                                  prev.filter((r) => r.id !== rule.id)
                                )
                              }
                              className="hover:text-[var(--danger)] cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                )}
              </div>
            )}
          </div>

          {/* Print-only Header */}
          <div className="hidden print:block pb-3 border-b border-[var(--border-strong)]">
            <h1 className="text-xl font-bold">{reportName}</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {selectedProperty?.name} ({selectedProperty?.code}) · {dateRangeLabel} ·{" "}
              {filteredRows.length} rows
            </p>
          </div>

          {/* Error Banner */}
          {queryError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-xs text-[var(--danger)] flex items-center justify-between gap-3"
            >
              <span>{queryError}</span>
              <button
                type="button"
                onClick={() => void runQuery(true)}
                className="underline font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* Google Sheet Multi-Type Product Mapping Strip (when viewing FullProductList) */}
          {dataset === "FullProductList" && mode === "studio" && (
            <div className="no-print rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-500 shrink-0" />
                  {sheetSyncMeta?.sheetConfigured ? (
                    <>
                      <span className="font-semibold text-[var(--text-primary)]">
                        Google Sheet Connected
                      </span>
                      <span className="rounded-full bg-emerald-500/10 text-[var(--success)] px-2 py-0.5 text-[11px] font-medium">
                        {sheetSyncMeta.mappedCount} mapped
                      </span>
                      {sheetSyncMeta.autoSyncedCount > 0 && (
                        <span className="rounded-full bg-sky-500/10 text-[var(--accent)] px-2 py-0.5 text-[11px] font-medium">
                          +{sheetSyncMeta.autoSyncedCount} new auto-added to Sheet
                        </span>
                      )}
                      {sheetSyncMeta.newCount > 0 && (
                        <span className="rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-2 py-0.5 text-[11px] font-semibold">
                          {sheetSyncMeta.newCount} new POS item(s) not in Sheet yet
                        </span>
                      )}
                      {sheetSyncMeta.sheetError && (
                        <span className="text-[11px] text-[var(--danger)]">
                          ({sheetSyncMeta.sheetError})
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[var(--text-secondary)]">
                      Auto multi-type account groups active — link a{" "}
                      <strong>Google Sheet URL</strong> in{" "}
                      <Link href="/admin" className="text-[var(--accent)] underline">
                        Admin → Edit Property
                      </Link>{" "}
                      to manage custom account codes externally.
                    </span>
                  )}
                </div>

                {sheetSyncMeta?.sheetConfigured && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sheetSyncMeta.sheetUrl && (
                      <a
                        href={sheetSyncMeta.sheetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-2.5 rounded-lg border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 text-[11px] font-medium"
                      >
                        <ExternalLink className="h-3 w-3" /> Open Sheet
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void runQuery(true)}
                      className="h-7 px-2.5 rounded-lg border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" /> Reload Sheet
                    </button>
                    <button
                      type="button"
                      disabled={syncingSheet}
                      onClick={handleSyncCatalogToSheet}
                      className="h-7 px-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {syncingSheet ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      Sync New POS Items
                    </button>
                  </div>
                )}
              </div>

              {sheetSyncResult && (
                <div
                  className={`rounded-lg px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                    sheetSyncResult.ok
                      ? "bg-emerald-500/10 text-[var(--success)]"
                      : "bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div>{sheetSyncResult.message}</div>
                    {sheetSyncResult.serviceAccountEmail && !sheetSyncResult.ok && (
                      <div className="text-[10px] opacity-90">
                        Share sheet as Editor with:{" "}
                        <code className="font-mono">{sheetSyncResult.serviceAccountEmail}</code>
                        {sheetSyncResult.activationUrl && (
                          <>
                            {" · "}
                            <a
                              href={sheetSyncResult.activationUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline font-semibold"
                            >
                              Enable Google Sheets API
                            </a>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                  {sheetSyncResult.csvFallback && (
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(sheetSyncResult.csvFallback!);
                        setToast("Copied new POS rows (CSV) — paste directly into Google Sheets!");
                        setTimeout(() => setToast(null), 3500);
                      }}
                      className="h-7 px-2.5 rounded border border-current font-semibold shrink-0 cursor-pointer"
                    >
                      Copy New Rows (CSV)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* KPI Strip */}
          {computedKpis.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {computedKpis.map((kpi) => (
                <div
                  key={kpi.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 sm:px-4 sm:py-3 min-w-0"
                >
                  <div className="text-[11px] font-medium text-[var(--text-muted)] leading-snug">
                    {kpi.label}
                  </div>
                  <div className="text-base sm:text-xl font-semibold tracking-tight mt-0.5 font-mono tabular-nums break-words">
                    {kpi.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Chart Panel */}
          {chart.type !== "none" && (
            <div className="space-y-2">
              <div className="no-print flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowCharts((v) => !v)}
                  className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  {showCharts ? "Hide chart" : "Show chart"}
                </button>
              </div>
              {showCharts && (
                <ReportCharts
                  rows={filteredRows}
                  chart={chart}
                  xLabel={
                    columnAliases[chart.xField] ||
                    datasetDef.fields.find((f) => f.key === chart.xField)?.label ||
                    calculatedFields.find((c) => c.key === chart.xField)?.label ||
                    chart.xField
                  }
                  yLabel={
                    columnAliases[chart.yField] ||
                    datasetDef.fields.find((f) => f.key === chart.yField)?.label ||
                    calculatedFields.find((c) => c.key === chart.yField)?.label ||
                    chart.yField
                  }
                  currency={selectedProperty?.currency || "USD"}
                />
              )}
            </div>
          )}

          {/* Main Data Table / POS Check View */}
          {queryLoading ? (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--accent)]" />
              <span>Fetching live data from InnGenius PMS...</span>
            </div>
          ) : dataset === "breakfast_breakdown" && !groupBy ? (
            <BreakfastBreakdownView rows={filteredRows} />
          ) : dataset === "revenue_analysis" && !groupBy ? (
            <RevenueAnalysisView
              rows={filteredRows}
              propertyId={selectedProperty?.id}
              sealedToken={selectedProperty?.sealedToken}
              propertyName={selectedProperty?.name || ""}
              currency={selectedProperty?.currency || "USD"}
              isAdmin={mode === "studio"}
              truncated={fetchMeta?.truncated}
              pagesFetched={fetchMeta?.pagesFetched}
              syncProgress={syncBackendEnabled ? null : revenueSyncProgress}
              onSyncOlder={
                syncBackendEnabled
                  ? undefined
                  : () => void runRevenueSync("older", false, false)
              }
              onFullResync={
                syncBackendEnabled
                  ? undefined
                  : () => void runRevenueSync("full", true, false)
              }
              onStopSync={
                syncBackendEnabled
                  ? undefined
                  : () => {
                      revenueAbortRef.current?.abort();
                      revenueSyncRunningRef.current = false;
                    }
              }
              onRoomTypesSaved={async (nextHiddenRoomTypes) => {
                if (!selectedProperty) return;
                const updatedProp =
                  nextHiddenRoomTypes !== undefined
                    ? { ...selectedProperty, hiddenRoomTypes: nextHiddenRoomTypes }
                    : selectedProperty;
                if (nextHiddenRoomTypes !== undefined) {
                  setProperties((prev) =>
                    prev.map((p) =>
                      p.id === selectedProperty.id
                        ? { ...p, hiddenRoomTypes: nextHiddenRoomTypes }
                        : p
                    )
                  );
                }
                if (syncBackendEnabled) {
                  await runQuery(true);
                  return;
                }
                const cached = await recomputeRevenueFromCache({
                  property: updatedProp,
                  startDate: startDate || endDate,
                  endDate: endDate || startDate,
                });
                setRawRows(cached.rows);
              }}
            />
          ) : dataset === "history_forecast" && !groupBy ? (
            <HistoryForecastView
              rows={filteredRows}
              propertyName={selectedProperty?.name || ""}
              currency={selectedProperty?.currency || "USD"}
              truncated={fetchMeta?.truncated}
              pagesFetched={fetchMeta?.pagesFetched}
            />
          ) : dataset === "night_audit" && !groupBy ? (
            <NightAuditReportView
              rows={filteredRows}
              propertyId={selectedProperty?.id}
              propertyName={selectedProperty?.name || ""}
              currency={selectedProperty?.currency || "USD"}
            />
          ) : dataset === "pos_checks" && !groupBy ? (
            <div className="space-y-2.5">
              {visibleColumns.some(
                (k) =>
                  ![
                    "item_code",
                    "description",
                    "check_date",
                    "check_time",
                    "qty",
                    "unit_price",
                    "discounts",
                    "extended_amt",
                  ].includes(k)
              ) && (
                <div className="no-print flex items-center justify-end gap-1.5 text-xs">
                  <span className="text-[var(--text-muted)] mr-1">View:</span>
                  <button
                    type="button"
                    onClick={() => setPosTableMode(false)}
                    className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      !posTableMode
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Folio View
                  </button>
                  <button
                    type="button"
                    onClick={() => setPosTableMode(true)}
                    className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                      posTableMode
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                    }`}
                  >
                    All Columns Table ({activeColumns.length})
                  </button>
                </div>
              )}
              {posTableMode ? (
                <ReportTable
                  key={`${dataset}-tbl-${selectedTemplateId}-${sortBy?.field ?? "none"}-${sortBy?.desc ? "d" : "a"}`}
                  caption={`${reportName} — ${selectedProperty?.name || ""}`}
                  rows={filteredRows}
                  columns={activeColumns}
                  currency={selectedProperty?.currency || "USD"}
                  groupBy={groupBy}
                  totalsRow={totalsRow}
                  initialSort={sortBy}
                />
              ) : (
                <PosCheckReportView
                  rows={filteredRows}
                  currency={selectedProperty?.currency || "USD"}
                  propertyName={selectedProperty?.name || ""}
                  propertyCode={selectedProperty?.code || ""}
                  truncated={fetchMeta?.truncated}
                  pagesFetched={fetchMeta?.pagesFetched}
                  pagerProgress={posPagerProgress}
                  onLoadAllPages={() => void handleLoadAllPosPages()}
                  onStopLoadAll={() => {
                    posPagerAbortRef.current?.abort();
                    setPosPagerProgress(null);
                  }}
                />
              )}
            </div>
          ) : (
            <ReportTable
              key={`${dataset}-${selectedTemplateId}-${sortBy?.field ?? "none"}-${sortBy?.desc ? "d" : "a"}`}
              caption={`${reportName} — ${selectedProperty?.name || ""}`}
              rows={filteredRows}
              columns={activeColumns}
              currency={selectedProperty?.currency || "USD"}
              groupBy={groupBy}
              totalsRow={totalsRow}
              initialSort={sortBy}
            />
          )}
        </div>
      )}

      <CustomizeModal
        key={customizeOpen ? "cust-open" : "cust-closed"}
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        datasetDef={datasetDef}
        visibleColumns={visibleColumns}
        columnAliases={columnAliases}
        columnFormats={columnFormats}
        quickFilterFields={quickFilterFields ?? FACET_FIELDS[dataset] ?? []}
        defaultQuickFilters={FACET_FIELDS[dataset] ?? []}
        calculatedFields={calculatedFields}
        filters={filters}
        filterLogic={filterLogic}
        groupBy={groupBy}
        sortBy={sortBy}
        chart={chart}
        kpis={kpis}
        sampleRows={rawRows}
        currency={selectedProperty?.currency || "USD"}
        onApply={(next) => {
          setVisibleColumns(next.visibleColumns);
          setColumnAliases(next.columnAliases);
          setColumnFormats(next.columnFormats);
          setQuickFilterFields(next.quickFilterFields);
          setCalculatedFields(next.calculatedFields);
          setFilters(next.filters);
          setFilterLogic(next.filterLogic);
          setGroupBy(next.groupBy);
          setSortBy(next.sortBy);
          setChart(next.chart);
          setKpis(next.kpis);
          setFacetValues({});
          if (dataset === "pos_checks") {
            const hasExtraCols = next.visibleColumns.some(
              (k) =>
                ![
                  "item_code",
                  "description",
                  "check_date",
                  "check_time",
                  "qty",
                  "unit_price",
                  "discounts",
                  "extended_amt",
                ].includes(k)
            );
            setPosTableMode(hasExtraCols);
          }
        }}
      />

      <SaveTemplateDialog
        key={saveOpen ? "save-open" : "save-closed"}
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        properties={properties}
        initialTemplate={currentTemplateObj}
        isExisting={Boolean(selectedTemplateId)}
        onSave={handleSaveTemplate}
      />
    </AppShell>
  );
}
