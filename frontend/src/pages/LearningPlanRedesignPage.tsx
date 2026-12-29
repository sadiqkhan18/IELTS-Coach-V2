import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, PrimaryButton, StatusMessage } from '../components/PagePrimitives'
import { getAdaptivePlan, getLearningSupportReport, getPreferences, inferEarlyWarningResearch } from '../services/api'
import type { ActivitySupportReport, AdaptivePlan, ResearchInferenceResponse, SkillName } from '../types/api'

const skillStyles: Record<SkillName, { badge: string; value: string }> = {
  speaking: { badge: 'bg-teal-50 text-teal-700', value: 'text-teal-700' },
  writing: { badge: 'bg-indigo-50 text-indigo-700', value: 'text-indigo-700' },
  reading: { badge: 'bg-amber-50 text-amber-800', value: 'text-amber-800' },
  listening: { badge: 'bg-sky-50 text-sky-700', value: 'text-sky-700' },
}

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
const earlyWarningFeatureNames = ['total_clicks', 'active_days', 'unique_resources', 'interaction_count', 'first_active_day', 'max_daily_clicks', 'avg_clicks_per_active_day', 'week1_clicks', 'week2_clicks', 'week3_clicks', 'week4_clicks', 'active_weeks', 'days_since_last_activity']

