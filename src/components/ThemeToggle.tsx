"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type ThemeChoice = "system" | "light" | "dark";

const THEME_CHANGE_EVENT = "report-studio-theme-change";

function subscribeTheme(onChange: () => void) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    mq.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

function getStoredChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem("color-scheme");
    if (stored === "system" || stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // ignore
  }
  return "light";
}

function getSystemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyScheme(choice: ThemeChoice) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", choice === "system" ? "light dark" : choice);
  }
  try {
    if (choice === "light") {
      localStorage.removeItem("color-scheme");
    } else {
      localStorage.setItem("color-scheme", choice);
    }
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function ThemeToggle() {
  const choice = useSyncExternalStore<ThemeChoice>(
    subscribeTheme,
    getStoredChoice,
    () => "light"
  );
  const systemDark = useSyncExternalStore<boolean>(
    subscribeTheme,
    getSystemDark,
    () => false
  );

  const options: { id: ThemeChoice; label: string; title: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", title: "Light mode (Default)", icon: Sun },
    { id: "dark", label: "Dark", title: "Dark mode", icon: Moon },
    {
      id: "system",
      label: "Auto",
      title: `System (${systemDark ? "Currently dark" : "Currently light"})`,
      icon: Monitor,
    },
  ];

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center rounded-lg p-0.5 border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = choice === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            title={opt.title}
            aria-label={opt.title}
            aria-pressed={active}
            onClick={() => applyScheme(opt.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs font-medium transition-colors cursor-pointer ${
              active
                ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
