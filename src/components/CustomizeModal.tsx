"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Calculator,
  Check,
  Columns3,
  Database,
  Filter,
  Layers,
  LineChart as LineChartIcon,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  applyCalculatedFields,
  evaluateFormulaPreview,
  validateFormulaExpression,
} from "@/lib/formula";
import type {
  AggregationType,
  CalculatedFieldDef,
  ChartType,
  ColumnType,
  DatasetDefinition,
  FilterOperator,
  FilterRule,
  KpiCardConfig,
  NormalizedRow,
  ReportChartConfig,
} from "@/types/pms";

const OPERATORS: { id: FilterOperator; label: string }[] = [
  { id: "contains", label: "Contains" },
  { id: "not_contains", label: "Does not contain" },
  { id: "equals", label: "Equals" },
  { id: "not_equals", label: "Not equals" },
  { id: "starts_with", label: "Starts with" },
  { id: "ends_with", label: "Ends with" },
  { id: "in", label: "In list (comma)" },
  { id: "gt", label: ">" },
  { id: "gte", label: ">=" },
  { id: "lt", label: "<" },
  { id: "lte", label: "<=" },
  { id: "is_empty", label: "Is empty" },
  { id: "is_not_empty", label: "Is not empty" },
];

const COLUMN_FORMAT_OPTIONS: { value: ColumnType; label: string }[] = [
  { value: "string", label: "Text" },
  { value: "currency", label: "Currency" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date & Time" },
  { value: "badge", label: "Badge" },
  { value: "boolean", label: "Yes / No" },
];

const FORMULA_OPS = ["+", "-", "*", "/", "(", ")"];

const DATABASE_META: Record<
  string,
  { label: string; apiName?: string; dotClass: string; badgeClass: string }
> = {
  "POS Checks": {
    label: "POS Checks",
    apiName: "Folio / Check",
    dotClass: "bg-sky-500",
    badgeClass: "bg-sky-500/10 text-sky-600 dark:text-sky-300 border-sky-500/25",
  },
  "Night Audit": {
    label: "Night Audit",
    apiName: "Daily Summary",
    dotClass: "bg-red-500",
    badgeClass: "bg-red-500/10 text-red-600 dark:text-red-300 border-red-500/25",
  },
  Breakfast: {
    label: "Breakfast",
    apiName: "BF Breakdown",
    dotClass: "bg-orange-500",
    badgeClass: "bg-orange-500/10 text-orange-600 dark:text-orange-300 border-orange-500/25",
  },
  Core: {
    label: "Core",
    dotClass: "bg-slate-400",
    badgeClass: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/25",
  },
  Funds: {
    label: "Funds",
    apiName: "paymentsdb",
    dotClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25",
  },
  Reservations: {
    label: "Reservations",
    apiName: "reservationdetaileddb",
    dotClass: "bg-indigo-500",
    badgeClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/25",
  },
  Charges: {
    label: "Charges",
    apiName: "chargesdb",
    dotClass: "bg-amber-500",
    badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25",
  },
  Products: {
    label: "Products",
    apiName: "FullProductList",
    dotClass: "bg-violet-500",
    badgeClass: "bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25",
  },
  Shifts: {
    label: "Shifts",
    apiName: "shift_activations",
    dotClass: "bg-rose-500",
    badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/25",
  },
  Calculated: {
    label: "Calculated",
    apiName: "fx",
    dotClass: "bg-cyan-500",
    badgeClass: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-500/25",
  },
  Discovered: {
    label: "Auto-Discovered",
    apiName: "Extra API",
    dotClass: "bg-teal-500",
    badgeClass: "bg-teal-500/10 text-teal-600 dark:text-teal-300 border-teal-500/25",
  },
};

const GROUP_DISPLAY_ORDER = [
  "POS Checks",
  "Night Audit",
  "Breakfast",
  "Core",
  "Funds",
  "Reservations",
  "Charges",
  "Products",
  "Shifts",
  "Calculated",
  "Discovered",
];

function getDbMeta(group: string) {
  return (
    DATABASE_META[group] ?? {
      label: group,
      dotClass: "bg-slate-400",
      badgeClass: "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]",
    }
  );
}

interface FieldOption {
  key: string;
  defaultLabel: string;
  type: ColumnType;
  sourceGroup: string;
  isCalculated: boolean;
}

export function CustomizeModal({
  open,
  onClose,
  datasetDef,
  visibleColumns,
  columnAliases,
  columnFormats,
  quickFilterFields,
  defaultQuickFilters,
  calculatedFields,
  filters,
  filterLogic,
  groupBy,
  sortBy,
  chart,
  kpis,
  sampleRows,
  currency,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  datasetDef: DatasetDefinition;
  visibleColumns: string[];
  columnAliases: Record<string, string>;
  columnFormats: Record<string, ColumnType>;
  quickFilterFields: string[];
  defaultQuickFilters: string[];
  calculatedFields: CalculatedFieldDef[];
  filters: FilterRule[];
  filterLogic: "AND" | "OR";
  groupBy: string | null;
  sortBy: { field: string; desc: boolean } | null;
  chart: ReportChartConfig;
  kpis: KpiCardConfig[];
  sampleRows: NormalizedRow[];
  currency: string;
  onApply: (next: {
    visibleColumns: string[];
    columnAliases: Record<string, string>;
    columnFormats: Record<string, ColumnType>;
    quickFilterFields: string[];
    calculatedFields: CalculatedFieldDef[];
    filters: FilterRule[];
    filterLogic: "AND" | "OR";
    groupBy: string | null;
    sortBy: { field: string; desc: boolean } | null;
    chart: ReportChartConfig;
    kpis: KpiCardConfig[];
  }) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const idCounterRef = useRef(1);
  const [tab, setTab] = useState<
    "columns" | "formulas" | "filters" | "layout" | "visuals"
  >("columns");

  const [draftCols, setDraftCols] = useState<string[]>(visibleColumns);
  const [draftAliases, setDraftAliases] =
    useState<Record<string, string>>(columnAliases);
  const [draftFormats, setDraftFormats] =
    useState<Record<string, ColumnType>>(columnFormats);
  const [draftQuickFilters, setDraftQuickFilters] =
    useState<string[]>(quickFilterFields);
  const [draftCalc, setDraftCalc] =
    useState<CalculatedFieldDef[]>(calculatedFields);
  const [draftFilters, setDraftFilters] = useState<FilterRule[]>(filters);
  const [draftLogic, setDraftLogic] = useState<"AND" | "OR">(filterLogic);
  const [draftGroupBy, setDraftGroupBy] = useState<string | null>(groupBy);
  const [draftSortBy, setDraftSortBy] = useState<{
    field: string;
    desc: boolean;
  } | null>(sortBy);
  const [draftChart, setDraftChart] = useState<ReportChartConfig>(chart);
  const [draftKpis, setDraftKpis] = useState<KpiCardConfig[]>(kpis);

  const [colSearch, setColSearch] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string>("ALL");
  const [mobileColPane, setMobileColPane] = useState<"browse" | "selected">("browse");
  const [formulaFieldSearch, setFormulaFieldSearch] = useState("");
  const [quickFilterSearch, setQuickFilterSearch] = useState("");

  // Formula editor state (supports both create & edit)
  const [editingFormulaId, setEditingFormulaId] = useState<string | null>(null);
  const [newFormulaLabel, setNewFormulaLabel] = useState("");
  const [newFormulaExpr, setNewFormulaExpr] = useState("");
  const [newFormulaType, setNewFormulaType] = useState<"currency" | "number">(
    "currency"
  );
  const [formulaErr, setFormulaErr] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const allAvailableFields = useMemo<FieldOption[]>(
    () => [
      ...datasetDef.fields.map((f) => ({
        key: f.key,
        defaultLabel: f.label,
        type: f.type,
        sourceGroup: f.sourceGroup || "Core",
        isCalculated: false,
      })),
      ...draftCalc.map((c) => ({
        key: c.key,
        defaultLabel: c.label,
        type: c.type,
        sourceGroup: "Calculated",
        isCalculated: true,
      })),
    ],
    [datasetDef.fields, draftCalc]
  );

  // Ordered groups for filter pills & <optgroup> selects
  const groupedFields = useMemo(() => {
    const map = new Map<string, FieldOption[]>();
    for (const f of allAvailableFields) {
      const list = map.get(f.sourceGroup) ?? [];
      list.push(f);
      map.set(f.sourceGroup, list);
    }
    return Array.from(map.entries()).sort((a, b) => {
      const ia = GROUP_DISPLAY_ORDER.indexOf(a[0]);
      const ib = GROUP_DISPLAY_ORDER.indexOf(b[0]);
      if (ia === -1 && ib === -1) return a[0].localeCompare(b[0]);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [allAvailableFields]);

  // Pre-compute live sample rows with draft calculated fields applied
  const sampleRowsWithCalc = useMemo(() => {
    const slice = sampleRows.slice(0, 120);
    return applyCalculatedFields(slice, draftCalc);
  }, [sampleRows, draftCalc]);

  // Extract 1 readable live example + up to 40 distinct autocomplete values per key
  const liveFieldStats = useMemo(() => {
    const firstNonEmpty = new Map<string, string>();
    const uniqueValues = new Map<string, string[]>();
    const distinctSets = new Map<string, Set<string>>();

    for (const row of sampleRowsWithCalc) {
      for (const [k, rawVal] of Object.entries(row)) {
        if (rawVal === null || rawVal === undefined) continue;
        const s = String(rawVal).trim();
        if (!s || s === "-" || s === "—") continue;
        if (!firstNonEmpty.has(k)) {
          firstNonEmpty.set(k, s.length > 36 ? `${s.slice(0, 36)}…` : s);
        }
        let set = distinctSets.get(k);
        if (!set) {
          set = new Set<string>();
          distinctSets.set(k, set);
        }
        if (set.size < 40) {
          set.add(s);
        }
      }
    }

    for (const [k, set] of distinctSets.entries()) {
      uniqueValues.set(k, Array.from(set).sort());
    }
    return { firstNonEmpty, uniqueValues, distinctSets };
  }, [sampleRowsWithCalc]);

  const filteredAvailableFields = useMemo(() => {
    const q = colSearch.trim().toLowerCase();
    return allAvailableFields.filter((f) => {
      if (selectedGroup !== "ALL" && f.sourceGroup !== selectedGroup) {
        return false;
      }
      if (!q) return true;
      const sample = liveFieldStats.firstNonEmpty.get(f.key)?.toLowerCase() ?? "";
      return (
        f.defaultLabel.toLowerCase().includes(q) ||
        f.key.toLowerCase().includes(q) ||
        f.sourceGroup.toLowerCase().includes(q) ||
        sample.includes(q)
      );
    });
  }, [allAvailableFields, selectedGroup, colSearch, liveFieldStats.firstNonEmpty]);

  const filteredGroupedFields = useMemo(() => {
    const map = new Map<string, FieldOption[]>();
    for (const f of filteredAvailableFields) {
      const list = map.get(f.sourceGroup) ?? [];
      list.push(f);
      map.set(f.sourceGroup, list);
    }
    return Array.from(map.entries()).sort((a, b) => {
      const ia = GROUP_DISPLAY_ORDER.indexOf(a[0]);
      const ib = GROUP_DISPLAY_ORDER.indexOf(b[0]);
      if (ia === -1 && ib === -1) return a[0].localeCompare(b[0]);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }, [filteredAvailableFields]);

  const selectDatabaseGroup = (items: FieldOption[]) => {
    setDraftCols((prev) => {
      const next = [...prev];
      const set = new Set(prev);
      for (const f of items) {
        if (!set.has(f.key)) {
          set.add(f.key);
          next.push(f.key);
        }
      }
      return next;
    });
  };

  // Live preview of formula currently being typed against Row #1
  const formulaPreview = useMemo(() => {
    const expr = newFormulaExpr.trim();
    if (!expr) return null;
    const validationErr = validateFormulaExpression(expr);
    if (validationErr) return { error: validationErr, value: null as number | null };
    const row = sampleRowsWithCalc[0];
    if (!row) return { error: null, value: null as number | null };
    const res = evaluateFormulaPreview(expr, row);
    return { error: res.error, value: res.value };
  }, [newFormulaExpr, sampleRowsWithCalc]);

  const numericFormulaFields = useMemo(() => {
    const q = formulaFieldSearch.trim().toLowerCase();
    return allAvailableFields.filter((f) => {
      if (editingFormulaId) {
        const editing = draftCalc.find((c) => c.id === editingFormulaId);
        if (editing && editing.key === f.key) return false;
      }
      const effType = draftFormats[f.key] ?? f.type;
      const isNumeric = effType === "currency" || effType === "number";
      if (!isNumeric) return false;
      if (!q) return true;
      return (
        f.key.toLowerCase().includes(q) ||
        f.defaultLabel.toLowerCase().includes(q) ||
        f.sourceGroup.toLowerCase().includes(q)
      );
    });
  }, [allAvailableFields, draftFormats, draftCalc, editingFormulaId, formulaFieldSearch]);

  const toggleColumn = (key: string) => {
    setDraftCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const moveColumn = (key: string, dir: -1 | 1) => {
    setDraftCols((prev) => {
      const idx = prev.indexOf(key);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const moveColumnToTop = (key: string) => {
    setDraftCols((prev) => {
      const idx = prev.indexOf(key);
      if (idx <= 0) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.unshift(item);
      return copy;
    });
  };

  const selectFilteredGroup = () => {
    setDraftCols((prev) => {
      const set = new Set(prev);
      for (const f of filteredAvailableFields) set.add(f.key);
      return Array.from(set);
    });
  };

  const nextUid = (prefix: string) => {
    idCounterRef.current += 1;
    return `${prefix}-${Date.now()}-${idCounterRef.current}`;
  };

  const saveFormula = () => {
    const label = newFormulaLabel.trim();
    if (!label) {
      setFormulaErr("Enter a column name");
      return;
    }
    const err = validateFormulaExpression(newFormulaExpr);
    if (err) {
      setFormulaErr(err);
      return;
    }

    if (editingFormulaId) {
      setDraftCalc((prev) =>
        prev.map((cf) =>
          cf.id === editingFormulaId
            ? {
                ...cf,
                label,
                expression: newFormulaExpr.trim(),
                type: newFormulaType,
              }
            : cf
        )
      );
      setEditingFormulaId(null);
      setNewFormulaLabel("");
      setNewFormulaExpr("");
      setFormulaErr(null);
      return;
    }

    const slug =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "metric";
    const safeKey = `calc_${slug}_${String(Date.now()).slice(-4)}`;
    const nextItem: CalculatedFieldDef = {
      id: nextUid("cf"),
      key: safeKey,
      label,
      expression: newFormulaExpr.trim(),
      type: newFormulaType,
    };
    setDraftCalc((prev) => [...prev, nextItem]);
    setDraftCols((prev) => [...prev, safeKey]);
    setNewFormulaLabel("");
    setNewFormulaExpr("");
    setFormulaErr(null);
  };

  const startEditFormula = (cf: CalculatedFieldDef) => {
    setEditingFormulaId(cf.id);
    setNewFormulaLabel(cf.label);
    setNewFormulaExpr(cf.expression);
    setNewFormulaType(cf.type);
    setFormulaErr(null);
  };

  const cancelEditFormula = () => {
    setEditingFormulaId(null);
    setNewFormulaLabel("");
    setNewFormulaExpr("");
    setFormulaErr(null);
  };

  const addFilterRule = () => {
    const firstField = draftCols[0] || allAvailableFields[0]?.key || "id";
    setDraftFilters((prev) => [
      ...prev,
      {
        id: nextUid("flt"),
        field: firstField,
        operator: "contains",
        value: "",
      },
    ]);
  };

  const addKpiCard = () => {
    const numField =
      allAvailableFields.find((f) => f.type === "currency" || f.type === "number")
        ?.key || allAvailableFields[0]?.key;
    setDraftKpis((prev) => [
      ...prev,
      {
        id: nextUid("kpi"),
        label: "New Metric",
        field: numField,
        aggregation: "sum",
        format: "currency",
      },
    ]);
  };

  const toggleQuickFilter = (key: string) => {
    setDraftQuickFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const renderFieldOptGroups = () =>
    groupedFields.map(([groupName, items]) => (
      <optgroup key={groupName} label={`${groupName} (${items.length})`}>
        {items.map((f) => (
          <option key={f.key} value={f.key}>
            {draftAliases[f.key] || f.defaultLabel} ({f.key})
          </option>
        ))}
      </optgroup>
    ));

  const handleSave = () => {
    onApply({
      visibleColumns:
        draftCols.length > 0 ? draftCols : [allAvailableFields[0]?.key || "id"],
      columnAliases: draftAliases,
      columnFormats: draftFormats,
      quickFilterFields: draftQuickFilters,
      calculatedFields: draftCalc,
      filters: draftFilters,
      filterLogic: draftLogic,
      groupBy: draftGroupBy,
      sortBy: draftSortBy,
      chart: draftChart,
      kpis: draftKpis,
    });
    onClose();
  };

  const discoveredCount = allAvailableFields.filter(
    (f) => f.sourceGroup === "Discovered"
  ).length;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="customize-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-0 w-[100dvw] h-[100dvh] max-w-none max-h-[100dvh] rounded-none sm:m-auto sm:w-[min(96dvw,980px)] sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl p-0 shadow-2xl overflow-hidden open:flex open:flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 sm:py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 id="customize-dialog-title" className="text-sm sm:text-base font-semibold">
              Customize Report Builder
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[10px] font-semibold">
              <Database className="h-3 w-3" />
              {allAvailableFields.length} PMS Variables · {groupedFields.length} Sections
            </span>
            {discoveredCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-[var(--success)] px-2 py-0.5 text-[10px] font-semibold">
                <Sparkles className="h-3 w-3" />+{discoveredCount} Auto-Discovered
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5">
            Dynamic builder for <strong>{datasetDef.name}</strong> — every API field,
            custom formats, formulas, filters, grouping &amp; charts.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-3 sm:px-5 pt-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 overflow-x-auto no-scrollbar shrink-0">
        {[
          { id: "columns", label: `Columns (${draftCols.length})`, icon: Columns3 },
          { id: "formulas", label: `Formulas (${draftCalc.length})`, icon: Calculator },
          { id: "filters", label: `Filter Rules (${draftFilters.length})`, icon: Filter },
          {
            id: "layout",
            label: `Grouping, Sort & Quick Filters`,
            icon: Layers,
          },
          { id: "visuals", label: `KPIs (${draftKpis.length}) & Chart`, icon: LineChartIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4">
        {/* TAB 1: COLUMNS */}
        {tab === "columns" && (
          <div className="space-y-3">
            {/* Mobile pane switcher so phone users don't fight nested scrollboxes */}
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileColPane("browse")}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer ${
                  mobileColPane === "browse"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Browse Fields ({allAvailableFields.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileColPane("selected")}
                className={`h-8 rounded-md text-xs font-semibold cursor-pointer ${
                  mobileColPane === "selected"
                    ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                Selected Order ({draftCols.length})
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Left: Available Fields */}
              <div
                className={`space-y-2.5 ${
                  mobileColPane === "browse" ? "block" : "hidden lg:block"
                }`}
              >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Available Variables ({filteredAvailableFields.length}/{allAvailableFields.length})
                </h2>
                <div className="flex flex-wrap gap-2 text-xs">
                  {filteredAvailableFields.length < allAvailableFields.length && (
                    <button
                      type="button"
                      onClick={selectFilteredGroup}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Add shown
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDraftCols(allAvailableFields.map((f) => f.key))}
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftCols([])}
                    className="text-[var(--danger)] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftCols(
                        datasetDef.fields
                          .filter((f) => f.defaultVisible)
                          .map((f) => f.key)
                      )
                    }
                    className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                  >
                    Reset default
                  </button>
                </div>
              </div>

              {/* Source Database Filter Pills */}
              {groupedFields.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGroup("ALL")}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                      selectedGroup === "ALL"
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    All ({allAvailableFields.length})
                  </button>
                  {groupedFields.map(([groupName, items]) => {
                    const meta = getDbMeta(groupName);
                    const active = selectedGroup === groupName;
                    return (
                      <button
                        key={groupName}
                        type="button"
                        onClick={() => setSelectedGroup(groupName)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors cursor-pointer ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? "bg-white" : meta.dotClass
                          }`}
                        />
                        <span>{meta.label}</span>
                        <span className="opacity-75">({items.length})</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <input
                type="search"
                placeholder="Search field name, API variable key, or sample value..."
                value={colSearch}
                onChange={(e) => setColSearch(e.target.value)}
                className="w-full h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs"
              />

              <div className="lg:max-h-[380px] lg:overflow-y-auto space-y-3 pr-0.5 lg:pr-1">
                {filteredGroupedFields.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-8">
                    No variables match &ldquo;{colSearch}&rdquo;.
                  </p>
                ) : (
                  filteredGroupedFields.map(([groupName, items]) => {
                    const meta = getDbMeta(groupName);
                    const selectedInGroup = items.filter((it) =>
                      draftCols.includes(it.key)
                    ).length;
                    return (
                      <section
                        key={groupName}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/40 overflow-hidden"
                      >
                        {/* Sticky Database Section Header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/95 backdrop-blur-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass}`}
                            />
                            <span className="text-[11px] font-bold text-[var(--text-primary)] truncate">
                              {meta.label}
                            </span>
                            {meta.apiName && (
                              <code className="text-[10px] font-mono px-1.5 py-0 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] truncate hidden sm:inline">
                                {meta.apiName}
                              </code>
                            )}
                            <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                              {selectedInGroup}/{items.length}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => selectDatabaseGroup(items)}
                            className="text-[11px] font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            + Add all
                          </button>
                        </div>

                        <div className="p-1.5 space-y-1">
                          {items.map((f) => {
                            const checked = draftCols.includes(f.key);
                            const sampleVal = liveFieldStats.firstNonEmpty.get(f.key);
                            const activeType = draftFormats[f.key] ?? f.type;
                            return (
                              <label
                                key={f.key}
                                className={`flex items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                                  checked
                                    ? "border-[var(--accent)]/50 bg-[var(--accent-soft)]/35"
                                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)]"
                                }`}
                              >
                                <span className="flex items-start gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleColumn(f.key)}
                                    className="mt-0.5"
                                  />
                                  <span className="min-w-0">
                                    <span className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-medium truncate">
                                        {f.defaultLabel}
                                      </span>
                                      {f.isCalculated && (
                                        <span className="text-[10px] px-1.5 py-0 rounded bg-[var(--accent-soft)] text-[var(--accent)] font-mono">
                                          fx
                                        </span>
                                      )}
                                    </span>
                                    <span className="truncate text-[10px] font-mono text-[var(--text-muted)] block">
                                      {f.key}
                                      {sampleVal ? ` · e.g. ${sampleVal}` : ""}
                                    </span>
                                  </span>
                                </span>
                                <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0 mt-0.5">
                                  {activeType}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Active Columns Order, Custom Labels & Format Overrides */}
            <div
              className={`space-y-2.5 ${
                mobileColPane === "selected" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Column Order, Custom Labels &amp; Format ({draftCols.length})
                </h2>
                {Object.keys(draftFormats).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftFormats({})}
                    className="text-[11px] text-[var(--text-secondary)] hover:underline cursor-pointer shrink-0"
                  >
                    Reset formats
                  </button>
                )}
              </div>
              <div className="lg:max-h-[430px] lg:overflow-y-auto space-y-1.5 pr-0.5 lg:pr-1">
                {draftCols.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-10 border border-dashed border-[var(--border-subtle)] rounded-xl">
                    Select one or more variables from Browse Fields.
                  </p>
                ) : (
                  draftCols.map((key, idx) => {
                    const meta = allAvailableFields.find((f) => f.key === key);
                    const defaultType = meta?.type ?? "string";
                    const activeFormat = draftFormats[key] ?? defaultType;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 space-y-1.5"
                      >
                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                          <span className="text-[11px] font-mono text-[var(--text-muted)] w-5 shrink-0">
                            {idx + 1}.
                          </span>
                          <input
                            type="text"
                            aria-label={`Rename ${meta?.defaultLabel ?? key}`}
                            value={draftAliases[key] ?? meta?.defaultLabel ?? key}
                            onChange={(e) =>
                              setDraftAliases((prev) => ({
                                ...prev,
                                [key]: e.target.value,
                              }))
                            }
                            className="flex-1 min-w-[140px] h-8 sm:h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
                          />
                          <div className="flex items-center gap-1 w-full sm:w-auto pl-6 sm:pl-0 justify-between sm:justify-end">
                            <select
                              aria-label={`Display format for ${meta?.defaultLabel ?? key}`}
                              value={activeFormat}
                              onChange={(e) => {
                                const nextType = e.target.value as ColumnType;
                                setDraftFormats((prev) => {
                                  const copy = { ...prev };
                                  if (nextType === defaultType) {
                                    delete copy[key];
                                  } else {
                                    copy[key] = nextType;
                                  }
                                  return copy;
                                });
                              }}
                              className="h-8 sm:h-7 flex-1 sm:flex-none rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 text-[11px] shrink-0"
                            >
                              {COLUMN_FORMAT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                title="Move to top"
                                aria-label="Move column to top"
                                disabled={idx === 0}
                                onClick={() => moveColumnToTop(key)}
                                className="p-1.5 sm:p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUpToLine className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move column up"
                                disabled={idx === 0}
                                onClick={() => moveColumn(key, -1)}
                                className="p-1.5 sm:p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move column down"
                                disabled={idx === draftCols.length - 1}
                                onClick={() => moveColumn(key, 1)}
                                className="p-1.5 sm:p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Remove column"
                                onClick={() => toggleColumn(key)}
                                className="p-1.5 sm:p-1 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                        <div className="pl-6 flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                          <span className="truncate">
                            var: {key}
                            {meta ? ` · ${meta.sourceGroup}` : ""}
                          </span>
                          {draftFormats[key] && (
                            <span className="text-[var(--accent)] shrink-0">
                              custom format
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            </div>
          </div>
        )}

        {/* TAB 2: FORMULAS */}
        {tab === "formulas" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {editingFormulaId
                    ? "Edit Calculated Column"
                    : "Create Calculated Column (No Excel Needed)"}
                </h2>
                {editingFormulaId && (
                  <button
                    type="button"
                    onClick={cancelEditFormula}
                    className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Column label (e.g. Net After 10%)"
                  value={newFormulaLabel}
                  onChange={(e) => setNewFormulaLabel(e.target.value)}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs"
                />
                <input
                  type="text"
                  placeholder="Formula (e.g. collect - withdraw)"
                  value={newFormulaExpr}
                  onChange={(e) => setNewFormulaExpr(e.target.value)}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-mono"
                />
                <div className="flex gap-2">
                  <select
                    value={newFormulaType}
                    onChange={(e) =>
                      setNewFormulaType(e.target.value as "currency" | "number")
                    }
                    className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
                  >
                    <option value="currency">Currency</option>
                    <option value="number">Number</option>
                  </select>
                  <button
                    type="button"
                    onClick={saveFormula}
                    className="flex-1 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    {editingFormulaId ? (
                      <>
                        <Check className="h-3.5 w-3.5" /> Update
                      </>
                    ) : (
                      <>
                        <Plus className="h-3.5 w-3.5" /> Add
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Live Formula Preview */}
              {newFormulaExpr.trim() && formulaPreview && (
                <div
                  className={`rounded-lg px-3 py-2 text-xs flex items-center justify-between ${
                    formulaPreview.error
                      ? "bg-[var(--danger)]/10 text-[var(--danger)] border border-[var(--danger)]/30"
                      : "bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  }`}
                >
                  {formulaPreview.error ? (
                    <span>Syntax error: {formulaPreview.error}</span>
                  ) : formulaPreview.value !== null ? (
                    <>
                      <span className="text-[var(--text-secondary)]">
                        Live preview on Row #1:
                      </span>
                      <span className="font-mono font-semibold text-[var(--accent)]">
                        {newFormulaType === "currency"
                          ? new Intl.NumberFormat("en-US", {
                              style: "currency",
                              currency: currency || "USD",
                            }).format(formulaPreview.value)
                          : new Intl.NumberFormat("en-US", {
                              maximumFractionDigits: 4,
                            }).format(formulaPreview.value)}
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--text-muted)]">
                      Formula syntax valid (load live rows to preview numeric result).
                    </span>
                  )}
                </div>
              )}

              {formulaErr && (
                <p className="text-xs text-[var(--danger)]">{formulaErr}</p>
              )}

              {/* Quick Operators */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Operators:
                </span>
                {FORMULA_OPS.map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() =>
                      setNewFormulaExpr((prev) => (prev ? `${prev} ${op}` : op))
                    }
                    className="rounded px-2 py-0.5 text-xs font-mono font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {op}
                  </button>
                ))}
              </div>

              {/* Clickable Numeric Variables (including existing calculated columns!) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Click any numeric variable to insert ({numericFormulaFields.length}):
                  </span>
                  <input
                    type="search"
                    placeholder="Filter variables..."
                    value={formulaFieldSearch}
                    onChange={(e) => setFormulaFieldSearch(e.target.value)}
                    className="h-6 w-44 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                  {numericFormulaFields.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      title={`${f.defaultLabel} (${f.sourceGroup})`}
                      onClick={() =>
                        setNewFormulaExpr((prev) =>
                          prev ? `${prev} ${f.key}` : f.key
                        )
                      }
                      className={`rounded px-2 py-0.5 text-[11px] font-mono border hover:border-[var(--accent)] cursor-pointer ${
                        f.isCalculated
                          ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/50 text-[var(--accent)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                      }`}
                    >
                      {f.key}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {draftCalc.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                No calculated columns yet. Combine any numeric PMS variables like{" "}
                <code>collect - withdraw</code>, <code>charge_amount * 0.1</code>, or{" "}
                <code>avg_rate * nights</code>.
              </p>
            ) : (
              <div className="space-y-2">
                {draftCalc.map((cf) => (
                  <div
                    key={cf.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{cf.label}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                        {cf.key} = {cf.expression} ({cf.type})
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit formula ${cf.label}`}
                        onClick={() => startEditFormula(cf)}
                        className="p-1.5 rounded text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete formula ${cf.label}`}
                        onClick={() => {
                          setDraftCalc((prev) =>
                            prev.filter((x) => x.id !== cf.id)
                          );
                          setDraftCols((prev) =>
                            prev.filter((k) => k !== cf.key)
                          );
                          if (editingFormulaId === cf.id) cancelEditFormula();
                        }}
                        className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FILTER RULES */}
        {tab === "filters" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-secondary)]">Match:</span>
                <select
                  value={draftLogic}
                  onChange={(e) => setDraftLogic(e.target.value as "AND" | "OR")}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium"
                >
                  <option value="AND">ALL rules (AND)</option>
                  <option value="OR">ANY rule (OR)</option>
                </select>
                {draftFilters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDraftFilters([])}
                    className="text-xs text-[var(--danger)] hover:underline cursor-pointer ml-1"
                  >
                    Clear all
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={addFilterRule}
                className="h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Filter Rule
              </button>
            </div>

            {draftFilters.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-8">
                No custom filter rules yet. Click &ldquo;Add Filter Rule&rdquo; to filter by
                any PMS variable — value suggestions auto-populate from live data.
              </p>
            ) : (
              <div className="space-y-2">
                {draftFilters.map((rule) => {
                  const suggestions = liveFieldStats.uniqueValues.get(rule.field) ?? [];
                  const datalistId = `dl-filter-${rule.id}`;
                  return (
                    <div
                      key={rule.id}
                      className="grid grid-cols-1 sm:grid-cols-[1.2fr_155px_1fr_auto] gap-2 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                    >
                      <select
                        value={rule.field}
                        onChange={(e) =>
                          setDraftFilters((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? { ...r, field: e.target.value }
                                : r
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      >
                        {renderFieldOptGroups()}
                      </select>

                      <select
                        value={rule.operator}
                        onChange={(e) =>
                          setDraftFilters((prev) =>
                            prev.map((r) =>
                              r.id === rule.id
                                ? {
                                    ...r,
                                    operator: e.target.value as FilterOperator,
                                  }
                                : r
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      >
                        {OPERATORS.map((op) => (
                          <option key={op.id} value={op.id}>
                            {op.label}
                          </option>
                        ))}
                      </select>

                      <div>
                        <input
                          type="text"
                          list={suggestions.length > 0 ? datalistId : undefined}
                          disabled={
                            rule.operator === "is_empty" ||
                            rule.operator === "is_not_empty"
                          }
                          placeholder={
                            rule.operator === "in"
                              ? "e.g. ABA, Cash"
                              : suggestions.length > 0
                                ? `Pick or type (e.g. ${suggestions[0]})`
                                : "Value..."
                          }
                          value={rule.value}
                          onChange={(e) =>
                            setDraftFilters((prev) =>
                              prev.map((r) =>
                                r.id === rule.id
                                  ? { ...r, value: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs disabled:opacity-40"
                        />
                        {suggestions.length > 0 && (
                          <datalist id={datalistId}>
                            {suggestions.map((val) => (
                              <option key={val} value={val} />
                            ))}
                          </datalist>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-label="Delete filter rule"
                        onClick={() =>
                          setDraftFilters((prev) =>
                            prev.filter((r) => r.id !== rule.id)
                          )
                        }
                        className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: GROUPING, DEFAULT SORT & QUICK TOOLBAR FILTERS */}
        {tab === "layout" && (
          <div className="space-y-4">
            {/* Row Grouping & Default Sort */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Group Rows By (Subtotals)
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Group rows by <strong>any</strong> PMS variable to get collapsible
                  summary sections with automatic subtotals.
                </p>
                <select
                  aria-label="Group rows by variable"
                  value={draftGroupBy ?? ""}
                  onChange={(e) => setDraftGroupBy(e.target.value || null)}
                  className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                >
                  <option value="">Flat Rows (No Grouping)</option>
                  {renderFieldOptGroups()}
                </select>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Default Sort Order
                </h2>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Set how rows are sorted automatically when this report opens.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px] gap-2">
                  <select
                    aria-label="Default sort column"
                    value={draftSortBy?.field ?? ""}
                    onChange={(e) => {
                      const field = e.target.value;
                      if (!field) {
                        setDraftSortBy(null);
                      } else {
                        setDraftSortBy({
                          field,
                          desc: draftSortBy?.desc ?? true,
                        });
                      }
                    }}
                    className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    <option value="">Default API Order</option>
                    {renderFieldOptGroups()}
                  </select>

                  <select
                    aria-label="Default sort direction"
                    disabled={!draftSortBy}
                    value={draftSortBy?.desc ? "desc" : "asc"}
                    onChange={(e) =>
                      setDraftSortBy((prev) =>
                        prev ? { ...prev, desc: e.target.value === "desc" } : null
                      )
                    }
                    className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs disabled:opacity-40"
                  >
                    <option value="desc">Descending</option>
                    <option value="asc">Ascending</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Quick Toolbar Filter Dropdowns */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Quick Toolbar Filter Dropdowns ({draftQuickFilters.length})
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Pick which variables appear as one-click filter dropdowns on the Report
                    Studio &amp; Client Portal toolbar.
                  </p>
                </div>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setDraftQuickFilters(defaultQuickFilters)}
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Reset defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftQuickFilters([])}
                    className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {draftQuickFilters.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {draftQuickFilters.map((key) => {
                    const meta = allAvailableFields.find((f) => f.key === key);
                    return (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium"
                      >
                        <span>{draftAliases[key] || meta?.defaultLabel || key}</span>
                        <button
                          type="button"
                          aria-label={`Remove quick filter ${key}`}
                          onClick={() => toggleQuickFilter(key)}
                          className="hover:opacity-70 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <input
                type="search"
                placeholder="Search any variable to add as a toolbar dropdown..."
                value={quickFilterSearch}
                onChange={(e) => setQuickFilterSearch(e.target.value)}
                className="w-full h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-[220px] overflow-y-auto pr-1">
                {allAvailableFields
                  .filter((f) => {
                    const q = quickFilterSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      f.defaultLabel.toLowerCase().includes(q) ||
                      f.key.toLowerCase().includes(q) ||
                      f.sourceGroup.toLowerCase().includes(q)
                    );
                  })
                  .map((f) => {
                    const checked = draftQuickFilters.includes(f.key);
                    const distinctCount =
                      liveFieldStats.distinctSets.get(f.key)?.size ?? 0;
                    return (
                      <label
                        key={f.key}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs border cursor-pointer ${
                          checked
                            ? "border-[var(--accent)]/50 bg-[var(--accent-soft)]/30"
                            : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleQuickFilter(f.key)}
                          />
                          <span className="truncate">
                            <span className="font-medium block truncate">
                              {draftAliases[f.key] || f.defaultLabel}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-muted)] block truncate">
                              {f.key} · {f.sourceGroup}
                            </span>
                          </span>
                        </span>
                        {distinctCount > 0 && (
                          <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                            {distinctCount}
                            {distinctCount >= 40 ? "+" : ""}
                          </span>
                        )}
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: KPIS & CHART */}
        {tab === "visuals" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Chart Configuration
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">
                    Chart Type
                  </span>
                  <select
                    value={draftChart.type}
                    onChange={(e) =>
                      setDraftChart((c) => ({
                        ...c,
                        type: e.target.value as ChartType,
                      }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    <option value="bar">Bar Chart</option>
                    <option value="line">Line Chart</option>
                    <option value="area">Area Chart</option>
                    <option value="pie">Donut / Pie</option>
                    <option value="none">Hidden</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">
                    Group By (X-Axis)
                  </span>
                  <select
                    value={draftChart.xField}
                    onChange={(e) =>
                      setDraftChart((c) => ({ ...c, xField: e.target.value }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    {renderFieldOptGroups()}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">
                    Metric (Y-Axis)
                  </span>
                  <select
                    value={draftChart.yField}
                    onChange={(e) =>
                      setDraftChart((c) => ({ ...c, yField: e.target.value }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    {renderFieldOptGroups()}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">
                    Aggregation
                  </span>
                  <select
                    value={draftChart.aggregation}
                    onChange={(e) =>
                      setDraftChart((c) => ({
                        ...c,
                        aggregation: e.target.value as "sum" | "avg" | "count",
                      }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    <option value="sum">Sum</option>
                    <option value="avg">Average</option>
                    <option value="count">Row Count</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  KPI Summary Cards ({draftKpis.length})
                </h2>
                <button
                  type="button"
                  onClick={addKpiCard}
                  className="h-7 px-2.5 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add KPI
                </button>
              </div>
              {draftKpis.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] text-center py-4">
                  No KPI cards yet. Click &ldquo;Add KPI&rdquo; to display top-line metrics.
                </p>
              ) : (
                <div className="space-y-2">
                  {draftKpis.map((kpi) => (
                    <div
                      key={kpi.id}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_110px_100px_auto] gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={kpi.label}
                        onChange={(e) =>
                          setDraftKpis((prev) =>
                            prev.map((k) =>
                              k.id === kpi.id ? { ...k, label: e.target.value } : k
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      />
                      <select
                        value={kpi.field}
                        onChange={(e) =>
                          setDraftKpis((prev) =>
                            prev.map((k) =>
                              k.id === kpi.id ? { ...k, field: e.target.value } : k
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      >
                        {renderFieldOptGroups()}
                      </select>
                      <select
                        value={kpi.aggregation}
                        onChange={(e) =>
                          setDraftKpis((prev) =>
                            prev.map((k) =>
                              k.id === kpi.id
                                ? {
                                    ...k,
                                    aggregation: e.target.value as AggregationType,
                                  }
                                : k
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      >
                        <option value="sum">Sum</option>
                        <option value="avg">Average</option>
                        <option value="min">Min</option>
                        <option value="max">Max</option>
                        <option value="count">Count</option>
                        <option value="distinct">Distinct</option>
                      </select>
                      <select
                        value={kpi.format}
                        onChange={(e) =>
                          setDraftKpis((prev) =>
                            prev.map((k) =>
                              k.id === kpi.id
                                ? {
                                    ...k,
                                    format: e.target.value as "currency" | "number",
                                  }
                                : k
                            )
                          )
                        }
                        className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                      >
                        <option value="currency">Currency</option>
                        <option value="number">Number</option>
                      </select>
                      <button
                        type="button"
                        aria-label={`Delete KPI ${kpi.label}`}
                        onClick={() =>
                          setDraftKpis((prev) =>
                            prev.filter((k) => k.id !== kpi.id)
                          )
                        }
                        className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
        <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
          Changes apply immediately — click &ldquo;Save Report&rdquo; in the studio to store permanently.
        </span>
        <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            Apply Changes
          </button>
        </div>
      </div>
    </dialog>
  );
}
