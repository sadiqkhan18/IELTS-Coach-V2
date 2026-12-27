import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { MLPredictionPanel } from '../components/MLPredictionPanel'
import { EmptyState, Field, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, StatusMessage } from '../components/PagePrimitives'
import { createPracticeSession, getAdaptivePlan, getDashboardSummary, getPracticeSessions, updateProfile } from '../services/api'
import type { AdaptivePlan, DashboardSummary, PracticeSession, SkillName } from '../types/api'

const skillMeta: Record<SkillName, { label: string; route: string; tone: string; valueTone: string; barTone: string }> = {
  speaking: { label: 'Speaking', route: '/speaking', tone: 'border-teal-200 bg-teal-50', valueTone: 'text-teal-700', barTone: 'bg-teal-700' },
  writing: { label: 'Writing', route: '/writing', tone: 'border-amber-200 bg-amber-50', valueTone: 'text-amber-800', barTone: 'bg-amber-800' },
  reading: { label: 'Reading', route: '/reading', tone: 'border-sky-200 bg-sky-50', valueTone: 'text-sky-700', barTone: 'bg-sky-700' },
  listening: { label: 'Listening', route: '/listening', tone: 'border-indigo-200 bg-indigo-50', valueTone: 'text-indigo-700', barTone: 'bg-indigo-700' },
}

const skillOrder: SkillName[] = ['speaking', 'writing', 'reading', 'listening']

function firstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || 'there'
}

function minutesFromSeconds(seconds: number) {
  return Math.round(seconds / 60)
}

