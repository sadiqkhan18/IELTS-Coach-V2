import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getReadingTest, gradeReadingTest } from '../services/api'
import type { ReadingTest, ReadingTestGrade } from '../types/api'

export function ReadingTestPage() {
  const [mode, setMode] = useState<'practice' | 'mock'>('practice')
  const [test, setTest] = useState<ReadingTest | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<ReadingTestGrade | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setTest(null)
    setResult(null)
    setAnswers({})
    setElapsed(0)
    getReadingTest(mode).then(setTest).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load the Reading test'))
  }, [mode])

  useEffect(() => {
    if (result) return undefined
    const timer = window.setInterval(() => setElapsed((current) => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [result])

  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')

  async function submit() {
    setError('')
    setIsSubmitting(true)
    try {
      setResult(await gradeReadingTest(answers, elapsed, mode))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to grade the Reading test')
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">{minutes}:{seconds}</span><Link to="/reading/drill" className="text-sm font-bold text-slate-500 hover:text-slate-950">Short drills</Link></div></div></header><main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-600">Phase 06 · Full Reading test</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Academic Reading practice test.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Complete the original local 40-question bank. The result is a deterministic practice estimate with passage evidence, not an official IELTS conversion.</p><div className="mt-7 flex flex-wrap items-center gap-3"><button onClick={() => setMode('practice')} className={`rounded-full px-4 py-2.5 text-sm font-bold ${mode === 'practice' ? 'bg-amber-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Practice · feedback enabled</button><button onClick={() => setMode('mock')} className={`rounded-full px-4 py-2.5 text-sm font-bold ${mode === 'mock' ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Mock · 60-minute limit</button>{test && <span className="text-sm font-semibold text-slate-400">{answered}/{test.total_questions} answered · {test.hints_available ? 'hints available' : 'hints hidden'}</span>}</div>{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}{test && <div className="mt-8 space-y-6">{test.passages.map((passage, passageIndex) => <section key={passage.id} className="rounded-3xl border border-slate-200 bg-white p-7"><div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">Passage {passageIndex + 1} · {passage.topic}</p><h2 className="mt-3 text-2xl font-bold text-slate-950">{passage.title}</h2><p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-600">{passage.passage}</p></div><div className="space-y-6">{passage.questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. {question.prompt}</legend>{question.options.length ? <div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-semibold ${answers[question.id] === option ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-500'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div> : <input className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-amber-500 focus:bg-white" value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder={question.word_limit ? `Up to ${question.word_limit} word${question.word_limit === 1 ? '' : 's'}` : 'Your answer'} />}</fieldset>)}</div></div></section>)}<button disabled={isSubmitting || Boolean(result)} onClick={() => void submit()} className="rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Grading test…' : 'Submit full Reading test'}</button>{result && <section className="rounded-3xl bg-amber-50 p-7"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Estimated practice result</p><p className="mt-2 text-5xl font-extrabold text-slate-950">{result.estimated_band.toFixed(1)}</p><p className="mt-2 text-sm font-semibold text-slate-700">{result.correct_answers}/{result.total_questions} correct · {result.percentage}%</p><ul className="mt-6 grid gap-4 md:grid-cols-2">{result.results.map((item) => <li key={item.question_id} className="rounded-xl bg-white p-4 text-sm leading-6 text-slate-600"><span className={item.correct ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>{item.correct ? 'Correct' : 'Review'}</span><p className="mt-1">{item.explanation}</p><p className="mt-1 text-xs text-slate-500">Evidence: {item.evidence}</p></li>)}</ul></section>}</div>}</main></div>
}
