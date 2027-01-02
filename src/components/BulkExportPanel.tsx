"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  Square,
  XCircle,
} from "lucide-react";
import { RAW_DATASET_LIST } from "@/lib/datasets";
import {
  fetchAllPmsPages,
  savePmsRowsAsJson,
  savePmsRowsAsXlsx,
  type PmsPagerProgress,
} from "@/lib/pms-pager";
import type { PublicPropertyConfig, RawDatasetKey } from "@/types/pms";

export function BulkExportPanel({
  properties,
  showToast,
}: {
  properties: PublicPropertyConfig[];
  showToast: (msg: string) => void;
}) {
  const [selectedPropId, setSelectedPropId] = useState<string>(
    properties[0]?.id ?? ""
  );
  const [meta, setMeta] = useState<RawDatasetKey>("paymentsdb");
  const [mode, setMode] = useState<"raw" | "normalized">("raw");
  const [stopBeforeDate, setStopBeforeDate] = useState<string>("");
  const [runningFormat, setRunningFormat] = useState<"xlsx" | "json" | null>(null);
  const [progress, setProgress] = useState<PmsPagerProgress | null>(null);
  const [lastSummary, setLastSummary] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const stopActionRef = useRef<"save" | "cancel" | null>(null);

  const effectivePropId = selectedPropId || properties[0]?.id || "";
  const selectedProp = properties.find((p) => p.id === effectivePropId);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const startDownload = async (format: "xlsx" | "json") => {
    if (!selectedProp || runningFormat) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    stopActionRef.current = null;

    setRunningFormat(format);
    setLastSummary(null);
    setProgress({
      meta,
      stageLabel: meta,
      pagesFetched: 0,
      rowsCollected: 0,
      oldestDate: "",
      newestDate: "",
      reachedEnd: false,
      stoppedEarly: false,
    });

    try {
      const result = await fetchAllPmsPages({
        property: selectedProp,
        meta,
        mode,
        stopBeforeDate:
          meta === "FullProductList" ? undefined : stopBeforeDate || undefined,
        maxPages: 600,
        chunkSize: 3,
        stageLabel: meta,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });

      if (stopActionRef.current === "cancel") {
        setLastSummary({
          ok: false,
          message: `Cancelled after ${result.pagesFetched} pages.`,
        });
        return;
      }

      if (result.rows.length === 0) {
        setLastSummary({
          ok: false,
          message: `No records returned from ${meta} (${result.pagesFetched} pages scanned).`,
        });
        return;
      }

      const stamp = new Date().toISOString().slice(0, 10);
      const baseName = `${selectedProp.code}_${meta}_${stopBeforeDate ? `from_${stopBeforeDate}` : "all"}_${stamp}`;
      if (format === "xlsx") {
        savePmsRowsAsXlsx(result.rows, meta, baseName);
      } else {
        savePmsRowsAsJson(result.rows, baseName);
      }

      const statusMsg = `Saved ${result.rows.length.toLocaleString()} records (${result.pagesFetched} pages${
        result.stoppedEarly ? ", partial" : ", complete"
      }) as .${format}`;
      setLastSummary({ ok: true, message: statusMsg });
      showToast(statusMsg);
    } catch (err) {
      setLastSummary({
        ok: false,
        message:
          err instanceof Error ? err.message : "Failed to download paged InnGenius data.",
      });
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setRunningFormat(null);
    }
  };

  const stopRun = (action: "save" | "cancel") => {
    stopActionRef.current = action;
    abortRef.current?.abort();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-semibold">
                All-Pages InnGenius Exporter (Next.js Pager)
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Built-in Next.js replacement for InnGenius&apos;s Python{" "}
              <code className="font-mono">download_all.py</code> and{" "}
              <code className="font-mono">download_all_as_xls.py</code> scripts. Loops{" "}
              <code className="font-mono">page=0, 1, 2...</code> progressively from your browser
              with zero serverless timeout and encrypted server-side Basic Auth.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)] block">
              Hotel Property
            </span>
            <select
              value={effectivePropId}
              disabled={Boolean(runningFormat)}
              onChange={(e) => setSelectedPropId(e.target.value)}
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)] block">
              InnGenius Endpoint (<code className="font-mono">meta</code>)
            </span>
            <select
              value={meta}
              disabled={Boolean(runningFormat)}
              onChange={(e) => setMeta(e.target.value as RawDatasetKey)}
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium"
            >
              {RAW_DATASET_LIST.map((ds) => (
                <option key={ds.key} value={ds.key}>
                  {ds.key} — {ds.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)] block">
              Stop Before Date (Optional)
            </span>
            <input
              type="date"
              disabled={Boolean(runningFormat) || meta === "FullProductList"}
              value={meta === "FullProductList" ? "" : stopBeforeDate}
              onChange={(e) => setStopBeforeDate(e.target.value)}
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono disabled:opacity-50"
            />
            <span className="text-[10.5px] text-[var(--text-muted)] block">
              Leave blank to fetch every page until end.
            </span>
          </label>

          <label className="space-y-1">
            <span className="font-medium text-[var(--text-secondary)] block">
              Column Format
            </span>
            <select
              value={mode}
              disabled={Boolean(runningFormat)}
              onChange={(e) => setMode(e.target.value as "raw" | "normalized")}
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium"
            >
              <option value="raw">Raw InnGenius Columns (1:1 API)</option>
              <option value="normalized">Studio Enriched Columns</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={!selectedProp || Boolean(runningFormat)}
            onClick={() => void startDownload("xlsx")}
            className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-45 cursor-pointer"
          >
            {runningFormat === "xlsx" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" />
            )}
            <span>Download All Pages (Excel .xlsx)</span>
          </button>

          <button
            type="button"
            disabled={!selectedProp || Boolean(runningFormat)}
            onClick={() => void startDownload("json")}
            className="h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            {runningFormat === "json" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileJson className="h-3.5 w-3.5 text-[var(--accent)]" />
            )}
            <span>Download All Pages (JSON .json)</span>
          </button>

          {runningFormat && (
            <>
              <button
                type="button"
                onClick={() => stopRun("save")}
                className="h-9 px-3.5 rounded-lg border border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Stop &amp; Save Collected</span>
              </button>
              <button
                type="button"
                onClick={() => stopRun("cancel")}
                className="h-9 px-3 rounded-lg border border-[var(--danger)]/40 text-[var(--danger)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Square className="h-3 w-3" />
                <span>Cancel</span>
              </button>
            </>
          )}
        </div>

        {/* Live Progress Strip */}
        {runningFormat && progress && (
          <div className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/45 p-3.5 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                Scanning <code className="font-mono">{progress.meta}</code> — Page{" "}
                {progress.pagesFetched}
              </span>
              <span className="font-mono tabular-nums text-[var(--accent)]">
                {progress.rowsCollected.toLocaleString()} records collected
              </span>
            </div>
            {(progress.oldestDate || progress.newestDate) && (
              <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                Date range reached: {progress.oldestDate || "—"} →{" "}
                {progress.newestDate || "—"}
                {stopBeforeDate ? ` (stopping before ${stopBeforeDate})` : " (fetching until end)"}
              </div>
            )}
          </div>
        )}

        {/* Result Banner */}
        {!runningFormat && lastSummary && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
              lastSummary.ok
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200"
            }`}
          >
            {lastSummary.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{lastSummary.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
