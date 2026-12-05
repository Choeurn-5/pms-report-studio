"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Columns3,
  Filter,
  LineChart as LineChartIcon,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { validateFormulaExpression } from "@/lib/formula";
import type {
  AggregationType,
  CalculatedFieldDef,
  ChartType,
  DatasetDefinition,
  FilterOperator,
  FilterRule,
  KpiCardConfig,
  ReportChartConfig,
} from "@/types/pms";

const OPERATORS: { id: FilterOperator; label: string }[] = [
  { id: "contains", label: "Contains" },
  { id: "not_contains", label: "Does not contain" },
  { id: "equals", label: "Equals" },
  { id: "not_equals", label: "Not equals" },
  { id: "in", label: "In list (comma)" },
  { id: "gt", label: ">" },
  { id: "gte", label: ">=" },
  { id: "lt", label: "<" },
  { id: "lte", label: "<=" },
  { id: "is_empty", label: "Is empty" },
  { id: "is_not_empty", label: "Is not empty" },
];

export function CustomizeModal({
  open,
  onClose,
  datasetDef,
  visibleColumns,
  columnAliases,
  calculatedFields,
  filters,
  filterLogic,
  chart,
  kpis,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  datasetDef: DatasetDefinition;
  visibleColumns: string[];
  columnAliases: Record<string, string>;
  calculatedFields: CalculatedFieldDef[];
  filters: FilterRule[];
  filterLogic: "AND" | "OR";
  chart: ReportChartConfig;
  kpis: KpiCardConfig[];
  onApply: (next: {
    visibleColumns: string[];
    columnAliases: Record<string, string>;
    calculatedFields: CalculatedFieldDef[];
    filters: FilterRule[];
    filterLogic: "AND" | "OR";
    chart: ReportChartConfig;
    kpis: KpiCardConfig[];
  }) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<"columns" | "formulas" | "filters" | "visuals">(
    "columns"
  );

  const [draftCols, setDraftCols] = useState<string[]>(visibleColumns);
  const [draftAliases, setDraftAliases] = useState<Record<string, string>>(columnAliases);
  const [draftCalc, setDraftCalc] = useState<CalculatedFieldDef[]>(calculatedFields);
  const [draftFilters, setDraftFilters] = useState<FilterRule[]>(filters);
  const [draftLogic, setDraftLogic] = useState<"AND" | "OR">(filterLogic);
  const [draftChart, setDraftChart] = useState<ReportChartConfig>(chart);
  const [draftKpis, setDraftKpis] = useState<KpiCardConfig[]>(kpis);
  const [colSearch, setColSearch] = useState("");

  // New formula inputs
  const [newFormulaLabel, setNewFormulaLabel] = useState("");
  const [newFormulaExpr, setNewFormulaExpr] = useState("");
  const [newFormulaType, setNewFormulaType] = useState<"currency" | "number">("currency");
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

  const allAvailableFields = [
    ...datasetDef.fields.map((f) => ({
      key: f.key,
      defaultLabel: f.label,
      type: f.type,
      isCalculated: false,
    })),
    ...draftCalc.map((c) => ({
      key: c.key,
      defaultLabel: c.label,
      type: c.type,
      isCalculated: true,
    })),
  ];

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

  const addFormula = () => {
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
    const safeKey = `calc_${label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")}_${Date.now().toString().slice(-4)}`;
    const nextItem: CalculatedFieldDef = {
      id: `cf-${Date.now()}`,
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

  const addFilterRule = () => {
    const firstField = allAvailableFields[0]?.key || "id";
    setDraftFilters((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
        id: `kpi-${Date.now()}`,
        label: "New Metric",
        field: numField,
        aggregation: "sum",
        format: "currency",
      },
    ]);
  };

  const handleSave = () => {
    onApply({
      visibleColumns: draftCols.length > 0 ? draftCols : [allAvailableFields[0].key],
      columnAliases: draftAliases,
      calculatedFields: draftCalc,
      filters: draftFilters,
      filterLogic: draftLogic,
      chart: draftChart,
      kpis: draftKpis,
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="customize-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(94vw,860px)] max-h-[88vh] rounded-2xl p-0 shadow-2xl overflow-hidden open:flex open:flex-col"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div>
          <h1 id="customize-dialog-title" className="text-base font-semibold">
            Customize Report Builder
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Configure columns, rename headers, build formulas, filter rules, and charts for{" "}
            <strong>{datasetDef.name}</strong>
          </p>
        </div>
        <button
          type="button"
          aria-label="Close dialog"
          onClick={onClose}
          className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-5 pt-3 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50">
        {[
          { id: "columns", label: `Columns (${draftCols.length})`, icon: Columns3 },
          { id: "formulas", label: `Formulas (${draftCalc.length})`, icon: Calculator },
          { id: "filters", label: `Filter Rules (${draftFilters.length})`, icon: Filter },
          { id: "visuals", label: "KPIs & Chart", icon: LineChartIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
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
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {tab === "columns" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Available Fields ({allAvailableFields.length})
                </h2>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setDraftCols(allAvailableFields.map((f) => f.key))}
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Select all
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
              <input
                type="search"
                placeholder="Search fields..."
                value={colSearch}
                onChange={(e) => setColSearch(e.target.value)}
                className="w-full h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs"
              />
              <div className="max-h-[340px] overflow-y-auto space-y-1 pr-1">
                {allAvailableFields
                  .filter(
                    (f) =>
                      !colSearch.trim() ||
                      f.defaultLabel.toLowerCase().includes(colSearch.toLowerCase()) ||
                      f.key.toLowerCase().includes(colSearch.toLowerCase())
                  )
                  .map((f) => {
                    const checked = draftCols.includes(f.key);
                    return (
                      <label
                        key={f.key}
                        className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleColumn(f.key)}
                          />
                          <span className="min-w-0">
                            <span className="truncate font-medium block">
                              {f.defaultLabel}
                            </span>
                            <span className="truncate text-[10px] font-mono text-[var(--text-muted)] block">
                              {f.key}
                            </span>
                          </span>
                          {f.isCalculated && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                              fx
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {f.type}
                        </span>
                      </label>
                    );
                  })}
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Column Order & Custom Labels
              </h2>
              <div className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
                {draftCols.map((key, idx) => {
                  const meta = allAvailableFields.find((f) => f.key === key);
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2"
                    >
                      <span className="text-[11px] font-mono text-[var(--text-muted)] w-5">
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
                        className="flex-1 h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
                      />
                      <button
                        type="button"
                        aria-label="Move column up"
                        disabled={idx === 0}
                        onClick={() => moveColumn(key, -1)}
                        className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Move column down"
                        disabled={idx === draftCols.length - 1}
                        onClick={() => moveColumn(key, 1)}
                        className="p-1 rounded hover:bg-[var(--bg-elevated)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove column"
                        onClick={() => toggleColumn(key)}
                        className="p-1 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === "formulas" && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Create Calculated Column (No Excel Needed)
              </h2>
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
                    onClick={addFormula}
                    className="flex-1 h-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </div>
              {formulaErr && (
                <p className="text-xs text-[var(--danger)]">{formulaErr}</p>
              )}
              <div className="flex flex-wrap gap-1.5 items-center">
                <span className="text-[11px] text-[var(--text-muted)]">
                  Click field to insert:
                </span>
                {datasetDef.fields
                  .filter((f) => f.type === "currency" || f.type === "number")
                  .map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() =>
                        setNewFormulaExpr((prev) => (prev ? `${prev} ${f.key}` : f.key))
                      }
                      className="rounded px-2 py-0.5 text-[11px] font-mono border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent)] cursor-pointer"
                    >
                      {f.key}
                    </button>
                  ))}
              </div>
            </div>

            {draftCalc.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                No calculated columns yet. Add arithmetic formulas like{" "}
                <code>collect - withdraw</code> or <code>avg_rate * nights * 0.9</code>.
              </p>
            ) : (
              <div className="space-y-2">
                {draftCalc.map((cf) => (
                  <div
                    key={cf.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                  >
                    <div>
                      <div className="text-xs font-semibold">{cf.label}</div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {cf.key} = {cf.expression} ({cf.type})
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCalc((prev) => prev.filter((x) => x.id !== cf.id));
                        setDraftCols((prev) => prev.filter((k) => k !== cf.key));
                      }}
                      className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "filters" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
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
                No custom filter rules yet. Click &ldquo;Add Filter Rule&rdquo; to filter by any column.
              </p>
            ) : (
              <div className="space-y-2">
                {draftFilters.map((rule) => (
                  <div
                    key={rule.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_160px_1fr_auto] gap-2 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5"
                  >
                    <select
                      value={rule.field}
                      onChange={(e) =>
                        setDraftFilters((prev) =>
                          prev.map((r) =>
                            r.id === rule.id ? { ...r, field: e.target.value } : r
                          )
                        )
                      }
                      className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                    >
                      {allAvailableFields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {draftAliases[f.key] || f.defaultLabel}
                        </option>
                      ))}
                    </select>

                    <select
                      value={rule.operator}
                      onChange={(e) =>
                        setDraftFilters((prev) =>
                          prev.map((r) =>
                            r.id === rule.id
                              ? { ...r, operator: e.target.value as FilterOperator }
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

                    <input
                      type="text"
                      disabled={
                        rule.operator === "is_empty" || rule.operator === "is_not_empty"
                      }
                      placeholder={
                        rule.operator === "in" ? "e.g. ABA, Cash" : "Value..."
                      }
                      value={rule.value}
                      onChange={(e) =>
                        setDraftFilters((prev) =>
                          prev.map((r) =>
                            r.id === rule.id ? { ...r, value: e.target.value } : r
                          )
                        )
                      }
                      className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs disabled:opacity-40"
                    />

                    <button
                      type="button"
                      aria-label="Delete filter rule"
                      onClick={() =>
                        setDraftFilters((prev) => prev.filter((r) => r.id !== rule.id))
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
        )}

        {tab === "visuals" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Chart Configuration
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">Chart Type</span>
                  <select
                    value={draftChart.type}
                    onChange={(e) =>
                      setDraftChart((c) => ({ ...c, type: e.target.value as ChartType }))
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
                  <span className="text-[var(--text-secondary)] block">Group By (X-Axis)</span>
                  <select
                    value={draftChart.xField}
                    onChange={(e) =>
                      setDraftChart((c) => ({ ...c, xField: e.target.value }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    {allAvailableFields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {draftAliases[f.key] || f.defaultLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">Metric (Y-Axis)</span>
                  <select
                    value={draftChart.yField}
                    onChange={(e) =>
                      setDraftChart((c) => ({ ...c, yField: e.target.value }))
                    }
                    className="w-full h-8 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 text-xs"
                  >
                    {allAvailableFields.map((f) => (
                      <option key={f.key} value={f.key}>
                        {draftAliases[f.key] || f.defaultLabel}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-secondary)] block">Aggregation</span>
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
              <div className="space-y-2">
                {draftKpis.map((kpi) => (
                  <div
                    key={kpi.id}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_110px_100px_auto] gap-2 items-center"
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
                      {allAvailableFields.map((f) => (
                        <option key={f.key} value={f.key}>
                          {draftAliases[f.key] || f.defaultLabel}
                        </option>
                      ))}
                    </select>
                    <select
                      value={kpi.aggregation}
                      onChange={(e) =>
                        setDraftKpis((prev) =>
                          prev.map((k) =>
                            k.id === kpi.id
                              ? { ...k, aggregation: e.target.value as AggregationType }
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
                              ? { ...k, format: e.target.value as "currency" | "number" }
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
                      onClick={() =>
                        setDraftKpis((prev) => prev.filter((k) => k.id !== kpi.id))
                      }
                      className="p-1.5 rounded text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          Apply Customization
        </button>
      </div>
    </dialog>
  );
}
