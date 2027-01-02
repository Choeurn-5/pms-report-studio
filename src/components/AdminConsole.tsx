"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Server,
  Share2,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BulkExportPanel } from "@/components/BulkExportPanel";
import { SchedulesPanel } from "@/components/SchedulesPanel";
import {
  loadBrowserProperties,
  loadBrowserTemplates,
  mergeProperties,
  mergeTemplates,
  removeBrowserProperty,
  removeBrowserTemplate,
  saveBrowserProperty,
  saveBrowserTemplate,
} from "@/lib/client-store";
import { isTemplateVisibleForProperty, RAW_DATASET_LIST } from "@/lib/datasets";
import type {
  DatasetKey,
  PublicPropertyConfig,
  ReportTemplate,
  StorageHealth,
} from "@/types/pms";

const ALL_DATASETS: DatasetKey[] = RAW_DATASET_LIST.map((d) => d.key);

interface PropertyDraft {
  id?: string;
  name: string;
  code: string;
  pid: string;
  baseUrl: string;
  username: string;
  password: string;
  currency: string;
  timezone: string;
  accentColor: string;
  enabled: boolean;
  enabledDatasets: DatasetKey[];
  notes: string;
  portalSlug: string;
  productSheetUrl: string;
  hiddenRoomTypes?: string[];
  textOverrides: Record<string, string>;
  hasPassword?: boolean;
  sealedToken?: string;
}

interface ScannedGarbledItem {
  overrideKey: string;
  kind: "product" | "category" | "charge" | "guest";
  rawText: string;
  code?: string;
  category?: string;
  price?: string;
  currentOverride: string;
}

const EMPTY_DRAFT: PropertyDraft = {
  name: "",
  code: "",
  pid: "",
  baseUrl: "https://app.inngeniuspms.com/hoteldesk/db.jsp",
  username: "",
  password: "",
  currency: "USD",
  timezone: "Asia/Phnom_Penh",
  accentColor: "#0ea5e9",
  enabled: true,
  enabledDatasets: ALL_DATASETS,
  notes: "",
  portalSlug: "",
  productSheetUrl: "",
  textOverrides: {},
};

