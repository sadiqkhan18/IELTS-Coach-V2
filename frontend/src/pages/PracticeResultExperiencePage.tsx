import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { getPracticeSession, getReadAloudRecording } from '../services/api'
import type { PracticeSession } from '../types/api'
import { ReadAloudFeedbackPanel } from '../components/ReadAloudFeedbackPanel'

const labels = { speaking: 'Speaking', writing: 'Writing', reading: 'Reading', listening: 'Listening' }

export function PracticeResultExperiencePage() {
  const { sessionId } = useParams()
  const [session, setSession] = useState<PracticeSession | null>(null)
  const [error, setError] = useState('')
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null)

  useEffect(() => {
    let disposed = false
    let objectUrl: string | null = null
    if (session?.skill === 'reading' && session.feedback?.read_aloud && session.id) {
      void getReadAloudRecording(session.id).then((blob) => {
        if (disposed) return
        objectUrl = URL.createObjectURL(blob)
        setRecordingUrl(objectUrl)
      }).catch(() => { if (!disposed) setRecordingUrl(null) })
    } else {
      setRecordingUrl(null)
    }
    return () => {
      disposed = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [session])

  useEffect(() => {
    if (!sessionId) return
    getPracticeSession(sessionId).then(setSession).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load result'))
  }, [sessionId])

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-5 py-10 text-slate-900 sm:px-8"><main className="mx-auto max-w-4xl">
      {session ? <>
        {session.feedback?.read_aloud && <>
          {recordingUrl && <audio className="mb-6 w-full rounded-xl" controls src={recordingUrl} aria-label="Saved read-aloud recording" />}
          <ReadAloudFeedbackPanel feedback={session.feedback.read_aloud} />
        </>}
        <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-teal-600">Session complete</p><h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-slate-950">Your {labels[session.skill]} feedback</h1></div><div className="flex gap-3"><Link to="/practice" className="rounded-xl bg-teal-600 px-4 py-3 text-sm font-bold text-white hover:bg-teal-700">Practice another</Link><Link to="/dashboard" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:border-slate-300">Dashboard</Link></div></div>
        <div className="mt-8 grid gap-5 lg:grid-cols-[.75fr_1.25fr]"><section className="rounded-3xl bg-slate-950 p-7 text-white sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">{session.feedback?.overall_band != null || session.score != null ? 'Estimated band' : 'Band unavailable'}</p><p className="mt-5 text-7xl font-extrabold tracking-[-0.08em]">{session.feedback?.overall_band?.toFixed(1) ?? session.score?.toFixed(1) ?? '—'}</p><p className="mt-3 text-sm text-slate-400">{session.feedback?.evaluator_source === 'local-coach-evaluator' ? 'Local coaching evaluation' : session.feedback?.evaluator_source ?? 'Feedback only'}</p><div className="mt-8 border-t border-white/10 pt-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">Time focused</p><p className="mt-2 text-lg font-bold">{Math.max(1, Math.round(session.duration_seconds / 60))} minutes</p></div></section><section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Coach summary</p><p className="mt-5 text-lg leading-8 text-slate-600">{session.feedback?.summary ?? 'Your session is saved. Add a written response next time to receive detailed feedback.'}</p>{session.feedback?.uncertainty && <p className="mt-4 text-sm leading-6 text-amber-800">{session.feedback.uncertainty}</p>}</section></div>
        {session.feedback && <><section className="mt-5 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><h2 className="text-xl font-bold text-slate-950">Criteria breakdown</h2><div className="mt-6 grid gap-4 sm:grid-cols-2">{session.feedback.criteria.map((criterion) => <div key={criterion.name} className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-slate-800">{criterion.name}</p><span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-teal-700 shadow-sm">{criterion.score?.toFixed(1) ?? '—'}</span></div><p className="mt-3 text-sm leading-6 text-slate-500">{criterion.comment}</p></div>)}</div></section>{session.feedback.speech_analysis && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><h2 className="text-xl font-bold text-slate-950">Persisted speaking evidence</h2><p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-600">{typeof session.feedback.speech_analysis.transcript === 'string' ? session.feedback.speech_analysis.transcript : session.response_text ?? 'Transcript unavailable'}</p><p className="mt-3 text-xs leading-5 text-slate-500">The saved criterion signals, transcript analysis, and feedback status above are from this persisted attempt.</p></section>}<div className="mt-5 grid gap-5 md:grid-cols-2"><section className="rounded-3xl border border-emerald-100 bg-emerald-50 p-7"><h2 className="text-lg font-bold text-emerald-950">What went well</h2><ul className="mt-4 space-y-3">{session.feedback.strengths.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-emerald-800"><span>✓</span>{item}</li>)}</ul></section><section className="rounded-3xl border border-amber-100 bg-amber-50 p-7"><h2 className="text-lg font-bold text-amber-950">Next improvements</h2><ul className="mt-4 space-y-3">{session.feedback.improvements.map((item) => <li key={item} className="flex gap-3 text-sm leading-6 text-amber-900"><span>→</span>{item}</li>)}</ul></section></div><div className="mt-5 grid gap-5 md:grid-cols-2"><section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-bold text-slate-950">Grammar notes</h2><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-500">{session.feedback.grammar_notes.map((item) => <li key={item}>• {item}</li>)}</ul></section><section className="rounded-2xl border border-slate-200 bg-white p-6"><h2 className="font-bold text-slate-950">Vocabulary notes</h2><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-500">{session.feedback.vocabulary_notes.map((item) => <li key={item}>• {item}</li>)}</ul></section></div></>}
      </> : <p className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-rose-600">{error || 'Loading your feedback…'}</p>}
    </main></div>
  )
}