function inputValueInTimeZone(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(value)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`
}

function formatInTimeZone(value: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function LearningPlanRedesignPage() {
  const [plan, setPlan] = useState<AdaptivePlan | null>(null)
  const [supportReport, setSupportReport] = useState<ActivitySupportReport | null>(null)
  const [supportCutoff, setSupportCutoff] = useState(() => {
    return inputValueInTimeZone(new Date(), browserTimeZone)
  })
  const [studentTimezone, setStudentTimezone] = useState(browserTimeZone)
  const [supportBusy, setSupportBusy] = useState(false)
  const [supportError, setSupportError] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [earlyFeatures, setEarlyFeatures] = useState<Record<string, string>>(() => Object.fromEntries(earlyWarningFeatureNames.map((name) => [name, ''])))
  const [earlyResult, setEarlyResult] = useState<ResearchInferenceResponse | null>(null)
  const [earlyBusy, setEarlyBusy] = useState(false)
  const [earlyError, setEarlyError] = useState('')

  useEffect(() => {
    getAdaptivePlan()
      .then(setPlan)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load your learning plan'))
      .finally(() => setIsLoading(false))
    getPreferences().then((preferences) => {
      const timeZone = preferences.timezone || browserTimeZone
      setStudentTimezone(timeZone)
      setSupportCutoff(inputValueInTimeZone(new Date(), timeZone))
    }).catch(() => undefined)
  }, [])

  async function buildSupportReport() {
    setSupportBusy(true)
    setSupportError('')
    try {
      const report = await getLearningSupportReport(supportCutoff)
      setSupportReport(report)
      setStudentTimezone(report.cutoff_timezone)
    } catch (cause) {
      setSupportError(cause instanceof Error ? cause.message : 'Unable to build the fixed-cutoff report')
    } finally {
      setSupportBusy(false)
    }
  }

  async function runEarlyWarningResearch() {
    const features = Object.fromEntries(earlyWarningFeatureNames.map((name) => [name, Number(earlyFeatures[name])]))
    if (earlyWarningFeatureNames.some((name) => !Number.isFinite(features[name]))) { setEarlyError('Enter all 13 numeric OULAD features. These values must come from a compatible research record, not IELTS activity counts.'); return }
    setEarlyBusy(true); setEarlyError(''); setEarlyResult(null)
    try { setEarlyResult(await inferEarlyWarningResearch(features)) } catch (cause) { setEarlyError(cause instanceof Error ? cause.message : 'Research inference was unavailable') } finally { setEarlyBusy(false) }
  }

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Adaptive learning"
        title="Study plan and early warning"
        description="A transparent plan built from your target band, available practice history, and recurring feedback patterns."
        actions={<Link to="/dashboard" className="inline-flex min-h-11 items-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50">Back to dashboard</Link>}
      />

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
      {isLoading && <div className="mt-8"><StatusMessage tone="info">Building your plan from your practice history…</StatusMessage></div>}
      {!isLoading && !error && !plan && <div className="mt-8"><EmptyState title="Your plan is not available yet" description="Complete a practice session or diagnostic so IELTS-Coach has real evidence to shape the next recommendation." /></div>}

      {plan && <>
        <section className="mt-8 rounded-2xl bg-[var(--shell-ink)] p-7 text-white sm:p-8"><div className="flex flex-wrap items-end justify-between gap-6"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Personalized plan</p><h2 className="mt-3 max-w-3xl text-2xl font-bold leading-tight">{plan.headline}</h2></div><div className="text-left sm:text-right"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">Target band</p><p className="mt-1 text-4xl font-extrabold text-teal-300">{plan.target_band.toFixed(1)}</p></div></div></section>
        <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Skill insights">{plan.skill_insights.map((insight) => <div key={insight.skill} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold capitalize text-slate-800">{insight.skill}</p><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${skillStyles[insight.skill].badge}`}>{insight.priority}</span></div><p className={`mt-4 text-3xl font-extrabold ${skillStyles[insight.skill].value}`}>{insight.average_score?.toFixed(1) ?? '—'}</p><p className="mt-1 text-xs text-slate-500">{insight.sessions} session{insight.sessions === 1 ? '' : 's'} · {insight.activity_events ?? 0} event{insight.activity_events === 1 ? '' : 's'} · gap {insight.gap_to_target?.toFixed(1) ?? '—'}</p><p className="mt-4 text-sm leading-6 text-slate-600">{insight.focus}</p></div>)}</section>
        <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_.85fr]"><section className="rounded-2xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--shell-action)]">This week</p><h2 className="mt-3 text-2xl font-bold text-slate-950">Recommended sessions</h2><div className="mt-5 space-y-3">{plan.recommendations.map((recommendation) => <Link key={recommendation.skill} to={recommendation.route} className="block rounded-xl border border-slate-200 bg-slate-50 p-5 transition hover:border-teal-200 hover:bg-teal-50"><div className="flex items-center justify-between gap-4"><p className="font-bold capitalize text-slate-900">{recommendation.title}</p><span className="text-xs font-bold text-slate-500">{recommendation.duration_minutes} min</span></div><p className="mt-2 text-sm leading-6 text-slate-600">{recommendation.reason}</p></Link>)}</div></section><section className="rounded-2xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Mistake bank</p><h2 className="mt-3 text-2xl font-bold text-slate-950">Patterns to revisit</h2>{plan.mistake_bank.length ? <ul className="mt-5 space-y-3">{plan.mistake_bank.map((mistake) => <li key={`${mistake.category}-${mistake.message}`} className="rounded-xl bg-indigo-50 p-4"><div className="flex justify-between gap-3 text-xs font-bold uppercase tracking-wide text-indigo-700"><span>{mistake.category}</span><span>{mistake.occurrences}×</span></div><p className="mt-2 text-sm leading-6 text-slate-700">{mistake.message}</p></li>)}</ul> : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">Complete an evaluated writing or speaking response to populate recurring grammar and vocabulary notes.</p>}</section></div>
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6" aria-labelledby="fixed-cutoff-heading">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--shell-action)]">Evidence-linked support</p><h2 id="fixed-cutoff-heading" className="mt-2 text-xl font-bold text-slate-950">Fixed-cutoff activity check</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">A transparent activity signal using only your owned records before the selected cutoff. It is not an IELTS score, demographic prediction, or future-outcome forecast.</p></div>
            <div className="flex flex-wrap items-end gap-2"><label className="text-xs font-bold text-slate-600">Cutoff in {studentTimezone}<input type="datetime-local" value={supportCutoff} onChange={(event) => { setSupportCutoff(event.target.value); setSupportReport(null) }} className="mt-1 min-h-10 rounded-lg border border-slate-200 px-3 text-sm text-slate-800" /></label><button type="button" onClick={() => void buildSupportReport()} disabled={supportBusy || !supportCutoff} className="min-h-10 rounded-lg bg-[var(--shell-action)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{supportBusy ? 'Checking…' : 'Generate report'}</button></div>
          </div>
          {supportError && <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800" role="alert">{supportError}</p>}
          {supportReport && <div className="mt-5 grid gap-4 lg:grid-cols-[.7fr_1.3fr]"><div className="rounded-xl bg-slate-950 p-5 text-white"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-300">{supportReport.status.replace(/_/g, ' ')}</p>{supportReport.activity_only && <span className="rounded-full bg-amber-300/20 px-2.5 py-1 text-[11px] font-bold text-amber-200">Activity only</span>}</div><p className="mt-3 text-sm leading-6 text-slate-300">{supportReport.explanation}</p><dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5"><div><dt className="text-slate-400">Events</dt><dd className="mt-1 text-lg font-bold">{supportReport.eligible_event_count}</dd></div><div><dt className="text-slate-400">Sessions</dt><dd className="mt-1 text-lg font-bold">{supportReport.eligible_session_count}</dd></div><div><dt className="text-slate-400">Eligible scores</dt><dd className="mt-1 text-lg font-bold">{supportReport.eligible_scores_count}</dd></div><div><dt className="text-slate-400">Missing time</dt><dd className="mt-1 text-lg font-bold">{supportReport.scores_missing_availability_count}</dd></div><div><dt className="text-slate-400">After cutoff</dt><dd className="mt-1 text-lg font-bold">{supportReport.scores_available_after_cutoff_count}</dd></div></dl></div><div className="rounded-xl bg-slate-50 p-5"><p className="text-sm font-bold text-slate-900">Recommended next steps</p><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">{supportReport.recommended_actions.map((action) => <li key={action}>→ {action}</li>)}</ul><p className="mt-4 text-sm leading-6 text-slate-700">{supportReport.score_availability_explanation}</p><p className="mt-4 text-xs leading-5 text-slate-500">Cutoff: {formatInTimeZone(supportReport.cutoff_at_utc, supportReport.cutoff_timezone)} ({supportReport.cutoff_timezone}) · UTC {formatInTimeZone(supportReport.cutoff_at_utc, 'UTC')} · report {supportReport.report_id}</p><details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer font-bold">Score policy</summary><p className="mt-2 leading-5">{supportReport.score_policy}</p></details></div></div>}
        </section>
        <details className="mt-6 rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-5" aria-label="ML Research Prediction">
          <summary className="cursor-pointer text-sm font-bold text-[var(--shell-ink)]">ML Research Prediction <span className="ml-2 text-xs font-semibold text-[var(--shell-muted)]">Research only · OULAD Random Forest</span></summary>
          <div className="mt-4 rounded-xl bg-[var(--shell-control)] p-4 text-sm leading-6 text-[var(--shell-muted)]">This executes the verified OULAD model with its exact 13-feature contract. It is not a prediction about the logged-in IELTS learner. No authorized OULAD row is bundled here, so enter a compatible research vector only; do not map IELTS activity counts into these fields.</div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{earlyWarningFeatureNames.map((name) => <label key={name} className="text-xs font-bold text-[var(--shell-muted)]">{name}<input type="number" step="any" value={earlyFeatures[name]} onChange={(event) => setEarlyFeatures((current) => ({ ...current, [name]: event.target.value }))} className="mt-1 min-h-9 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-2 py-1.5 text-sm text-[var(--shell-ink)]" /></label>)}</div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><PrimaryButton type="button" disabled={earlyBusy} onClick={() => void runEarlyWarningResearch()}>{earlyBusy ? 'Running model…' : 'Run prediction'}</PrimaryButton><span className="text-xs text-[var(--shell-muted)]">Fixed OULAD cutoff: day 30 · threshold 0.45</span></div>
          {earlyError && <p className="mt-3 text-sm text-rose-700" role="alert">{earlyError}</p>}
          {earlyResult && <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950"><p className="font-bold">Prediction: {earlyResult.prediction === 1 ? 'Fail/Withdrawn warning' : 'Pass/Distinction class'} · probability {earlyResult.probability?.toFixed(4)} · threshold {earlyResult.threshold}</p><p className="mt-2">{earlyResult.interpretation}</p><p className="mt-2 text-xs">{earlyResult.model_version} · {earlyResult.inference_latency_ms} ms · {earlyResult.limitations?.join(' ')}</p><p className="mt-2 font-mono text-[11px] text-teal-800">Execution {earlyResult.execution_id} · artifact {earlyResult.artifact_sha256?.slice(0, 12)}…</p></div>}
        </details>
      </>}
    </PageFrame>
  )
}
