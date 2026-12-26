"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  Mail,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type {
  DeliveryChannelStatus,
  PublicPropertyConfig,
  ReportSchedule,
  ReportTemplate,
  ScheduleChannel,
  ScheduleDateMode,
  ScheduleFrequency,
} from "@/types/pms";

interface TelegramChatItem {
  id: string;
  title: string;
  type: string;
  username?: string;
}

const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function formatScheduleTiming(s: ReportSchedule): string {
  const tzLabel = s.timezone === "Asia/Phnom_Penh" ? "Cambodia" : s.timezone;
  if (s.frequency === "weekly") {
    return `Every ${WEEKDAY_LABELS[s.dayOfWeek ?? 1]} at ${s.timeOfDay} (${tzLabel})`;
  }
  if (s.frequency === "monthly") {
    return `Monthly on Day ${s.dayOfMonth ?? 1} at ${s.timeOfDay} (${tzLabel})`;
  }
  return `Daily at ${s.timeOfDay} (${tzLabel})`;
}

export function SchedulesPanel({
  properties,
  templates,
  showToast,
}: {
  properties: PublicPropertyConfig[];
  templates: ReportTemplate[];
  showToast: (msg: string) => void;
}) {
  const [schedules, setSchedules] = useState<ReportSchedule[]>([]);
  const [channels, setChannels] = useState<DeliveryChannelStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);

  // Modal state
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [frequency, setFrequency] = useState<ScheduleFrequency>("daily");
  const [timeOfDay, setTimeOfDay] = useState("07:30");
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [timezone, setTimezone] = useState("Asia/Phnom_Penh");
  const [dateRangeMode, setDateRangeMode] = useState<ScheduleDateMode>("yesterday");
  const [channel, setChannel] = useState<ScheduleChannel>("both");
  const [telegramInput, setTelegramInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [includePdf, setIncludePdf] = useState(true);
  const [includeLink, setIncludeLink] = useState(true);
  const [saving, setSaving] = useState(false);

  // Telegram chat finder
  const [findingChats, setFindingChats] = useState(false);
  const [foundChats, setFoundChats] = useState<TelegramChatItem[]>([]);
  const [chatErr, setChatErr] = useState<string | null>(null);

  // Encrypted Bot Token & SMTP settings panel
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [botTokenDraft, setBotTokenDraft] = useState("");
  const [savingBot, setSavingBot] = useState(false);
  const [smtpHostDraft, setSmtpHostDraft] = useState("");
  const [smtpPortDraft, setSmtpPortDraft] = useState("465");
  const [smtpSecureDraft, setSmtpSecureDraft] = useState(true);
  const [smtpUserDraft, setSmtpUserDraft] = useState("");
  const [smtpPassDraft, setSmtpPassDraft] = useState("");
  const [smtpFromDraft, setSmtpFromDraft] = useState("");
  const [savingSmtp, setSavingSmtp] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const looksLikeBotToken = /^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(
    telegramInput.trim()
  );

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/schedules", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load schedules.");
      setSchedules(data.schedules ?? []);
      setChannels(data.channels ?? null);
      if (data.channels) {
        setSmtpHostDraft(data.channels.smtpHost || "");
        setSmtpPortDraft(String(data.channels.smtpPort || 465));
        setSmtpSecureDraft(data.channels.smtpSecure !== false);
        setSmtpUserDraft(data.channels.smtpUser || "");
        setSmtpFromDraft(data.channels.smtpFrom || "");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load schedules.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.resolve();
      if (!active) return;
      await loadSchedules();
    })();
    return () => {
      active = false;
    };
  }, [loadSchedules]);

  const openCreate = () => {
    setEditingId(undefined);
    setName("");
    setPropertyId(properties[0]?.id || "");
    setTemplateId(templates[0]?.id || "");
    setEnabled(true);
    setFrequency("daily");
    setTimeOfDay("07:30");
    setDayOfWeek(1);
    setDayOfMonth(1);
    setTimezone("Asia/Phnom_Penh");
    setDateRangeMode("yesterday");
    setChannel("both");
    setTelegramInput("");
    setEmailInput("");
    setIncludePdf(true);
    setIncludeLink(true);
    setFoundChats([]);
    setChatErr(null);
    setOpen(true);
  };

  const openEdit = (s: ReportSchedule) => {
    setEditingId(s.id);
    setName(s.name);
    setPropertyId(s.propertyId);
    setTemplateId(s.templateId);
    setEnabled(s.enabled);
    setFrequency(s.frequency);
    setTimeOfDay(s.timeOfDay);
    setDayOfWeek(s.dayOfWeek ?? 1);
    setDayOfMonth(s.dayOfMonth ?? 1);
    setTimezone(s.timezone || "Asia/Phnom_Penh");
    setDateRangeMode(s.dateRangeMode);
    setChannel(s.channel);
    setTelegramInput(s.telegramChatIds.join(", "));
    setEmailInput(s.emailRecipients.join(", "));
    setIncludePdf(s.includePdf);
    setIncludeLink(s.includeLink);
    setFoundChats([]);
    setChatErr(null);
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          name,
          propertyId,
          templateId,
          enabled,
          frequency,
          timeOfDay,
          dayOfWeek,
          dayOfMonth,
          timezone,
          dateRangeMode,
          channel,
          telegramChatIds: telegramInput
            .split(/[,;\n]+/)
            .map((x) => x.trim())
            .filter(Boolean),
          emailRecipients: emailInput
            .split(/[,;\n]+/)
            .map((x) => x.trim())
            .filter(Boolean),
          includePdf,
          includeLink,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save schedule.");
      setOpen(false);
      await loadSchedules();
      showToast(`Saved schedule "${data.schedule.name}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (s: ReportSchedule) => {
    try {
      const res = await fetch("/api/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, enabled: !s.enabled }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update schedule.");
      await loadSchedules();
      showToast(
        `${!s.enabled ? "Enabled" : "Paused"} "${s.name}"`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Toggle failed.");
    }
  };

  const handleDelete = async (s: ReportSchedule) => {
    if (!confirm(`Delete auto-send schedule "${s.name}"?`)) return;
    try {
      const res = await fetch(`/api/schedules/${s.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed.");
      await loadSchedules();
      showToast(`Deleted "${s.name}"`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const handleSendTest = async (s: ReportSchedule) => {
    setTestingId(s.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/schedules/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduleId: s.id }),
      });
      const data = await res.json();
      await loadSchedules();
      if (data.ok) {
        showToast(`Test sent cleanly for "${s.name}"!`);
      } else {
        setErrorMsg(
          (data.errors || []).join(" | ") || "Some delivery channels failed."
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Test delivery failed.");
    } finally {
      setTestingId(null);
    }
  };

  const handleFindChats = async () => {
    setFindingChats(true);
    setChatErr(null);
    try {
      const res = await fetch("/api/schedules/telegram-chats", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setChatErr(data.error || "Could not fetch recent Telegram chats.");
        setFoundChats([]);
      } else {
        setFoundChats(data.chats ?? []);
        if ((data.chats ?? []).length === 0) {
          setChatErr(
            "No recent chats found. Send a message (or /start) to your Telegram bot first, then click again."
          );
        }
      }
    } catch {
      setChatErr("Network error reaching Telegram API.");
    } finally {
      setFindingChats(false);
    }
  };

  const addChatId = (id: string) => {
    const existing = telegramInput
      .split(/[,;\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!existing.includes(id)) {
      existing.push(id);
      setTelegramInput(existing.join(", "));
    }
  };

  const handleSaveBotToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!botTokenDraft.trim()) return;
    setSavingBot(true);
    setSettingsMsg(null);
    try {
      const res = await fetch("/api/schedules/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telegramBotToken: botTokenDraft.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not verify Bot Token.");
      setBotTokenDraft("");
      setChannels(data.channels);
      setSettingsMsg({
        ok: true,
        text: `Telegram Bot connected${data.botUsername ? ` (@${data.botUsername})` : ""}! Token encrypted in Cloud Firestore.`,
      });
      showToast("Telegram Bot verified & saved!");
    } catch (err) {
      setSettingsMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to save Bot Token.",
      });
    } finally {
      setSavingBot(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSmtp(true);
    setSettingsMsg(null);
    try {
      const res = await fetch("/api/schedules/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          smtpHost: smtpHostDraft.trim(),
          smtpPort: Number(smtpPortDraft) || 465,
          smtpSecure: smtpSecureDraft,
          smtpUser: smtpUserDraft.trim(),
          smtpPass: smtpPassDraft || undefined,
          smtpFrom: smtpFromDraft.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save SMTP settings.");
      setSmtpPassDraft("");
      setChannels(data.channels);
      setSettingsMsg({
        ok: true,
        text: "SMTP settings saved & encrypted in Cloud Firestore!",
      });
      showToast("SMTP settings saved!");
    } catch (err) {
      setSettingsMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Failed to save SMTP.",
      });
    } finally {
      setSavingSmtp(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Delivery Channel Readiness Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <Send className="h-3.5 w-3.5 text-sky-500" />
              Telegram Bot
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                channels?.telegramConfigured
                  ? "bg-emerald-500/10 text-[var(--success)]"
                  : "bg-amber-500/10 text-[var(--warning)]"
              }`}
            >
              {channels?.telegramConfigured
                ? `Connected (${channels.telegramSource === "admin" ? "Saved" : "Env"})`
                : "Needs Token"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--text-secondary)]">
              {channels?.telegramConfigured
                ? "Ready to send PDF + summary + link."
                : "Paste your @BotFather token to connect."}
            </p>
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="text-[11px] font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settingsOpen ? "Hide Setup" : "Configure"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-violet-500" />
              Custom Domain SMTP
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                channels?.smtpConfigured
                  ? "bg-emerald-500/10 text-[var(--success)]"
                  : "bg-amber-500/10 text-[var(--warning)]"
              }`}
            >
              {channels?.smtpConfigured ? "Connected" : "Needs SMTP"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              {channels?.smtpConfigured
                ? `${channels.smtpHost} · ${channels.smtpFrom}`
                : "Configure mail.domainname.com SMTP."}
            </p>
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              className="text-[11px] font-semibold text-[var(--accent)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settingsOpen ? "Hide Setup" : "Configure"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-emerald-500" />
              Cron Trigger
            </span>
            <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold bg-sky-500/10 text-[var(--accent)]">
              /api/cron/send-reports
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            {channels?.cronSecretConfigured
              ? "CRON_SECRET active. Ping every 15 min via cron-job.org or GitHub Actions."
              : "Optional: set CRON_SECRET and ping every 15 min."}
          </p>
        </div>
      </div>

      {/* Encrypted Telegram Bot & SMTP Setup Panel */}
      {settingsOpen && (
        <div className="rounded-2xl border border-[var(--accent)]/35 bg-[var(--bg-surface)] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">
                Telegram Bot &amp; Custom SMTP Setup
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Tokens and passwords are encrypted with AES-256-GCM before saving to
                Cloud Firestore (never sent back to the browser).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
            >
              Close
            </button>
          </div>

          {settingsMsg && (
            <div
              role="status"
              className={`rounded-lg px-3 py-2 text-xs font-medium border ${
                settingsMsg.ok
                  ? "border-emerald-500/35 bg-emerald-500/10 text-[var(--success)]"
                  : "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"
              }`}
            >
              {settingsMsg.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Telegram Bot Token Form */}
            <form
              onSubmit={handleSaveBotToken}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2.5 text-xs"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5 text-sky-500" />
                <span>Telegram Bot Token (from @BotFather)</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Paste your Bot Token here (format: <code>123456789:AAF...</code>) — not
                in the Chat ID box. Click Save &amp; Verify to test it live.
              </p>
              <input
                type="password"
                placeholder={
                  channels?.telegramConfigured
                    ? "•••••••• (Token saved — paste new to replace)"
                    : "Paste @BotFather token..."
                }
                value={botTokenDraft}
                onChange={(e) => setBotTokenDraft(e.target.value)}
                className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono"
              />
              <button
                type="submit"
                disabled={savingBot || !botTokenDraft.trim()}
                className="h-8 px-3.5 rounded-lg bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingBot && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save &amp; Verify Bot Token</span>
              </button>
            </form>

            {/* Custom Domain SMTP Form */}
            <form
              onSubmit={handleSaveSmtp}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-2.5 text-xs"
            >
              <div className="font-semibold flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-violet-500" />
                <span>Custom Domain SMTP Email</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  placeholder="mail.domainname.com"
                  value={smtpHostDraft}
                  onChange={(e) => setSmtpHostDraft(e.target.value)}
                  className="col-span-2 h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 font-mono"
                />
                <input
                  required
                  type="number"
                  placeholder="465"
                  value={smtpPortDraft}
                  onChange={(e) => setSmtpPortDraft(e.target.value)}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="SMTP Username"
                  value={smtpUserDraft}
                  onChange={(e) => setSmtpUserDraft(e.target.value)}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                />
                <input
                  type="password"
                  placeholder={
                    channels?.smtpConfigured ? "•••• (keep saved)" : "SMTP Password"
                  }
                  value={smtpPassDraft}
                  onChange={(e) => setSmtpPassDraft(e.target.value)}
                  className="h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  placeholder='From: "Report Studio <reports@domain.com>"'
                  value={smtpFromDraft}
                  onChange={(e) => setSmtpFromDraft(e.target.value)}
                  className="flex-1 h-8 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5"
                />
                <label className="inline-flex items-center gap-1 text-[11px] shrink-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={smtpSecureDraft}
                    onChange={(e) => setSmtpSecureDraft(e.target.checked)}
                  />
                  <span>SSL</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingSmtp}
                className="h-8 px-3.5 rounded-lg bg-violet-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingSmtp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save SMTP Settings</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2.5 text-xs text-[var(--danger)] flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header + Add Schedule Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs text-[var(--text-secondary)]">
          Automatically send PDF reports + summary text + private hotel-only portal
          link every day, week, or month on Cambodia time (<code>Asia/Phnom_Penh</code>).
        </p>
        <button
          type="button"
          onClick={openCreate}
          disabled={properties.length === 0 || templates.length === 0}
          className="w-full sm:w-auto justify-center h-10 sm:h-9 px-3.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> New Auto-Send Schedule
        </button>
      </div>

      {/* Schedules List */}
      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading schedules...
        </div>
      ) : schedules.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center space-y-2">
          <CalendarClock className="h-8 w-8 mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-semibold">No Auto-Send Schedules Yet</div>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Create your first schedule to automatically deliver Night Audit or POS Check
            Detail PDFs to hotel owners via Telegram or your domain SMTP email.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {schedules.map((s) => {
            const prop = properties.find((p) => p.id === s.propertyId);
            const tpl = templates.find((t) => t.id === s.templateId);
            const isTesting = testingId === s.id;
            return (
              <article
                key={s.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold truncate">{s.name}</h2>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        <strong>{prop?.name || s.propertyId}</strong> ·{" "}
                        {tpl?.name || s.templateId}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold shrink-0 ${
                        s.enabled
                          ? "bg-emerald-500/10 text-[var(--success)]"
                          : "bg-slate-500/10 text-[var(--text-muted)]"
                      }`}
                    >
                      {s.enabled ? "Active" : "Paused"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-md bg-[var(--accent-soft)] text-[var(--accent)] px-2 py-0.5 font-medium">
                      {formatScheduleTiming(s)}
                    </span>
                    <span className="rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] px-2 py-0.5 font-medium">
                      Range: {s.dateRangeMode.replace(/_/g, " ")}
                    </span>
                    <span className="rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] px-2 py-0.5 font-medium uppercase">
                      {s.channel === "both" ? "Telegram + Email" : s.channel}
                    </span>
                  </div>

                  <div className="text-[11px] text-[var(--text-secondary)] space-y-0.5">
                    {(s.channel === "telegram" || s.channel === "both") && (
                      <div className="truncate">
                        Telegram: <code>{s.telegramChatIds.join(", ")}</code>
                      </div>
                    )}
                    {(s.channel === "email" || s.channel === "both") && (
                      <div className="truncate">
                        Email: <code>{s.emailRecipients.join(", ")}</code>
                      </div>
                    )}
                  </div>

                  {s.lastSentAt && (
                    <div
                      className={`text-[11px] flex items-center gap-1.5 ${
                        s.lastStatus === "success"
                          ? "text-[var(--success)]"
                          : s.lastStatus === "partial"
                            ? "text-[var(--warning)]"
                            : "text-[var(--danger)]"
                      }`}
                    >
                      {s.lastStatus === "success" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        Last: {s.lastStatus} ·{" "}
                        {new Date(s.lastSentAt).toLocaleString()}
                        {s.lastError ? ` (${s.lastError})` : ""}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)] text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSendTest(s)}
                      disabled={isTesting}
                      className="h-7 px-2.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      {isTesting ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Send className="h-3 w-3" />
                      )}
                      <span>{isTesting ? "Sending..." : "Send Test Now"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleEnabled(s)}
                      className="h-7 px-2 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {s.enabled ? (
                        <>
                          <Pause className="h-3 w-3" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3" /> Resume
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="h-7 px-2 rounded-md border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      aria-label={`Delete ${s.name}`}
                      className="h-7 px-2 rounded-md border border-[var(--border-subtle)] text-[var(--danger)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Schedule Modal */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90dvh] flex flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
              <h2 className="text-sm font-semibold">
                {editingId ? "Edit Auto-Send Schedule" : "New Auto-Send Schedule"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setOpen(false)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">
                  Schedule Name
                </span>
                <input
                  required
                  placeholder="e.g. RVT Daily Night Audit (Morning)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Hotel / Property
                  </span>
                  <select
                    required
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                  >
                    {properties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Report Template
                  </span>
                  <select
                    required
                    value={templateId}
                    onChange={(e) => setTemplateId(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Frequency
                  </span>
                  <select
                    value={frequency}
                    onChange={(e) => {
                      const f = e.target.value as ScheduleFrequency;
                      setFrequency(f);
                      if (f === "monthly") setDateRangeMode("last_month");
                      else if (f === "weekly") setDateRangeMode("last_7_days");
                      else setDateRangeMode("yesterday");
                    }}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Time (24h)
                  </span>
                  <input
                    type="time"
                    required
                    value={timeOfDay}
                    onChange={(e) => setTimeOfDay(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                  />
                </label>

                {frequency === "weekly" ? (
                  <label className="block space-y-1 col-span-2 sm:col-span-1">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Day of Week
                    </span>
                    <select
                      value={dayOfWeek}
                      onChange={(e) => setDayOfWeek(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                    >
                      {WEEKDAY_LABELS.map((lbl, idx) => (
                        <option key={lbl} value={idx}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : frequency === "monthly" ? (
                  <label className="block space-y-1 col-span-2 sm:col-span-1">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Day of Month
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      value={dayOfMonth}
                      onChange={(e) => setDayOfMonth(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                    />
                  </label>
                ) : (
                  <label className="block space-y-1 col-span-2 sm:col-span-1">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Timezone
                    </span>
                    <input
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5 font-mono"
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Report Data Period
                  </span>
                  <select
                    value={dateRangeMode}
                    onChange={(e) =>
                      setDateRangeMode(e.target.value as ScheduleDateMode)
                    }
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                  >
                    <option value="yesterday">Yesterday</option>
                    <option value="today">Today (Live)</option>
                    <option value="last_7_days">Last 7 Days</option>
                    <option value="last_month">Last Month (Full)</option>
                    <option value="this_month">Month to Date</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Delivery Channel
                  </span>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as ScheduleChannel)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2.5"
                  >
                    <option value="both">Both (Telegram + Email)</option>
                    <option value="telegram">Telegram Only</option>
                    <option value="email">Email Only (SMTP)</option>
                  </select>
                </label>
              </div>

              {(channel === "telegram" || channel === "both") && (
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      Telegram Chat IDs (comma-separated)
                    </span>
                    <button
                      type="button"
                      onClick={handleFindChats}
                      disabled={findingChats}
                      className="text-[11px] font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      {findingChats ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Search className="h-3 w-3" />
                      )}
                      <span>Find Telegram Chats</span>
                    </button>
                  </div>
                  <input
                    placeholder="e.g. -1001234567890, 987654321"
                    value={telegramInput}
                    onChange={(e) => setTelegramInput(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono"
                  />
                  {looksLikeBotToken && (
                    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-300 space-y-1">
                      <div className="font-semibold">
                        That looks like your Bot Token, not a Chat ID!
                      </div>
                      <p>
                        Bot Token goes in <strong>Configure &rarr; Telegram Bot Token</strong>{" "}
                        (encrypted in Firestore). This box is for the recipient{" "}
                        <strong>Chat ID</strong> (e.g. <code>987654321</code> or group{" "}
                        <code>-100...</code>) found by clicking{" "}
                        <strong>Find Telegram Chats</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setBotTokenDraft(telegramInput.trim());
                          setTelegramInput("");
                          setOpen(false);
                          setSettingsOpen(true);
                        }}
                        className="underline font-semibold cursor-pointer"
                      >
                        Move this token to Bot Settings &rarr;
                      </button>
                    </div>
                  )}
                  {chatErr && (
                    <p className="text-[11px] text-[var(--warning)]">{chatErr}</p>
                  )}
                  {foundChats.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {foundChats.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => addChatId(c.id)}
                          className="rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] px-2.5 py-0.5 text-[11px] font-medium cursor-pointer"
                        >
                          + {c.title} ({c.id})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(channel === "email" || channel === "both") && (
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">
                    Email Recipients (comma-separated)
                  </span>
                  <input
                    placeholder="e.g. owner@hotel.com, gm@hotel.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePdf}
                    onChange={(e) => setIncludePdf(e.target.checked)}
                  />
                  <span>Attach PDF Report</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeLink}
                    onChange={(e) => setIncludeLink(e.target.checked)}
                  />
                  <span>Include Private Portal Link</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-[var(--border-strong)] text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{editingId ? "Save Changes" : "Create Schedule"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
