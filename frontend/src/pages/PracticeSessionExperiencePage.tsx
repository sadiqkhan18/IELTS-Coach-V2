import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'

import { createPracticeSession, getPracticeActivity } from '../services/api'
import type { PracticeActivity } from '../types/api'
import { getPracticeActivityRoute } from '../services/activityRoutes'

export function PracticeSessionExperiencePage() {
  const { activityId } = useParams()
  const navigate = useNavigate()
  const [activity, setActivity] = useState<PracticeActivity | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [responseText, setResponseText] = useState('')
  const [score, setScore] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!activityId) return
    getPracticeActivity(activityId)
      .then(setActivity)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load this activity'))
  }, [activityId])

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((current) => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function completeSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activity) return
    setError('')
    setIsSubmitting(true)
    try {
      const session = await createPracticeSession({
        skill: activity.skill,
        activity_id: activity.id,
        score: score ? Number(score) : null,
        duration_seconds: elapsed,
        response_text: responseText,
      })
      navigate(`/practice/results/${session.id}`, { replace: true })
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save this session')
    } finally {
      setIsSubmitting(false)
    }
  }

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')

  if (activity && activity.skill !== 'writing') {
    return <Navigate to={getPracticeActivityRoute(activity.skill, activity.id)} replace />
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/practice" className="text-sm font-bold text-slate-500 hover:text-slate-950">← All activities</Link><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">{minutes}:{seconds}</span></div></header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        {activity ? <>
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-teal-600"><span>{activity.type}</span><span className="text-slate-300">·</span><span>{activity.duration_minutes} min focus</span></div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">{activity.title}</h1>
          <div className="mt-8 rounded-3xl bg-slate-950 p-7 text-white sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Your prompt</p><p className="mt-5 text-xl font-semibold leading-9 text-slate-100">{activity.prompt}</p></div>
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-bold text-slate-950">Session guide</h2><ol className="mt-4 space-y-3">{activity.instructions.map((instruction, index) => <li key={instruction} className="flex gap-3 text-sm leading-6 text-slate-500"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-700">{index + 1}</span>{instruction}</li>)}</ol></div>
          <form onSubmit={completeSession} className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-950">Submit your response</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">Paste your written answer or speaking transcript. IELTS-Coach will generate feedback on structure, vocabulary, and grammar.</p>
            <textarea className="mt-5 min-h-48 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" value={responseText} onChange={(event) => setResponseText(event.target.value)} placeholder="Write or paste your response here…" minLength={10} required />
            <label className="mt-5 block text-sm font-semibold text-slate-700">Your self-assessed band <span className="font-normal text-slate-400">(optional)</span><input className="mt-2 block w-full max-w-xs rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" type="number" min="0" max="9" step="0.5" value={score} onChange={(event) => setScore(event.target.value)} placeholder="e.g. 6.5" /></label>
            {error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
            <button disabled={isSubmitting} className="mt-6 rounded-xl bg-teal-600 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-60">{isSubmitting ? 'Evaluating response…' : 'Complete and get feedback'}</button>
          </form>
        </> : <p className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">{error || 'Loading activity…'}</p>}
      </main>
    </div>
  )
}
