import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminLoginScreen } from "@/components/AdminLoginScreen";
import { getServerAdminSession, sanitizeNextPath } from "@/lib/admin-auth";

async function LoginEntry({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);
  const session = await getServerAdminSession();
  if (session) {
    redirect(nextPath);
  }
  return <AdminLoginScreen nextPath={nextPath} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#040612] flex items-center justify-center text-xs text-slate-400">
          Loading Report Studio Login...
        </div>
      }
    >
      <LoginEntry searchParams={searchParams} />
    </Suspense>
  );
}
