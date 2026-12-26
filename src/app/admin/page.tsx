import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminConsole } from "@/components/AdminConsole";
import { getServerAdminSession } from "@/lib/admin-auth";

async function AdminEntry() {
  const session = await getServerAdminSession();
  if (!session) {
    redirect("/login?next=/admin");
  }
  return <AdminConsole />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-xs text-[var(--text-muted)]">
          Loading Admin Panel...
        </div>
      }
    >
      <AdminEntry />
    </Suspense>
  );
}
