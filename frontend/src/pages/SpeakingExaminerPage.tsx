import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { createPracticeSession, getSpeakingParts } from '../services/api'
import type { PracticeSession, SpeakingPart } from '../types/api'

export function SpeakingExaminerPage() {
  const [parts, setParts] = useState<SpeakingPart[]>([])
  const [selectedPart, setSelectedPart] = useState(1)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answer, setAnswer] = useState('')
  const [result, setResult] = useState<PracticeSession | null>(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    getSpeakingParts().then(setParts).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speaking parts'))
  }, [])

  const part = useMemo(() => parts.find((item) => item.part === selectedPart) ?? null, [parts, selectedPart])
  const prompt = part?.cue_card ?? part?.questions[questionIndex] ?? ''

  async function submitAnswer() {
    if (!part || !answer.trim()) return
    setError('')
    setIsSubmitting(true)
    try {
      setResult(await createPracticeSession({ skill: 'speaking', score: null, duration_seconds: part.response_seconds, response_text: `Speaking Part ${part.part}\nPrompt: ${prompt}\nResponse: ${answer.trim()}` }))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to submit speaking response')
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4 text-sm font-bold"><Link to="/speech/analytics" className="text-slate-500 hover:text-slate-950">Pronunciation</Link><Link to="/practice" className="text-slate-500 hover:text-slate-950">Practice</Link></div></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Phase 8 · Speaking examiner</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Practise all three speaking parts.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">Answer the examiner prompt in your own words. Your response is sent through the existing Qwen3 evaluator with the local fallback still available.</p><div className="mt-8 flex flex-wrap gap-3">{parts.map((item) => <button key={item.part} onClick={() => { setSelectedPart(item.part); setQuestionIndex(0); setResult(null) }} className={`rounded-full px-4 py-2.5 text-sm font-bold ${selectedPart === item.part ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Part {item.part}</button>)}</div>{part && <div className="mt-8 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]"><section className="rounded-3xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Part {part.part} · {part.title}</p><p className="mt-5 text-xl font-bold leading-8 text-slate-950">{prompt}</p>{part.bullet_points.length > 0 && <ul className="mt-5 space-y-2 text-sm leading-6 text-slate-500">{part.bullet_points.map((item) => <li key={item}>• {item}</li>)}</ul>}{part.questions.length > 1 && <div className="mt-7 flex flex-wrap gap-2">{part.questions.map((_, index) => <button key={index} onClick={() => { setQuestionIndex(index); setResult(null) }} className={`rounded-lg px-3 py-2 text-xs font-bold ${questionIndex === index ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500'}`}>Question {index + 1}</button>)}</div>}<p className="mt-7 text-xs font-bold uppercase tracking-wide text-slate-400">Suggested response time: {part.response_seconds} seconds</p></section><section className="rounded-3xl bg-slate-950 p-7 text-white"><label className="text-sm font-bold text-slate-300">Your examiner response</label><textarea className="mt-3 min-h-64 w-full rounded-xl border border-white/10 bg-white/10 px-4 py-3 text-sm leading-7 text-white outline-none placeholder:text-slate-500 focus:border-teal-400" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Write or paste your spoken transcript here…" /><div className="mt-4 flex flex-wrap gap-3"><button disabled={!answer.trim() || isSubmitting} onClick={submitAnswer} className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{isSubmitting ? 'Evaluating…' : 'Submit to AI examiner'}</button><Link to="/speech/analytics" className="rounded-xl border border-white/15 px-5 py-3 text-sm font-bold text-slate-200">Analyse audio</Link></div>{result?.feedback && <div className="mt-7 rounded-2xl bg-white/10 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-300">Estimated band</p><p className="mt-2 text-4xl font-extrabold text-white">{result.feedback.overall_band.toFixed(1)}</p><p className="mt-3 text-sm leading-6 text-slate-300">{result.feedback.summary}</p><ul className="mt-4 space-y-2 text-sm text-slate-300">{result.feedback.improvements.slice(0, 3).map((item) => <li key={item}>• {item}</li>)}</ul></div>}</section></div>}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
