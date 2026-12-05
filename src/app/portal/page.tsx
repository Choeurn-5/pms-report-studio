import { Suspense } from "react";
import { ReportWorkspace } from "@/components/ReportWorkspace";

async function PortalEntry({
  searchParams,
}: {
  searchParams: Promise<{
    property?: string;
    report?: string;
    p?: string;
    r?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <ReportWorkspace
      mode="portal"
      initialPropertyId={params.property}
      initialTemplateId={params.report}
      initialPropertyToken={params.p}
      initialEncodedReport={params.r}
    />
  );
}

export default function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{
    property?: string;
    report?: string;
    p?: string;
    r?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-[var(--text-muted)]">
          Loading Client Report Portal...
        </div>
      }
    >
      <PortalEntry searchParams={searchParams} />
    </Suspense>
  );
}