function formatSessionDate(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function DashboardRedesignPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [plan, setPlan] = useState<AdaptivePlan | null>(null)
  const [error, setError] = useState('')
  const [planError, setPlanError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isRefreshingPlan, setIsRefreshingPlan] = useState(false)
  const [targetBand, setTargetBand] = useState('6.5')
  const [examDate, setExamDate] = useState('')
  const [dailyMinutes, setDailyMinutes] = useState(30)
  const [sessionForm, setSessionForm] = useState({ skill: 'speaking' as SkillName, score: '', duration: '20' })

  async function loadDashboard() {
    setIsLoading(true)
    try {
      const [nextSummary, nextSessions] = await Promise.all([getDashboardSummary(), getPracticeSessions()])
      setSummary(nextSummary)
      setTargetBand(String(nextSummary.target_band))
      setSessions(nextSessions)
      setError('')
      try {
        const nextPlan = await getAdaptivePlan({ examDate: examDate || undefined, dailyMinutes, includeAi: false })
        setPlan(nextPlan)
        setPlanError('')
      } catch (planLoadError) {
        setPlan(null)
        setPlanError(planLoadError instanceof Error ? planLoadError.message : 'Your adaptive plan is unavailable right now')
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your dashboard')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
  }, [])

  async function saveTarget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextTargetBand = Number(targetBand)
    if (!Number.isFinite(nextTargetBand) || nextTargetBand < 0 || nextTargetBand > 9) {
      setError('Enter a target band between 0 and 9.')
      return
    }
    setIsSaving(true)
    try {
      await updateProfile({ target_band: nextTargetBand })
      await loadDashboard()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save your target')
    } finally {
      setIsSaving(false)
    }
  }

  async function refreshPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsRefreshingPlan(true)
    try {
      const nextPlan = await getAdaptivePlan({ examDate: examDate || undefined, dailyMinutes, includeAi: false })
      setPlan(nextPlan)
      setPlanError('')
    } catch (planLoadError) {
      setPlanError(planLoadError instanceof Error ? planLoadError.message : 'Unable to refresh your adaptive plan')
    } finally {
      setIsRefreshingPlan(false)
    }
  }

  async function logSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    try {
      await createPracticeSession({
        skill: sessionForm.skill,
        score: sessionForm.score ? Number(sessionForm.score) : null,
        duration_seconds: Math.max(0, Number(sessionForm.duration) || 0) * 60,
      })
      setSessionForm((current) => ({ ...current, score: '' }))
      await loadDashboard()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to log your session')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <PageFrame>
      {isLoading && <LoadingState label="Loading your real learning evidence..." />}

      {!isLoading && summary && (
        <>
          <PageHeader
            eyebrow="Student dashboard"
            title={`Good to see you, ${firstName(summary.user_name)}.`}
            description="See your current evidence, choose the next useful activity, and keep your study plan grounded in completed work."
            actions={
              <form onSubmit={saveTarget} className="flex items-end gap-3 rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-3">
                <Field label="Target band" htmlFor="dashboard-target-band">
                  <input id="dashboard-target-band" className="w-24 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-2 text-sm font-bold text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" type="number" min="0" max="9" step="0.5" value={targetBand} onChange={(event) => setTargetBand(event.target.value)} />
                </Field>
                <PrimaryButton type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save target'}</PrimaryButton>
              </form>
            }
          />

          {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}

          <section className="mt-8 grid gap-4 sm:grid-cols-3" aria-label="Learning activity metrics">
            <Panel className="p-5"><p className="text-sm font-semibold text-[var(--shell-muted)]">Focused time</p><p className="mt-3 text-3xl font-extrabold text-[var(--shell-ink)]">{minutesFromSeconds(summary.active_time_seconds)} min</p><p className="mt-1 text-sm text-[var(--shell-muted)]">Recorded active practice</p></Panel>
            <Panel className="p-5"><p className="text-sm font-semibold text-[var(--shell-muted)]">Active this week</p><p className="mt-3 text-3xl font-extrabold text-[var(--shell-ink)]">{summary.active_days_last_7} days</p><p className="mt-1 text-sm text-[var(--shell-muted)]">Last seven calendar days</p></Panel>
            <Panel className="p-5"><p className="text-sm font-semibold text-[var(--shell-muted)]">Current streak</p><p className="mt-3 text-3xl font-extrabold text-[var(--shell-ink)]">{summary.current_streak_days} days</p><p className="mt-1 text-sm text-[var(--shell-muted)]">Based on recorded activity</p></Panel>
          </section>

          <section className="mt-8 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
            <Panel className="p-6 sm:p-7">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div><p className="text-sm font-semibold text-[var(--shell-action)]">Four-skill view</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Your current evidence</h2></div>
                <p className="text-sm text-[var(--shell-muted)]">Target {summary.target_band.toFixed(1)}</p>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {skillOrder.map((skill) => {
                  const item = summary.skill_progress.find((entry) => entry.skill === skill)
                  const meta = skillMeta[skill]
                  const score = item?.average_score ?? null
                  const progress = score === null ? 0 : Math.min(100, Math.round((score / Math.max(summary.target_band, 0.5)) * 100))
                  return (
                    <Link key={skill} to={meta.route} className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 hover:shadow-sm ${meta.tone}`}>
                      <div className="flex items-center justify-between gap-3"><p className="font-bold text-[var(--shell-ink)]">{meta.label}</p><span className="text-right text-xs font-semibold text-[var(--shell-muted)]">{item?.sessions ?? 0} session{item?.sessions === 1 ? '' : 's'}<br />{item?.activity_events ?? 0} activity event{item?.activity_events === 1 ? '' : 's'}</span></div>
                      <p className={`mt-5 text-3xl font-extrabold ${meta.valueTone}`}>{score === null ? '—' : score.toFixed(1)}</p>
                      <p className="mt-1 text-sm text-[var(--shell-muted)]">{score === null ? 'No scored evidence yet' : `Average band against ${summary.target_band.toFixed(1)} target`}</p>
                      {score !== null && <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/70" aria-label={`${meta.label} progress ${progress}%`}><div className={`h-full rounded-full ${meta.barTone}`} style={{ width: `${progress}%` }} /></div>}
                    </Link>
                  )
                })}
              </div>
            </Panel>

            <Panel className="bg-[var(--shell-ink)] p-6 text-white sm:p-7">
              <p className="text-sm font-semibold text-teal-300">Next best practice</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em]">Keep the next step clear.</h2>
              {plan?.recommendations[0] ? <div className="mt-6 rounded-2xl bg-white/10 p-5"><p className="text-lg font-bold">{plan.recommendations[0].title}</p><p className="mt-2 text-sm leading-6 text-slate-300">{plan.recommendations[0].reason}</p><Link to={plan.recommendations[0].route} className="mt-5 inline-flex min-h-11 items-center rounded-lg bg-teal-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-300">Start {plan.recommendations[0].duration_minutes}-minute practice</Link></div> : <p className="mt-6 text-sm leading-6 text-slate-300">Complete a practice session so the adaptive planner can recommend a grounded next activity.</p>}
              <Link to="/learning-plan" className="mt-6 inline-flex text-sm font-bold text-teal-300 hover:text-teal-200">Open full study plan</Link>
            </Panel>
          </section>

          <section className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_.9fr]">
            <Panel className="p-6 sm:p-7">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Persisted history</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Recent practice</h2></div><p className="text-sm text-[var(--shell-muted)]">{summary.total_sessions} total session{summary.total_sessions === 1 ? '' : 's'}</p></div>
              {sessions.length === 0 ? <div className="mt-6"><EmptyState title="No practice sessions yet" description="Start with one of the four skill workspaces. Completed sessions will appear here." /></div> : <div className="mt-5 divide-y divide-[var(--shell-line)]">{sessions.slice(0, 5).map((session) => <div key={session.id} className="flex items-center justify-between gap-4 py-4"><div><p className="font-bold text-[var(--shell-ink)]">{skillMeta[session.skill].label} practice</p><p className="mt-1 text-sm text-[var(--shell-muted)]">{formatSessionDate(session.completed_at)} · {minutesFromSeconds(session.duration_seconds)} min</p></div><span className="rounded-full bg-[var(--shell-control)] px-3 py-1 text-sm font-bold text-[var(--shell-ink)]">{session.score === null ? 'Unscored' : session.score.toFixed(1)}</span></div>)}</div>}
            </Panel>

            <Panel className="p-6 sm:p-7">
              <p className="text-sm font-semibold text-[var(--shell-action)]">Manual record</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Log completed work</h2><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">Use this only for a completed session that was not recorded by a module.</p>
              <form className="mt-6 space-y-4" onSubmit={logSession}>
                <Field label="Skill" htmlFor="dashboard-session-skill"><select id="dashboard-session-skill" className="w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm font-semibold text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" value={sessionForm.skill} onChange={(event) => setSessionForm((current) => ({ ...current, skill: event.target.value as SkillName }))}>{skillOrder.map((skill) => <option key={skill} value={skill}>{skillMeta[skill].label}</option>)}</select></Field>
                <div className="grid gap-4 sm:grid-cols-2"><Field label="Score (optional)" htmlFor="dashboard-session-score"><input id="dashboard-session-score" className="w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" type="number" min="0" max="9" step="0.5" placeholder="e.g. 6.5" value={sessionForm.score} onChange={(event) => setSessionForm((current) => ({ ...current, score: event.target.value }))} /></Field><Field label="Minutes" htmlFor="dashboard-session-duration"><input id="dashboard-session-duration" className="w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" type="number" min="1" placeholder="20" value={sessionForm.duration} onChange={(event) => setSessionForm((current) => ({ ...current, duration: event.target.value }))} required /></Field></div>
                <PrimaryButton type="submit" className="w-full" disabled={isSaving}>{isSaving ? 'Saving...' : 'Log completed session'}</PrimaryButton>
              </form>
            </Panel>
          </section>

          <Panel className="mt-8 p-6 sm:p-7">
            <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Adaptive planning</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Shape this week around your goal</h2></div>{plan && <p className="text-sm font-semibold text-[var(--shell-muted)]">{plan.daily_goal_minutes} min/day · {plan.weekly_goal_minutes} min/week</p>}</div>
            <form className="mt-6 flex flex-wrap items-end gap-4" onSubmit={refreshPlan}><Field label="Exam date (optional)" htmlFor="dashboard-exam-date"><input id="dashboard-exam-date" className="rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} /></Field><Field label="Daily minutes" htmlFor="dashboard-daily-minutes"><input id="dashboard-daily-minutes" className="w-28 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)]" type="number" min="15" max="240" value={dailyMinutes} onChange={(event) => setDailyMinutes(Number(event.target.value))} /></Field><PrimaryButton type="submit" disabled={isRefreshingPlan}>{isRefreshingPlan ? 'Updating...' : 'Update plan'}</PrimaryButton></form>
            {planError && <div className="mt-5"><StatusMessage tone="info">{planError}</StatusMessage></div>}
            {plan && <div className="mt-6 grid gap-4 sm:grid-cols-3"><div className="rounded-xl bg-[var(--shell-control)] p-4"><p className="text-sm font-semibold text-[var(--shell-muted)]">Weakest skills</p><p className="mt-2 font-bold capitalize text-[var(--shell-ink)]">{plan.weakest_skills.join(', ') || 'Balanced baseline'}</p></div><div className="rounded-xl bg-[var(--shell-control)] p-4"><p className="text-sm font-semibold text-[var(--shell-muted)]">Planning horizon</p><p className="mt-2 font-bold text-[var(--shell-ink)]">{plan.days_until_exam === null ? 'No exam date set' : `${plan.days_until_exam} days until exam`}</p></div><div className="rounded-xl bg-[var(--shell-control)] p-4"><p className="text-sm font-semibold text-[var(--shell-muted)]">Guidance source</p><p className="mt-2 font-bold text-[var(--shell-ink)]">{plan.ai_feedback_source === 'qwen3' ? 'Qwen3' : 'Rule-based'}</p></div></div>}
          </Panel>

          <MLPredictionPanel />
        </>
      )}

      {!isLoading && !summary && <StatusMessage tone="error">{error || 'Your dashboard could not be loaded.'}</StatusMessage>}
    </PageFrame>
  )
}
