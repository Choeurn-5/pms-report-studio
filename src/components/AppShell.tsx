"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Building2, LogOut, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { href: "/", label: "Report Studio", shortLabel: "Studio", icon: BarChart3 },
  { href: "/admin", label: "Admin Panel", shortLabel: "Admin", icon: ShieldCheck },
];

export function AppShell({
  children,
  rightSlot,
  hideNav = false,
  brandTitle,
  brandSubtitle,
}: {
  children: React.ReactNode;
  rightSlot?: React.ReactNode;
  hideNav?: boolean;
  brandTitle?: string;
  brandSubtitle?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  const brandContent = (
    <div className="flex items-center gap-2 shrink-0 min-w-0">
      <div className="h-8 w-8 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] flex items-center justify-center shadow-xs shrink-0">
        <Building2 className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="leading-tight min-w-0">
        <span className="font-semibold text-sm tracking-tight block truncate">
          {brandTitle || "Report Studio"}
        </span>
        <span className="text-[11px] text-[var(--text-muted)] hidden sm:block truncate">
          {brandSubtitle || "InnGenius PMS Analytics"}
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1600px] px-3 sm:px-6 min-h-14 py-1.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-4 lg:gap-5 min-w-0">
            {hideNav ? (
              brandContent
            ) : (
              <Link href="/" className="min-w-0 shrink-0">
                {brandContent}
              </Link>
            )}

            {/* Single semantic nav: bottom thumb bar on phones (< md), inline bar on desktop (md+) */}
            {!hideNav && (
              <nav
                aria-label="Primary navigation"
                className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-2 gap-1 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:static md:inset-auto md:z-auto md:border-0 md:bg-transparent md:backdrop-blur-none md:shadow-none md:p-0 md:flex md:items-center md:gap-1"
              >
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 rounded-lg px-2 py-1.5 md:px-3 md:py-1.5 min-h-[44px] md:min-h-0 text-[11px] md:text-sm font-medium transition-colors ${
                        active
                          ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="md:hidden absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-full bg-[var(--accent)]"
                        />
                      )}
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="md:hidden leading-tight">{item.shortLabel}</span>
                      <span className="hidden md:inline">{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {rightSlot && <div className="hidden md:flex items-center">{rightSlot}</div>}
            <ThemeToggle />
            {!hideNav && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                title="Sign out of Admin Studio"
                aria-label="Sign out"
                className="h-8 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] hover:border-[var(--danger)]/40 hover:text-[var(--danger)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}
          </div>
        </div>

        {/* Dedicated full-width property strip on mobile phones (< md) */}
        {rightSlot && (
          <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 px-3 py-1.5">
            {rightSlot}
          </div>
        )}
      </header>

      <main
        className={`flex-1 mx-auto w-full max-w-[1600px] px-3 sm:px-6 py-3.5 sm:py-5 ${
          hideNav ? "pb-8" : "pb-24 md:pb-6"
        }`}
      >
        {children}
      </main>
    </div>
  );
}
