"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { PublicPropertyConfig, ReportTemplate } from "@/types/pms";

export function SaveTemplateDialog({
  open,
  onClose,
  properties,
  initialTemplate,
  isExisting,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  properties: PublicPropertyConfig[];
  initialTemplate: ReportTemplate;
  isExisting: boolean;
  onSave: (meta: {
    mode: "update" | "create";
    name: string;
    description: string;
    category: string;
    propertyIds: string[];
    clientVisible: boolean;
  }) => Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(initialTemplate.name);
  const [description, setDescription] = useState(initialTemplate.description);
  const [category, setCategory] = useState(initialTemplate.category || "Custom");
  const [allProperties, setAllProperties] = useState(
    initialTemplate.propertyIds.length === 0
  );
  const [propertyIds, setPropertyIds] = useState<string[]>(initialTemplate.propertyIds);
  const [clientVisible, setClientVisible] = useState(initialTemplate.clientVisible);
  const [mode, setMode] = useState<"update" | "create">(
    isExisting ? "update" : "create"
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr("Report name is required");
      return;
    }
    setSaving(true);
    setErr(null);
    try {
      await onSave({
        mode,
        name: name.trim(),
        description: description.trim(),
        category: category.trim() || "Custom",
        propertyIds: allProperties ? [] : propertyIds,
        clientVisible,
      });
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save template");
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="save-tpl-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="m-auto w-[min(95dvw,520px)] max-h-[92dvh] rounded-2xl p-0 shadow-2xl overflow-hidden open:flex open:flex-col"
    >
      <form onSubmit={handleSubmit} className="flex flex-col max-h-[92dvh]">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h1 id="save-tpl-title" className="text-base font-semibold">
            Save Custom Report Template
          </h1>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
          {isExisting && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("update")}
                className={`flex-1 h-8 rounded-lg border font-medium cursor-pointer ${
                  mode === "update"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                Update Existing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("create");
                  setName((n) => (n.endsWith("(Custom)") ? n : `${n} (Custom)`));
                }}
                className={`flex-1 h-8 rounded-lg border font-medium cursor-pointer ${
                  mode === "create"
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                Save as New Report
              </button>
            </div>
          )}

          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Report Name</span>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Monthly Owner Cashflow Statement"
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-sm"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Category</span>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Finance, Reservations, POS & Charges, Operations..."
              className="w-full h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 text-xs"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-medium text-[var(--text-secondary)]">Description</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this report show for your team or client?"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 text-xs"
            />
          </label>

          <div className="space-y-2">
            <span className="font-medium text-[var(--text-secondary)] block">
              Available Properties
            </span>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allProperties}
                onChange={(e) => setAllProperties(e.target.checked)}
              />
              <span>Available for all properties</span>
            </label>
            {!allProperties && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                {properties.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 rounded-md border border-[var(--border-subtle)] px-2.5 py-1.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={propertyIds.includes(p.id)}
                      onChange={(e) =>
                        setPropertyIds((prev) =>
                          e.target.checked
                            ? [...prev, p.id]
                            : prev.filter((id) => id !== p.id)
                        )
                      }
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={clientVisible}
              onChange={(e) => setClientVisible(e.target.checked)}
            />
            <span>Publish to Client Portal (clients can view and download)</span>
          </label>

          {err && <p className="text-[var(--danger)]">{err}</p>}
        </div>

        <div className="flex justify-end gap-2 px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? "Saving..." : mode === "update" ? "Update Report" : "Save Report"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
