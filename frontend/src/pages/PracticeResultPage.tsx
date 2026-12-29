import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { getPracticeSession } from '../services/api'
import type { PracticeSession } from '../types/api'

const labels = { speaking: 'Speaking', writing: 'Writing', reading: 'Reading', listening: 'Listening' }

export function PracticeResultPage() {
  const { sessionId } = useParams()
  const [session, setSession] = useState<PracticeSession | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionId) return
    getPracticeSession(sessionId).then(setSession).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load result'))
  }, [sessionId])

  const feedback = session?.feedback?.summary || (session?.score === undefined || session?.score === null ? 'Your session is saved as feedback only; a band was not available for this evidence.' : session.score >= 7 ? 'Strong work. Keep this level of focus and challenge yourself with a harder activity next.' : session.score >= 6 ? 'Good foundation. Review one improvement area and repeat a similar activity this week.' : 'You showed up and completed the work. Repeat this activity with one clear improvement goal.')

  return <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-5 py-10"><div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl shadow-slate-200/40 sm:p-12">{session ? <><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-2xl text-teal-600">✓</div><p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-teal-600">Session complete</p><h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-slate-950">Nice work on {labels[session.skill]}.</h1><div className="mx-auto mt-8 flex max-w-xs items-end justify-center gap-2"><span className="text-6xl font-extrabold tracking-[-0.08em] text-slate-950">{session.score?.toFixed(1) ?? '—'}</span><span className="pb-2 text-sm font-semibold text-slate-400">self-assessed band</span></div><p className="mx-auto mt-7 max-w-md text-base leading-7 text-slate-500">{feedback}</p><p className="mt-4 text-xs font-medium text-slate-400">Completed in {Math.max(1, Math.round(session.duration_seconds / 60))} minute{Math.round(session.duration_seconds / 60) === 1 ? '' : 's'}</p><div className="mt-9 flex flex-wrap justify-center gap-3"><Link to="/practice" className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white hover:bg-teal-700">Practice another</Link><Link to="/dashboard" className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:border-slate-300">View dashboard</Link></div></> : <p className="text-sm text-rose-600">{error || 'Loading your result…'}</p>}</div></div>
}
