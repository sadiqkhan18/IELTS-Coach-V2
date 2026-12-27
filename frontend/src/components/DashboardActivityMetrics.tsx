import type { DashboardSummary } from '../types/api'

interface DashboardActivityMetricsProps {
  summary: DashboardSummary | null
}

export function DashboardActivityMetrics({ summary }: DashboardActivityMetricsProps) {
  if (!summary) return null

  const activeMinutes = Math.round(summary.active_time_seconds / 60)

  return (
    <section className="mt-6 grid gap-4 sm:grid-cols-3" aria-label="Learning activity metrics">
      <div className="rounded-2xl border border-teal-100 bg-teal-50 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">Focused time</p>
        <p className="mt-3 text-3xl font-bold text-slate-950">{activeMinutes} min</p>
        <p className="mt-1 text-sm text-slate-500">Recorded active practice</p>
      </div>
      <div className="rounded-2xl border border-sky-100 bg-sky-50 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">Active this week</p>
        <p className="mt-3 text-3xl font-bold text-slate-950">{summary.active_days_last_7} days</p>
        <p className="mt-1 text-sm text-slate-500">Last seven calendar days</p>
      </div>
      <div className="rounded-2xl border border-violet-100 bg-violet-50 p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-700">Current streak</p>
        <p className="mt-3 text-3xl font-bold text-slate-950">{summary.current_streak_days} days</p>
        <p className="mt-1 text-sm text-slate-500">Keep the learning habit going</p>
      </div>
    </section>
  )
}
