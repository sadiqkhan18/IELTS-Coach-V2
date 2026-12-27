import { useEffect, useState, type FormEvent } from 'react'

import { DashboardActivityMetrics } from '../components/DashboardActivityMetrics'
import { MLPredictionCard } from '../components/MLPredictionCard'
import { AdaptivePlanSummary } from '../components/AdaptivePlanSummary'
import { createPracticeSession, getDashboardSummary, getPracticeSessions, updateProfile } from '../services/api'
import type { DashboardSummary, PracticeSession, SkillName } from '../types/api'

const skillLabels: Record<SkillName, string> = {
  speaking: 'Speaking',
  writing: 'Writing',
  reading: 'Reading',
  listening: 'Listening',
}

const skillColors: Record<SkillName, string> = {
  speaking: 'bg-teal-500',
  writing: 'bg-violet-500',
  reading: 'bg-amber-400',
  listening: 'bg-sky-500',
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [targetBand, setTargetBand] = useState('6.5')
  const [sessionForm, setSessionForm] = useState({ skill: 'speaking' as SkillName, score: '', duration: '20' })

  async function loadDashboard() {
    try {
      const [nextSummary, nextSessions] = await Promise.all([getDashboardSummary(), getPracticeSessions()])
      setSummary(nextSummary)
      setTargetBand(String(nextSummary.target_band))
      setSessions(nextSessions)
      setError('')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load your dashboard')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { void loadDashboard() }, [])

  async function saveTarget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    try {
      await updateProfile({ target_band: Number(targetBand) })
      await loadDashboard()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save your target')
    } finally {
      setIsSaving(false)
    }
  }

  async function logSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSaving(true)
    try {
      await createPracticeSession({
        skill: sessionForm.skill,
        score: sessionForm.score ? Number(sessionForm.score) : null,
        duration_seconds: Number(sessionForm.duration) || 0,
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
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <main className="mx-auto max-w-7xl px-5 py-9 sm:px-8 lg:px-12">
        {isLoading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading your progress…</div> : <>
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Student dashboard</p><h1 className="mt-2 text-3xl font-extrabold tracking-[-0.05em] text-slate-950 sm:text-4xl">Good to see you, {summary?.user_name.split(' ')[0]}.</h1><p className="mt-2 text-sm text-slate-500">Build a little momentum today.</p></div><form onSubmit={saveTarget} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><label className="text-xs font-bold uppercase tracking-wide text-slate-400">Target band<input className="mt-1 block w-24 rounded-lg border border-slate-200 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-teal-500" type="number" min="0" max="9" step="0.5" value={targetBand} onChange={(event) => setTargetBand(event.target.value)} /></label><button disabled={isSaving} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Save</button></form></div>
          {error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
          <DashboardActivityMetrics summary={summary} />
          <MLPredictionCard />
          <AdaptivePlanSummary />
          <div className="mt-9 grid gap-4 sm:grid-cols-3"><div className="rounded-2xl bg-slate-950 p-5 text-white"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Target band</p><p className="mt-3 text-4xl font-bold">{summary?.target_band.toFixed(1)}</p><p className="mt-1 text-sm text-slate-400">Your next milestone</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Practice sessions</p><p className="mt-3 text-4xl font-bold text-slate-950">{summary?.total_sessions ?? 0}</p><p className="mt-1 text-sm text-slate-500">Completed so far</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Average score</p><p className="mt-3 text-4xl font-bold text-slate-950">{summary?.average_score?.toFixed(1) ?? '—'}</p><p className="mt-1 text-sm text-slate-500">Across scored sessions</p></div></div>
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.15fr_.85fr]"><section className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex items-center justify-between"><div><h2 className="text-lg font-bold text-slate-950">Skill progress</h2><p className="mt-1 text-sm text-slate-500">Your practice balance across the four skills.</p></div><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">Phase 3</span></div><div className="mt-7 space-y-5">{summary?.skill_progress.map((skill) => <div key={skill.skill}><div className="mb-2 flex justify-between text-sm"><span className="font-semibold text-slate-700">{skillLabels[skill.skill]}</span><span className="text-slate-400">{skill.sessions} session{skill.sessions === 1 ? '' : 's'} · {skill.average_score?.toFixed(1) ?? 'No score'}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${skillColors[skill.skill]}`} style={{ width: `${Math.min(100, skill.sessions * 18 + (skill.average_score ?? 0) * 5)}%` }} /></div></div>)}</div></section><section className="rounded-2xl bg-teal-600 p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-100">Log a session</p><h2 className="mt-3 text-xl font-bold">Keep your progress visible.</h2><p className="mt-2 text-sm leading-6 text-teal-100">Add a practice session to update your dashboard history.</p><form className="mt-6 space-y-3" onSubmit={logSession}><select className="w-full rounded-xl border-0 bg-white/15 px-3 py-3 text-sm font-semibold text-white outline-none" value={sessionForm.skill} onChange={(event) => setSessionForm((current) => ({ ...current, skill: event.target.value as SkillName }))}><option className="text-slate-900" value="speaking">Speaking</option><option className="text-slate-900" value="writing">Writing</option><option className="text-slate-900" value="reading">Reading</option><option className="text-slate-900" value="listening">Listening</option></select><div className="grid grid-cols-2 gap-3"><input className="w-full rounded-xl border-0 bg-white/15 px-3 py-3 text-sm text-white outline-none placeholder:text-teal-100" type="number" min="0" max="9" step="0.5" placeholder="Score" value={sessionForm.score} onChange={(event) => setSessionForm((current) => ({ ...current, score: event.target.value }))} /><input className="w-full rounded-xl border-0 bg-white/15 px-3 py-3 text-sm text-white outline-none placeholder:text-teal-100" type="number" min="0" placeholder="Minutes" value={sessionForm.duration} onChange={(event) => setSessionForm((current) => ({ ...current, duration: event.target.value }))} /></div><button disabled={isSaving} className="w-full rounded-xl bg-white px-4 py-3 text-sm font-bold text-teal-700 transition hover:bg-teal-50 disabled:opacity-60">{isSaving ? 'Saving…' : 'Log practice'}</button></form></section></div>
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-bold text-slate-950">Recent activity</h2><div className="mt-4 divide-y divide-slate-100">{sessions.length === 0 ? <p className="py-5 text-sm text-slate-500">Your completed practice sessions will appear here.</p> : sessions.map((session) => <div key={session.id} className="flex items-center justify-between gap-4 py-4"><div><p className="text-sm font-bold text-slate-800">{skillLabels[session.skill]} practice</p><p className="mt-1 text-xs text-slate-400">{new Date(session.completed_at).toLocaleDateString()} · {Math.round(session.duration_seconds / 60)} min</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-bold text-slate-700">{session.score?.toFixed(1) ?? 'Unscored'}</span></div>)}</div></section>
        </>}
      </main>
    </div>
  )
}