export function AdminConsole() {
  const [tab, setTab] = useState<
    "properties" | "templates" | "schedules" | "export" | "deployment"
  >("properties");
  const [properties, setProperties] = useState<PublicPropertyConfig[]>([]);
  const [templates, setTemplates] = useState<ReportTemplate[]>([]);
  const [health, setHealth] = useState<StorageHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminPasscode, setAdminPasscode] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Property Modal
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<PropertyDraft>(EMPTY_DRAFT);
  const [savingProp, setSavingProp] = useState(false);
  const [testingProp, setTestingProp] = useState(false);
  const [scanningGarbled, setScanningGarbled] = useState(false);
  const [scannedItems, setScannedItems] = useState<ScannedGarbledItem[]>([]);
  const [manualOverrideKey, setManualOverrideKey] = useState("");
  const [manualOverrideVal, setManualOverrideVal] = useState("");
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [scanningRoomTypes, setScanningRoomTypes] = useState(false);
  const [scannedRoomTypes, setScannedRoomTypes] = useState<
    {
      roomType: string;
      roomCount: number;
      rooms: string[];
      reservationCount: number;
      hidden: boolean;
    }[]
  >([]);
  const [sheetSyncStatus, setSheetSyncStatus] = useState<{
    ok?: boolean;
    message?: string;
    serviceAccountEmail?: string;
    activationUrl?: string;
    csvFallback?: string;
  } | null>(null);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [cardTestStatus, setCardTestStatus] = useState<
    Record<string, { loading: boolean; ok?: boolean; text?: string }>
  >({});
  const [sessionPasswords, setSessionPasswords] = useState<Record<string, string>>({});

  // Per-property report visibility inside Edit Property modal
  const [draftHiddenTemplateIds, setDraftHiddenTemplateIds] = useState<string[]>([]);

  // Per-property report visibility modal inside Report Templates tab
  const accessDialogRef = useRef<HTMLDialogElement>(null);
  const [accessTemplate, setAccessTemplate] = useState<ReportTemplate | null>(null);
  const [accessHiddenIds, setAccessHiddenIds] = useState<string[]>([]);
  const [savingAccess, setSavingAccess] = useState(false);

  useEffect(() => {
    const dlg = accessDialogRef.current;
    if (!dlg) return;
    if (accessTemplate && !dlg.open) {
      dlg.showModal();
    } else if (!accessTemplate && dlg.open) {
      dlg.close();
    }
  }, [accessTemplate]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    const stored =
      adminPasscode ||
      (typeof window !== "undefined"
        ? sessionStorage.getItem("studio_admin_passcode") || ""
        : "");
    if (stored) h["x-admin-password"] = stored;
    return h;
  }, [adminPasscode]);

  const loadAll = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [propRes, tplRes] = await Promise.all([
        fetch("/api/properties", { cache: "no-store" }),
        fetch("/api/templates", { cache: "no-store" }),
      ]);
      const propJson = await propRes.json();
      const tplJson = await tplRes.json();
      const serverHealth = (propJson.health ?? null) as StorageHealth | null;
      const isDurable = Boolean(serverHealth?.persistent);
      const mergedProps = isDurable
        ? (propJson.properties ?? [])
        : mergeProperties(propJson.properties ?? [], loadBrowserProperties());
      const mergedTpls = isDurable
        ? (tplJson.templates ?? [])
        : mergeTemplates(tplJson.templates ?? [], loadBrowserTemplates());
      setProperties(mergedProps);
      setHealth(serverHealth);
      setTemplates(mergedTpls);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Failed to load admin configuration"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      const savedPass = sessionStorage.getItem("studio_admin_passcode") || "";
      if (savedPass) setAdminPasscode(savedPass);
      await loadAll();
    })();
    return () => {
      active = false;
    };
  }, [loadAll]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  const openAddProperty = () => {
    setDraft(EMPTY_DRAFT);
    setScannedItems([]);
    setManualOverrideKey("");
    setManualOverrideVal("");
    setSheetSyncStatus(null);
    setScannedRoomTypes([]);
    setTestResult(null);
    setDraftHiddenTemplateIds([]);
    setModalOpen(true);
  };

  const openEditProperty = (p: PublicPropertyConfig) => {
    setDraft({
      id: p.id,
      name: p.name,
      code: p.code,
      pid: p.pid,
      baseUrl: p.baseUrl,
      username: p.username,
      password: "",
      currency: p.currency,
      timezone: p.timezone,
      accentColor: p.accentColor,
      enabled: p.enabled,
      enabledDatasets: p.enabledDatasets,
      notes: p.notes || "",
      portalSlug: p.portalSlug || "",
      productSheetUrl: p.productSheetUrl || "",
      hiddenRoomTypes: p.hiddenRoomTypes,
      textOverrides: p.textOverrides || {},
      hasPassword: p.hasPassword,
      sealedToken: p.sealedToken,
    });
    setDraftHiddenTemplateIds(
      templates
        .filter((t) => !isTemplateVisibleForProperty(t, p.id))
        .map((t) => t.id)
    );
    setScannedItems([]);
    setManualOverrideKey("");
    setManualOverrideVal("");
    setSheetSyncStatus(null);
    setScannedRoomTypes([]);
    setTestResult(null);
    setModalOpen(true);
  };

  const handleScanRoomTypes = async () => {
    if (!draft.id && !draft.sealedToken) {
      setTestResult({
        ok: false,
        message: "Save this property first before scanning its InnGenius room types.",
      });
      return;
    }
    setScanningRoomTypes(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/properties/room-types", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          propertyId: draft.id,
          sealedToken: draft.sealedToken,
          action: "scan",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to scan room types");
      const list = (data.roomTypes ?? []) as {
        roomType: string;
        roomCount: number;
        rooms: string[];
        reservationCount: number;
        hidden: boolean;
      }[];
      setScannedRoomTypes(list);
      if (draft.hiddenRoomTypes === undefined) {
        setDraft((prev) => ({
          ...prev,
          hiddenRoomTypes: list.filter((r) => r.hidden).map((r) => r.roomType),
        }));
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Room type scan failed",
      });
    } finally {
      setScanningRoomTypes(false);
    }
  };

  const handleSyncPropertySheet = async () => {
    if (!draft.id && !draft.sealedToken) {
      setSheetSyncStatus({
        ok: false,
        message: "Save this property first before syncing POS products to Google Sheets.",
      });
      return;
    }
    if (!draft.productSheetUrl.trim()) {
      setSheetSyncStatus({
        ok: false,
        message: "Paste a Google Sheet URL above first.",
      });
      return;
    }
    setSyncingSheet(true);
    setSheetSyncStatus(null);
    try {
      const res = await fetch("/api/properties/sync-sheet", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          propertyId: draft.id,
          sealedToken: draft.sealedToken,
          sheetUrlOverride: draft.productSheetUrl.trim(),
        }),
      });
      const data = await res.json();
      setSheetSyncStatus(data);
    } catch (err) {
      setSheetSyncStatus({
        ok: false,
        message: err instanceof Error ? err.message : "Failed to sync Google Sheet",
      });
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleScanGarbled = async () => {
    if (!draft.id && !draft.sealedToken) {
      setTestResult({
        ok: false,
        message: "Save this property first before scanning its live ??? items.",
      });
      return;
    }
    setScanningGarbled(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/properties/scan-garbled", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          propertyId: draft.id,
          sealedToken: draft.sealedToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Scan failed");
      const items = (data.items ?? []) as ScannedGarbledItem[];
      setScannedItems(items);
      if (items.length === 0) {
        setTestResult({
          ok: true,
          message: "No garbled ??? product or category names detected in live PMS catalog.",
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Failed to scan PMS items",
      });
    } finally {
      setScanningGarbled(false);
    }
  };

  const handleTestModalConnection = async () => {
    setTestingProp(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/properties/test", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          propertyId: draft.id,
          sealedToken: draft.sealedToken,
          baseUrl: draft.baseUrl,
          pid: draft.pid,
          username: draft.username,
          password: draft.password || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setTestResult({
          ok: true,
          message: `Connected! ${data.sampleCount} sample items fetched in ${data.latencyMs}ms.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: data.error || "Connection failed",
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setTestingProp(false);
    }
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProp(true);
    setErrorBanner(null);
    setTestResult(null);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save property");
      }
      const savedProp = data.property as PublicPropertyConfig;
      if (draft.password.trim()) {
        setSessionPasswords((prev) => ({
          ...prev,
          [savedProp.id]: draft.password.trim(),
        }));
      }
      if (data.health) setHealth(data.health as StorageHealth);
      if (!data.health?.persistent) {
        saveBrowserProperty(savedProp);
      }
      setProperties((prev) => {
        const idx = prev.findIndex((p) => p.id === savedProp.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = savedProp;
          return next;
        }
        return [...prev, savedProp];
      });

      // Sync any per-property report visibility changes made inside Edit Property modal
      const changedTemplates = templates.filter((t) => {
        const wasVisible = isTemplateVisibleForProperty(t, savedProp.id);
        const shouldHide = draftHiddenTemplateIds.includes(t.id);
        return wasVisible === shouldHide;
      });
      if (changedTemplates.length > 0) {
        const nextTemplates = [...templates];
        for (const tpl of changedTemplates) {
          const shouldHide = draftHiddenTemplateIds.includes(tpl.id);
          const baseHidden = new Set(tpl.hiddenPropertyIds ?? []);
          if (shouldHide) {
            baseHidden.add(savedProp.id);
          } else {
            baseHidden.delete(savedProp.id);
          }
          // If template used a legacy whitelist and we're enabling this property, add it
          const nextPropIds =
            !shouldHide &&
            tpl.propertyIds.length > 0 &&
            !tpl.propertyIds.includes(savedProp.id)
              ? [...tpl.propertyIds, savedProp.id]
              : tpl.propertyIds;
          const updatedTpl: ReportTemplate = {
            ...tpl,
            propertyIds: nextPropIds,
            hiddenPropertyIds: Array.from(baseHidden),
          };
          const tRes = await fetch("/api/templates", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify(updatedTpl),
          });
          if (tRes.ok) {
            const tData = await tRes.json();
            const savedTpl = (tData.template as ReportTemplate) || updatedTpl;
            saveBrowserTemplate(savedTpl);
            const tIdx = nextTemplates.findIndex((x) => x.id === savedTpl.id);
            if (tIdx >= 0) nextTemplates[tIdx] = savedTpl;
          }
        }
        setTemplates(nextTemplates);
      }

      setModalOpen(false);
      showToast(`Saved property "${savedProp.name}"`);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Save failed",
      });
    } finally {
      setSavingProp(false);
    }
  };

  const handleDeleteProperty = async (prop: PublicPropertyConfig) => {
    if (!window.confirm(`Delete property "${prop.name}"?`)) return;
    const res = await fetch(`/api/properties/${prop.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      removeBrowserProperty(prop.id);
      setProperties((prev) => prev.filter((p) => p.id !== prop.id));
      showToast(`Deleted "${prop.name}"`);
    } else {
      const d = await res.json();
      setErrorBanner(d.error || "Failed to delete property");
    }
  };

  const handleQuickCardTest = async (prop: PublicPropertyConfig) => {
    setCardTestStatus((prev) => ({
      ...prev,
      [prop.id]: { loading: true },
    }));
    try {
      const res = await fetch("/api/properties/test", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          propertyId: prop.id,
          sealedToken: prop.sealedToken,
        }),
      });
      const data = await res.json();
      setCardTestStatus((prev) => ({
        ...prev,
        [prop.id]: {
          loading: false,
          ok: Boolean(data.ok),
          text: data.ok
            ? `Live (${data.latencyMs}ms · ${data.sampleCount} products)`
            : data.error || "Failed",
        },
      }));
    } catch {
      setCardTestStatus((prev) => ({
        ...prev,
        [prop.id]: { loading: false, ok: false, text: "Request failed" },
      }));
    }
  };

  const toggleTemplateVisibility = async (tpl: ReportTemplate) => {
    const updated: ReportTemplate = { ...tpl, clientVisible: !tpl.clientVisible };
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      const data = await res.json();
      const saved = (data.template as ReportTemplate) || updated;
      saveBrowserTemplate(saved);
      setTemplates((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      showToast(
        `${saved.name} is now ${saved.clientVisible ? "visible" : "hidden"} for all properties in Client Portal`
      );
    } else {
      const d = await res.json();
      setErrorBanner(d.error || "Update failed");
    }
  };

  const openTemplateAccessModal = (tpl: ReportTemplate) => {
    const hidden = properties
      .filter((p) => !isTemplateVisibleForProperty(tpl, p.id))
      .map((p) => p.id);
    setAccessHiddenIds(hidden);
    setAccessTemplate(tpl);
  };

  const handleSaveTemplateAccess = async () => {
    if (!accessTemplate) return;
    setSavingAccess(true);
    setErrorBanner(null);
    try {
      const updated: ReportTemplate = {
        ...accessTemplate,
        propertyIds: [],
        hiddenPropertyIds: accessHiddenIds,
      };
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(updated),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update property access");
      }
      const saved = (data.template as ReportTemplate) || updated;
      saveBrowserTemplate(saved);
      setTemplates((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      const visibleCount = properties.length - accessHiddenIds.length;
      setAccessTemplate(null);
      showToast(
        `"${saved.name}" visible to ${visibleCount}/${properties.length} hotel(s)`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingAccess(false);
    }
  };

  const duplicateTemplate = async (tpl: ReportTemplate) => {
    const { id: _ignored, ...rest } = tpl;
    void _ignored;
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        ...rest,
        name: `${tpl.name} (Copy)`,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const saved = data.template as ReportTemplate;
      saveBrowserTemplate(saved);
      setTemplates((prev) => [saved, ...prev]);
      showToast(`Duplicated "${tpl.name}"`);
    }
  };

  const deleteTemplate = async (tpl: ReportTemplate) => {
    if (!window.confirm(`Delete report template "${tpl.name}"?`)) return;
    const res = await fetch(`/api/templates/${tpl.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      removeBrowserTemplate(tpl.id);
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      showToast(`Deleted "${tpl.name}"`);
    }
  };

  const getPropertyPortalPath = (prop: PublicPropertyConfig): string => {
    if (prop.portalSlug && !prop.sealedToken) {
      return `/p/${encodeURIComponent(prop.portalSlug)}`;
    }
    if (prop.clientToken) {
      return `/portal?c=${encodeURIComponent(prop.clientToken)}`;
    }
    if (prop.sealedToken) {
      return `/portal?p=${encodeURIComponent(prop.sealedToken)}`;
    }
    return `/portal?property=${prop.id}`;
  };

  const copyPropertyClientLink = async (prop: PublicPropertyConfig) => {
    const pathUrl = getPropertyPortalPath(prop);
    const fullUrl = `${window.location.origin}${pathUrl}`;
    await navigator.clipboard.writeText(fullUrl);
    showToast(`Copied short Client Link (${pathUrl}) for "${prop.name}"`);
  };

  const copyTemplateLink = async (tpl: ReportTemplate) => {
    const targetProp =
      properties.find((p) => isTemplateVisibleForProperty(tpl, p.id)) ??
      properties[0];
    const basePath = targetProp ? getPropertyPortalPath(targetProp) : "/portal";
    const url = new URL(window.location.origin + basePath);
    url.searchParams.set("report", tpl.id);
    await navigator.clipboard.writeText(url.toString());
    showToast(
      `Copied short client link for "${tpl.name}"${targetProp ? ` (${targetProp.name})` : ""}`
    );
  };

  const downloadBackup = async () => {
    const res = await fetch("/api/backup", { headers: authHeaders() });
    const data = await res.json();
    if (!res.ok) {
      setErrorBanner(data.error || "Backup failed");
      return;
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyVercelEnvJson = async () => {
    const payload = properties.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      pid: p.pid,
      baseUrl: p.baseUrl,
      username: p.username,
      password: sessionPasswords[p.id] || "REPLACE_WITH_PASSWORD",
      currency: p.currency,
      timezone: p.timezone,
      accentColor: p.accentColor,
      enabled: p.enabled,
      enabledDatasets: p.enabledDatasets,
    }));
    await navigator.clipboard.writeText(JSON.stringify(payload));
    showToast(
      `Copied PMS_PROPERTIES_JSON for ${properties.length} properties to clipboard`
    );
  };

  const importBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(parsed),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Restore failed");
      await loadAll();
      showToast(
        `Restored ${data.propertyCount} properties and ${data.templateCount} templates`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Invalid backup file");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <AppShell>
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-5 left-3 right-3 md:left-auto md:right-5 z-50 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-medium text-center md:text-left shadow-lg"
        >
          {toast}
        </div>
      )}

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              Multi-Property Admin Panel
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Connect multiple InnGenius PMS properties, manage client report templates,
              and monitor Vercel storage readiness.
            </p>
          </div>

          {health?.adminAuthEnabled && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <KeyRound className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Admin Session Active</span>
            </div>
          )}
        </div>

        {errorBanner && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-3 text-xs text-[var(--danger)] flex items-center justify-between"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {health?.firestoreError && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-4 py-3 text-xs text-[var(--text-primary)] space-y-1"
          >
            <div className="font-semibold text-[var(--warning)]">
              Cloud Firestore Permission Needed
            </div>
            <p className="text-[var(--text-secondary)]">
              Firebase credentials were loaded, but Firestore returned:{" "}
              <code>{health.firestoreError}</code>. Grant the{" "}
              <strong>Cloud Datastore User</strong> role to your{" "}
              <code>firebase-adminsdk-fbsvc@...</code> service account in Google Cloud IAM,
              then click Refresh.
            </p>
          </div>
        )}

        {health && !health.persistent && !health.firestoreError && (
          <div
            role="status"
            className="rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 px-4 py-3 text-xs text-[var(--text-primary)] space-y-1"
          >
            <div className="font-semibold text-[var(--accent)]">
              Browser Fallback Mode Active (No Cloud Firestore Env Set)
            </div>
            <p className="text-[var(--text-secondary)]">
              Add <code>FIREBASE_SERVICE_ACCOUNT_BASE64</code> and{" "}
              <code>STUDIO_SECRET</code> in Vercel Environment Variables to persist all
              hotels and custom reports permanently in Cloud Firestore across all users.
            </p>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1 border-b border-[var(--border-subtle)]">
          {[
            {
              id: "properties",
              shortLabel: `Hotels (${properties.length})`,
              label: `Properties (${properties.length})`,
            },
            {
              id: "templates",
              shortLabel: `Reports (${templates.length})`,
              label: `Report Templates (${templates.length})`,
            },
            {
              id: "schedules",
              shortLabel: "Auto Send",
              label: "Auto Send (Schedules)",
            },
            {
              id: "export",
              shortLabel: "All Pages",
              label: "Bulk Export (All Pages)",
            },
            {
              id: "deployment",
              shortLabel: "Storage",
              label: "Vercel & Storage",
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-2 sm:px-4 py-2.5 text-xs font-semibold border-b-2 text-center whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="sm:hidden">{t.shortLabel}</span>
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading configuration...
          </div>
        ) : tab === "properties" ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Each property connects securely via server-side Basic Auth using its
                InnGenius <code>pid</code>. Passwords are encrypted and never sent back to
                the browser.
              </p>
              <button
                type="button"
                onClick={openAddProperty}
                className="w-full sm:w-auto justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> Add Property
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {properties.map((prop) => {
                const status = cardTestStatus[prop.id];
                return (
                  <article
                    key={prop.id}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="h-9 w-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                            style={{ backgroundColor: prop.accentColor || "#0ea5e9" }}
                          >
                            {prop.code.slice(0, 3)}
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-sm font-semibold truncate">{prop.name}</h2>
                            <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                              PID: {prop.pid} · {prop.currency}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            prop.enabled
                              ? "bg-emerald-500/10 text-[var(--success)]"
                              : "bg-slate-500/10 text-[var(--text-muted)]"
                          }`}
                        >
                          {prop.enabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--text-secondary)] space-y-1">
                        <div>
                          User: <code className="text-[11px]">{prop.username}</code> · TZ:{" "}
                          <code className="text-[11px]">{prop.timezone}</code>
                        </div>
                        {prop.portalSlug && (
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-[var(--text-muted)]">Short Link:</span>
                            <code className="rounded bg-[var(--accent-soft)] text-[var(--accent)] px-1.5 py-0.5 font-mono">
                              /p/{prop.portalSlug}
                            </code>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1 pt-1">
                          {prop.enabledDatasets.map((ds) => (
                            <span
                              key={ds}
                              className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-secondary)]"
                            >
                              {ds}
                            </span>
                          ))}
                        </div>
                      </div>

                      {status && (
                        <div
                          className={`text-[11px] flex items-center gap-1.5 ${
                            status.loading
                              ? "text-[var(--text-muted)]"
                              : status.ok
                                ? "text-[var(--success)]"
                                : "text-[var(--danger)]"
                          }`}
                        >
                          {status.loading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : status.ok ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          <span>{status.loading ? "Testing connection..." : status.text}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickCardTest(prop)}
                          className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Activity className="h-3 w-3" /> Test
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProperty(prop)}
                          className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${prop.name}`}
                          onClick={() => handleDeleteProperty(prop)}
                          className="h-7 px-2 rounded-md border border-[var(--border-subtle)] text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyPropertyClientLink(prop)}
                          className="h-7 px-2.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Share2 className="h-3 w-3" /> Copy Short Link
                        </button>
                        <a
                          href={getPropertyPortalPath(prop)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                        >
                          Open <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : tab === "templates" ? (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-[var(--text-secondary)]">
                Create or customize reports in the Report Studio, then control which
                templates appear in the Client Portal.
              </p>
              <Link
                href="/"
                className="w-full sm:w-auto justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> New in Studio
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {templates.map((tpl) => {
                const visibleProps = properties.filter((p) =>
                  isTemplateVisibleForProperty(tpl, p.id)
                );
                const hiddenProps = properties.filter(
                  (p) => !isTemplateVisibleForProperty(tpl, p.id)
                );
                const badgeLabel =
                  properties.length === 0
                    ? "All Properties"
                    : hiddenProps.length === 0
                      ? "All Properties"
                      : visibleProps.length === 0
                        ? "Hidden (All Hotels)"
                        : `${visibleProps.length}/${properties.length} Properties`;
                return (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-[var(--accent-soft)] text-[var(--accent)] px-2 py-0.5 text-[10px] font-semibold">
                        {tpl.category} · {tpl.dataset}
                      </span>
                      <button
                        type="button"
                        onClick={() => openTemplateAccessModal(tpl)}
                        title="Choose which properties can see or hide this report"
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          hiddenProps.length > 0
                            ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                            : "border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                        }`}
                      >
                        <Building2 className="h-3 w-3 shrink-0" />
                        <span>{badgeLabel}</span>
                      </button>
                    </div>
                    <h2 className="text-sm font-semibold">{tpl.name}</h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {tpl.description || "Custom report template"}
                    </p>
                    {hiddenProps.length > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300">
                        Hidden for: {hiddenProps.map((p) => p.code || p.name).join(", ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleTemplateVisibility(tpl)}
                        title="Show or hide this report for ALL properties in Client Portal"
                        className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {tpl.clientVisible ? (
                          <>
                            <Eye className="h-3 w-3 text-[var(--success)]" /> Visible (All)
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3 text-[var(--text-muted)]" /> Hidden (All)
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openTemplateAccessModal(tpl)}
                        className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Building2 className="h-3 w-3" /> Per Hotel
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateTemplate(tpl)}
                        className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => copyTemplateLink(tpl)}
                        className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="h-3 w-3" /> Share
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${tpl.name}`}
                        onClick={() => deleteTemplate(tpl)}
                        className="h-7 px-2 rounded-md border border-[var(--border-subtle)] text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>

                    <Link
                      href={`/?report=${tpl.id}`}
                      className="text-[11px] font-medium text-[var(--accent)] hover:underline"
                    >
                      Open in Studio →
                    </Link>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        ) : tab === "schedules" ? (
          <SchedulesPanel
            properties={properties}
            templates={templates}
            showToast={showToast}
          />
        ) : tab === "export" ? (
          <BulkExportPanel
            properties={properties}
            showToast={showToast}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-sm font-semibold">Storage & Vercel Persistence</h2>
              </div>
              <div className="text-xs space-y-2 text-[var(--text-secondary)]">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
                  <span>Active Storage Mode</span>
                  <strong className="font-mono text-[var(--text-primary)]">
                    {health?.mode ?? "unknown"}
                  </strong>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
                  <span>Cloud / Disk Persistence</span>
                  <strong
                    className={
                      health?.mode === "firestore" || health?.persistent
                        ? "text-[var(--success)]"
                        : "text-[var(--warning)]"
                    }
                  >
                    {health?.mode === "firestore"
                      ? "Connected (Firebase Cloud Firestore)"
                      : health?.persistent
                        ? "Local Disk (.data)"
                        : "Stateless Browser Fallback"}
                  </strong>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated)] px-3 py-2">
                  <span>Properties Seeded via Env</span>
                  <strong>{health?.envSeededCount ?? 0}</strong>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)]">
                  Firebase + Vercel Production Setup
                </div>
                <ol className="list-decimal pl-4 space-y-1 text-[var(--text-secondary)]">
                  <li>
                    Set <code>FIREBASE_SERVICE_ACCOUNT_BASE64</code> in Vercel Environment
                    Variables so all hotels and custom reports persist in Cloud Firestore.
                  </li>
                  <li>
                    Set <code>STUDIO_SECRET</code> (random 32+ char string) to encrypt
                    InnGenius passwords stored in Firestore.
                  </li>
                  <li>
                    Set <code>ADMIN_EMAIL</code> and <code>ADMIN_PASSWORD</code> to lock admin login, and
                    share <code>/portal?property=...</code> links with your clients.
                  </li>
                </ol>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-sm font-semibold">Backup & Migrate Configuration</h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Export all custom report templates and property metadata as JSON to back
                up locally or import into a fresh Vercel deployment.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={downloadBackup}
                  className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export Backup JSON
                </button>
                <label className="h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" /> Import Backup JSON
                  <input
                    type="file"
                    accept="application/json"
                    onChange={importBackup}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={copyVercelEnvJson}
                  className="h-9 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy PMS_PROPERTIES_JSON
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Property Dialog */}
      <dialog
        ref={dialogRef}
        aria-labelledby="prop-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          setModalOpen(false);
        }}
        className="m-0 w-[100dvw] h-[100dvh] max-w-none max-h-[100dvh] rounded-none sm:m-auto sm:w-[min(94dvw,620px)] sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl p-0 shadow-2xl overflow-hidden open:flex open:flex-col"
      >
        <form onSubmit={handleSaveProperty} className="flex flex-col h-full sm:max-h-[90dvh]">
          <div className="flex items-center justify-between px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 sm:py-4 border-b border-[var(--border-subtle)] shrink-0">
            <h1 id="prop-dialog-title" className="text-base font-semibold">
              {draft.id ? "Edit InnGenius Property" : "Connect InnGenius Property"}
            </h1>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setModalOpen(false)}
              className="h-9 w-9 sm:h-8 sm:w-8 rounded-lg inline-flex items-center justify-center hover:bg-[var(--bg-elevated)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="sm:col-span-2 space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  Property Name
                </span>
                <input
                  type="text"
                  required
                  autoFocus
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="e.g. Angkor Boutique Villa"
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Short Code</span>
                <input
                  type="text"
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                  placeholder="ABV-01"
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 uppercase font-mono"
                />
              </label>
            </div>

            {draft.id && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-3 py-2">
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                  Short Client URL: <code>/p/</code>
                </span>
                <input
                  type="text"
                  value={draft.portalSlug}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      portalSlug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, ""),
                    })
                  }
                  placeholder="rvt-8k3m9x"
                  className="flex-1 min-w-[140px] h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const chars = "0123456789abcdefghjkmnpqrstuvwxyz";
                    let suf = "";
                    for (let i = 0; i < 6; i++) {
                      suf += chars[Math.floor(Math.random() * chars.length)];
                    }
                    const pfx = (draft.code || draft.name || "hotel")
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "")
                      .slice(0, 8) || "hotel";
                    setDraft({ ...draft, portalSlug: `${pfx}-${suf}` });
                  }}
                  className="h-8 px-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium cursor-pointer shrink-0"
                >
                  New Random Link
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  InnGenius PID / HID
                </span>
                <input
                  type="text"
                  required
                  value={draft.pid}
                  onChange={(e) => {
                    const raw = e.target.value;
                    let nextPid = raw;
                    if (raw.includes("http://") || raw.includes("https://")) {
                      try {
                        const u = new URL(raw.trim());
                        nextPid = u.searchParams.get("pid") || u.searchParams.get("hid") || raw;
                      } catch {
                        nextPid = raw;
                      }
                    }
                    setDraft({ ...draft, pid: nextPid });
                  }}
                  placeholder="1699bd8770c (or paste InnGenius URL)"
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  Programmatic Base URL
                </span>
                <input
                  type="url"
                  required
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  API Username
                </span>
                <input
                  type="text"
                  required
                  value={draft.username}
                  onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">
                  API Password {draft.hasPassword ? "(leave blank to keep)" : ""}
                </span>
                <input
                  type="password"
                  required={!draft.id}
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  placeholder={draft.hasPassword ? "••••••••" : "Enter password"}
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Currency</span>
                <input
                  type="text"
                  value={draft.currency}
                  onChange={(e) =>
                    setDraft({ ...draft, currency: e.target.value.toUpperCase() })
                  }
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Timezone</span>
                <input
                  type="text"
                  value={draft.timezone}
                  onChange={(e) => setDraft({ ...draft, timezone: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[var(--text-secondary)]">Badge Color</span>
                <input
                  type="color"
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-1 cursor-pointer"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="font-medium text-[var(--text-secondary)] block">
                Enabled InnGenius Endpoints
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {RAW_DATASET_LIST.map((ds) => {
                  const checked = draft.enabledDatasets.includes(ds.key);
                  return (
                    <label
                      key={ds.key}
                      className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            enabledDatasets: e.target.checked
                              ? [...draft.enabledDatasets, ds.key]
                              : draft.enabledDatasets.filter((k) => k !== ds.key),
                          })
                        }
                      />
                      <span className="truncate font-medium">{ds.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {templates.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Visible Reports for This Property (
                    {templates.length - draftHiddenTemplateIds.length}/{templates.length})
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setDraftHiddenTemplateIds([])}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Show all
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftHiddenTemplateIds(templates.map((t) => t.id))
                      }
                      className="text-[var(--text-muted)] hover:underline cursor-pointer"
                    >
                      Hide all
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {templates.map((tpl) => {
                    const visible = !draftHiddenTemplateIds.includes(tpl.id);
                    return (
                      <label
                        key={tpl.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer ${
                          visible
                            ? "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                            : "border-amber-500/35 bg-amber-500/5 text-[var(--text-muted)]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={(e) =>
                              setDraftHiddenTemplateIds((prev) =>
                                e.target.checked
                                  ? prev.filter((id) => id !== tpl.id)
                                  : Array.from(new Set([...prev, tpl.id]))
                              )
                            }
                          />
                          <span className="truncate font-medium">{tpl.name}</span>
                        </span>
                        {!tpl.clientVisible && (
                          <span className="text-[10px] rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 shrink-0">
                            Global Hidden
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              <span>Property Active</span>
            </label>

            {/* Hidden Room Types (InnGenius "Hide from room reports (other rentals)") */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Hidden Room Types ({draft.hiddenRoomTypes?.length ?? "Auto"})
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Check non-rental types like <em>Desk Folio</em>,{" "}
                    <em>Family Connecting room</em>, or <em>Meeting Room</em> matching
                    InnGenius&apos;s <em>Hide from room reports</em> setting.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={scanningRoomTypes}
                  onClick={handleScanRoomTypes}
                  className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {scanningRoomTypes ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  Scan Room Types
                </button>
              </div>

              {scannedRoomTypes.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {scannedRoomTypes.map((rt) => {
                    const currentHidden = draft.hiddenRoomTypes ?? [];
                    const isHidden = currentHidden.some(
                      (h) => h.toLowerCase() === rt.roomType.toLowerCase()
                    );
                    return (
                      <label
                        key={rt.roomType}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 cursor-pointer ${
                          isHidden
                            ? "border-amber-500/35 bg-amber-500/5 text-[var(--text-muted)]"
                            : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={isHidden}
                            onChange={(e) => {
                              setDraft((prev) => {
                                const list = prev.hiddenRoomTypes ?? [];
                                return {
                                  ...prev,
                                  hiddenRoomTypes: e.target.checked
                                    ? Array.from(new Set([...list, rt.roomType]))
                                    : list.filter(
                                        (x) =>
                                          x.toLowerCase() !==
                                          rt.roomType.toLowerCase()
                                      ),
                                };
                              });
                            }}
                          />
                          <span className="truncate font-medium">
                            {rt.roomType}{" "}
                            <span className="text-[10px] text-[var(--text-muted)]">
                              ({rt.roomCount})
                            </span>
                          </span>
                        </span>
                        <span className="text-[10px] font-semibold shrink-0">
                          {isHidden ? "Hidden" : "Shown"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Google Sheet Multi-Type Product Account Mapping */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="font-semibold text-[var(--text-primary)]">
                    Google Sheet Multi-Type Account Mapping
                  </span>
                </div>
                {draft.productSheetUrl.trim() && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={draft.productSheetUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-7 px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      <ExternalLink className="h-3 w-3" /> Open
                    </a>
                    <button
                      type="button"
                      disabled={syncingSheet}
                      onClick={handleSyncPropertySheet}
                      className="h-7 px-2.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {syncingSheet ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      Sync New POS Products
                    </button>
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] block">
                  Link a Google Sheet with columns <code>account_group_1</code>,{" "}
                  <code>account_group_2</code>, <code>account_group_3</code>,{" "}
                  <code>tags</code> so items like <em>Ice Latte</em> belong to{" "}
                  <em>Beverage, Coffee, Drink</em> at the same time (stored as 1 URL in Firebase).
                </span>
                <input
                  type="url"
                  value={draft.productSheetUrl}
                  onChange={(e) =>
                    setDraft({ ...draft, productSheetUrl: e.target.value })
                  }
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit?usp=sharing"
                  className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-mono"
                />
              </label>

              {sheetSyncStatus && (
                <div
                  className={`rounded-lg px-3 py-2 text-[11px] space-y-1.5 ${
                    sheetSyncStatus.ok
                      ? "bg-emerald-500/10 text-[var(--success)]"
                      : "bg-amber-500/10 text-amber-800 dark:text-amber-200"
                  }`}
                >
                  <div>{sheetSyncStatus.message}</div>
                  {sheetSyncStatus.serviceAccountEmail && !sheetSyncStatus.ok && (
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <span>
                        Editor email:{" "}
                        <code className="font-mono">
                          {sheetSyncStatus.serviceAccountEmail}
                        </code>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(
                            sheetSyncStatus.serviceAccountEmail!
                          );
                          showToast("Copied service account email");
                        }}
                        className="underline font-semibold cursor-pointer"
                      >
                        Copy Email
                      </button>
                      {sheetSyncStatus.activationUrl && (
                        <a
                          href={sheetSyncStatus.activationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline font-semibold"
                        >
                          Enable Google Sheets API →
                        </a>
                      )}
                    </div>
                  )}
                  {sheetSyncStatus.csvFallback && (
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard.writeText(sheetSyncStatus.csvFallback!);
                        showToast("Copied new POS product rows (CSV)");
                      }}
                      className="h-7 px-2.5 rounded border border-current text-[11px] font-semibold cursor-pointer"
                    >
                      Copy New Rows (CSV)
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Khmer / Garbled (???) Display Name Overrides */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">
                    Khmer / Display Name Mapping ({Object.keys(draft.textOverrides).length})
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    InnGenius sends non-Latin text as <code>???</code> via ISO-8859-1. Scan
                    items below and enter the real Khmer names to display across reports &amp; exports.
                  </p>
                </div>
                {draft.id && (
                  <button
                    type="button"
                    disabled={scanningGarbled}
                    onClick={handleScanGarbled}
                    className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    {scanningGarbled && <Loader2 className="h-3 w-3 animate-spin" />}
                    Scan Live &ldquo;???&rdquo; Items
                  </button>
                )}
              </div>

              {scannedItems.length > 0 && (
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {scannedItems.map((item) => (
                    <div
                      key={item.overrideKey}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                        <span className="font-mono text-[var(--text-muted)]">
                          {item.kind.toUpperCase()} · {item.code || item.overrideKey}
                          {item.category ? ` · ${item.category}` : ""}
                          {item.price ? ` · $${item.price}` : ""}
                        </span>
                        <span className="font-mono text-[var(--text-secondary)] truncate max-w-[220px]">
                          {item.rawText}
                        </span>
                      </div>
                      <input
                        type="text"
                        placeholder="Enter Khmer or readable display name..."
                        value={draft.textOverrides[item.overrideKey] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraft((prev) => {
                            const next = { ...prev.textOverrides };
                            if (val.trim()) next[item.overrideKey] = val;
                            else delete next[item.overrideKey];
                            return { ...prev, textOverrides: next };
                          });
                        }}
                        className="w-full h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              {Object.keys(draft.textOverrides).length > 0 && scannedItems.length === 0 && (
                <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                  {Object.entries(draft.textOverrides).map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5"
                    >
                      <span className="font-mono text-[11px] text-[var(--text-muted)] truncate max-w-[140px]">
                        {k}
                      </span>
                      <span className="text-[var(--text-muted)]">→</span>
                      <input
                        type="text"
                        value={v}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            textOverrides: { ...prev.textOverrides, [k]: e.target.value },
                          }))
                        }
                        className="flex-1 h-7 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={`Remove mapping ${k}`}
                        onClick={() =>
                          setDraft((prev) => {
                            const next = { ...prev.textOverrides };
                            delete next[k];
                            return { ...prev, textOverrides: next };
                          })
                        }
                        className="p-1 text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-1.5 pt-1">
                <input
                  type="text"
                  placeholder="Raw key (e.g. code:0002 or ???????????)"
                  value={manualOverrideKey}
                  onChange={(e) => setManualOverrideKey(e.target.value)}
                  className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs font-mono"
                />
                <input
                  type="text"
                  placeholder="Khmer display name (e.g. បាយឆា)"
                  value={manualOverrideVal}
                  onChange={(e) => setManualOverrideVal(e.target.value)}
                  className="h-8 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const k = manualOverrideKey.trim();
                    const v = manualOverrideVal.trim();
                    if (!k || !v) return;
                    setDraft((prev) => ({
                      ...prev,
                      textOverrides: { ...prev.textOverrides, [k]: v },
                    }));
                    setManualOverrideKey("");
                    setManualOverrideVal("");
                  }}
                  className="h-8 px-3 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] text-xs font-medium cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {testResult && (
            <div
              role="status"
              className={`mx-5 mb-2 rounded-lg px-3 py-2 text-xs flex items-center gap-2 ${
                testResult.ok
                  ? "bg-emerald-500/10 text-[var(--success)]"
                  : "bg-rose-500/10 text-[var(--danger)]"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
            <button
              type="button"
              disabled={testingProp}
              onClick={handleTestModalConnection}
              className="w-full sm:w-auto justify-center h-10 sm:h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {testingProp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Activity className="h-3.5 w-3.5" />
              )}
              Test Live Connection
            </button>

            <div className="flex gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProp}
                className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingProp ? "Saving..." : "Save Property"}
              </button>
            </div>
          </div>
        </form>
      </dialog>

      {/* Per-Property Report Visibility Modal */}
      <dialog
        ref={accessDialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setAccessTemplate(null);
        }}
        className="m-auto w-[min(94vw,460px)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-0 shadow-2xl backdrop:bg-black/60"
      >
        {accessTemplate && (
          <div className="flex flex-col">
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold truncate">
                  Report Access by Hotel
                </h2>
                <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {accessTemplate.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAccessTemplate(null)}
                className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-secondary)]">
                  Uncheck any hotel to hide this report for that property only.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAccessHiddenIds([])}
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Show all
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAccessHiddenIds(properties.map((p) => p.id))
                    }
                    className="text-[var(--text-muted)] hover:underline cursor-pointer"
                  >
                    Hide all
                  </button>
                </div>
              </div>

              {!accessTemplate.clientVisible && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                  Note: This report is currently <strong>Hidden (All)</strong> globally in Client Portal. Turn on global visibility if you want checked hotels&apos; clients to see it.
                </div>
              )}

              <div className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">
                {properties.length === 0 ? (
                  <p className="text-[var(--text-muted)] py-4 text-center">
                    No properties added yet.
                  </p>
                ) : (
                  properties.map((p) => {
                    const checked = !accessHiddenIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 cursor-pointer transition-colors ${
                          checked
                            ? "border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50"
                            : "border-amber-500/35 bg-amber-500/5"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setAccessHiddenIds((prev) =>
                                e.target.checked
                                  ? prev.filter((id) => id !== p.id)
                                  : Array.from(new Set([...prev, p.id]))
                              )
                            }
                          />
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: p.accentColor || "#0ea5e9" }}
                          />
                          <span className="truncate font-medium">
                            {p.code} · {p.name}
                          </span>
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            checked
                              ? "bg-emerald-500/10 text-[var(--success)]"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          {checked ? "Shown" : "Hidden"}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setAccessTemplate(null)}
                className="h-9 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAccess}
                onClick={handleSaveTemplateAccess}
                className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingAccess ? "Saving..." : "Save Access"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </AppShell>
  );
}
