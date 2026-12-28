import { Suspense } from "react";
import Link from "next/link";
import { ReportWorkspace } from "@/components/ReportWorkspace";
import {
  createClientPortalToken,
  getEffectivePortalSlug,
} from "@/lib/client-access";
import { readStore } from "@/lib/storage";

async function ShortPortalEntry({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ report?: string; r?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const cleanSlug = decodeURIComponent(slug || "")
    .trim()
    .toLowerCase();

  const { store } = await readStore();
  const matched = store.properties.find(
    (p) => p.enabled && getEffectivePortalSlug(p).toLowerCase() === cleanSlug
  );

  if (!matched) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] px-4">
        <div className="max-w-md w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center space-y-3 shadow-lg">
          <h1 className="text-base font-semibold text-[var(--text-primary)]">
            Client Portal Link Unavailable
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            This short portal link is invalid, disabled, or has been rotated by
            the administrator. Please ask your hotel admin for a fresh link.
          </p>
          <div className="pt-1">
            <Link
              href="/login"
              className="inline-flex h-8 px-3.5 items-center rounded-lg border border-[var(--border-strong)] text-xs font-medium hover:bg-[var(--bg-elevated)]"
            >
              Admin Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const token = createClientPortalToken(matched.id);

  return (
    <ReportWorkspace
      mode="portal"
      initialClientToken={token}
      initialTemplateId={query.report}
      initialEncodedReport={query.r}
    />
  );
}

export default function ShortPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ report?: string; r?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-[var(--text-muted)]">
          Loading Client Report Portal...
        </div>
      }
    >
      <ShortPortalEntry params={params} searchParams={searchParams} />
    </Suspense>
  );
}
