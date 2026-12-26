/**
 * Local in-process scheduler runner for development / self-hosted Node.js.
 * Skipped automatically on Vercel serverless (where /api/cron/send-reports is
 * invoked by cron-job.org or GitHub Actions).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.VERCEL) return;

  const g = globalThis as unknown as {
    __pmsScheduleTickerStarted?: boolean;
    __pmsScheduleTickRunning?: boolean;
  };
  if (g.__pmsScheduleTickerStarted) return;
  g.__pmsScheduleTickerStarted = true;

  const tick = async () => {
    if (g.__pmsScheduleTickRunning) return;
    g.__pmsScheduleTickRunning = true;
    try {
      const [{ readStore }, { executeScheduleDelivery, isScheduleDueNow }] =
        await Promise.all([
          import("@/lib/storage"),
          import("@/lib/report-delivery"),
        ]);
      const { store } = await readStore();
      const schedules = store.schedules ?? [];
      const now = new Date();
      for (const sched of schedules) {
        if (isScheduleDueNow(sched, now)) {
          console.log(`[auto-scheduler] Triggering due schedule: "${sched.name}" (${sched.timeOfDay} ${sched.timezone})`);
          const result = await executeScheduleDelivery(sched, {
            baseUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
            persistStatus: true,
            isTestRun: false,
          });
          console.log(`[auto-scheduler] Result for "${sched.name}":`, result.ok ? "SENT" : result.errors.join(" | "));
        }
      }
    } catch (err) {
      console.error("[auto-scheduler] Tick error:", err instanceof Error ? err.message : err);
    } finally {
      g.__pmsScheduleTickRunning = false;
    }
  };

  setTimeout(() => void tick(), 5000);
  setInterval(() => void tick(), 30000);
}
