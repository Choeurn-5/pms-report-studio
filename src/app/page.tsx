import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ReportWorkspace } from "@/components/ReportWorkspace";
import { getServerAdminSession } from "@/lib/admin-auth";

async function StudioEntry({
  searchParams,
}: {
  searchParams: Promise<{
    property?: string;
    report?: string;
    p?: string;
    r?: string;
  }>;
}) {
  const session = await getServerAdminSession();
  if (!session) {
    redirect("/login");
  }
  const params = await searchParams;
  return (
    <ReportWorkspace
      mode="studio"
      initialPropertyId={params.property}
      initialTemplateId={params.report}
      initialPropertyToken={params.p}
      initialEncodedReport={params.r}
    />
  );
}

export default function HomePage({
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
          Loading Report Studio...
        </div>
      }
    >
      <StudioEntry searchParams={searchParams} />
    </Suspense>
  );
}
