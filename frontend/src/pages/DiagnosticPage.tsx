import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getDiagnosticQuestions, submitDiagnostic } from '../services/api'
import type { DiagnosticQuestion, DiagnosticResult } from '../types/api'

export function DiagnosticPage() {
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<DiagnosticResult | null>(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => { getDiagnosticQuestions().then(setQuestions).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load diagnostic')) }, [])

  async function handleSubmit() {
    setError('')
    setIsSubmitting(true)
    try { setResult(await submitDiagnostic(answers)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to submit diagnostic') } finally { setIsSubmitting(false) }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white/80"><div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/dashboard" className="text-sm font-bold text-slate-500">Dashboard</Link></div></header><main className="mx-auto max-w-4xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Phase 02 · Diagnostic assessment</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Find your starting point.</h1><p className="mt-4 text-base leading-7 text-slate-500">Answer these short four-skill questions. The result is an initial coaching estimate, not an official IELTS score.</p>{result ? <section className="mt-8 rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Initial estimate</p><p className="mt-3 text-6xl font-extrabold text-teal-300">{result.overall_band.toFixed(1)}</p><p className="mt-3 text-sm text-slate-400">Focus next on: {result.next_focus.join(', ') || 'maintaining all four skills'}</p><div className="mt-7 grid gap-3 sm:grid-cols-4">{result.skill_results.map((item) => <div key={item.skill} className="rounded-xl bg-white/10 p-4"><p className="text-xs font-bold uppercase text-slate-400">{item.skill}</p><p className="mt-2 text-2xl font-bold">{item.estimated_band.toFixed(1)}</p><p className="mt-1 text-xs text-slate-400">{item.correct_answers}/{item.total_questions} correct</p></div>)}</div><Link to="/learning-plan" className="mt-7 inline-block rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950">View learning plan</Link></section> : <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-7"><div className="space-y-8">{questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. <span className="capitalize">{question.skill}</span> · {question.prompt}</legend><div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm ${answers[question.id] === option ? 'border-teal-500 bg-teal-50 text-teal-800' : 'border-slate-200 text-slate-600'}`}><input className="mr-3" type="radio" name={question.id} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div></fieldset>)}</div>{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}<button disabled={!questions.length || isSubmitting} onClick={handleSubmit} className="mt-8 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{isSubmitting ? 'Calculating…' : 'Complete diagnostic'}</button></section>}</main></div>
}
