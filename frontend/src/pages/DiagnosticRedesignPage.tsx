import { useEffect, useMemo, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getDiagnosticQuestions, submitDiagnostic } from '../services/api'
import type { DiagnosticQuestion, DiagnosticResult } from '../types/api'

export function DiagnosticRedesignPage() {
  const [questions, setQuestions] = useState<DiagnosticQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<DiagnosticResult | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const answered = useMemo(() => Object.keys(answers).length, [answers])

  useEffect(() => { getDiagnosticQuestions().then(setQuestions).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load diagnostic')).finally(() => setIsLoading(false)) }, [])

  async function handleSubmit() {
    if (answered < questions.length) { setError(`Answer all ${questions.length} questions before completing the diagnostic. ${questions.length - answered} remain.`); return }
    setError(''); setIsSubmitting(true)
    try { setResult(await submitDiagnostic(answers)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to submit diagnostic') } finally { setIsSubmitting(false) }
  }

  return <PageFrame maxWidth="max-w-4xl">
    <PageHeader eyebrow="Diagnostic assessment · starting point" title="Find your starting point." description="Answer the short four-skill check to receive an initial coaching estimate. It is not an official IELTS score and does not replace a full examiner assessment." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/learning-plan')}>View learning plan</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading diagnostic questions…</StatusMessage></div>}
    {!isLoading && !result && questions.length === 0 && <div className="mt-8"><EmptyState title="Diagnostic unavailable" description="No diagnostic questions were returned by the backend." /></div>}
    {!isLoading && !result && questions.length > 0 && <Panel className="mt-8 p-6 sm:p-8"><div className="flex items-center justify-between gap-3 border-b border-[var(--shell-line)] pb-5"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Four-skill check</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Answer each question</h2></div><span className="text-sm font-semibold text-[var(--shell-muted)]">{answered}/{questions.length} answered</span></div><div className="mt-7 space-y-8">{questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-[var(--shell-ink)]">{index + 1}. <span className="capitalize">{question.skill}</span> · {question.prompt}</legend><div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`flex cursor-pointer items-center rounded-lg border px-4 py-3 text-sm transition ${answers[question.id] === option ? 'border-[var(--shell-action)] bg-teal-50 font-semibold text-teal-900' : 'border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><input className="mr-3" type="radio" name={question.id} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div></fieldset>)}</div><PrimaryButton type="button" className="mt-8" disabled={isSubmitting} onClick={() => void handleSubmit()}>{isSubmitting ? 'Calculating…' : 'Complete diagnostic'}</PrimaryButton></Panel>}
    {result && <Panel className="mt-8 p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Initial coaching estimate</p><p className="mt-2 text-5xl font-extrabold tracking-[-0.06em] text-[var(--shell-ink)]">{result.overall_band.toFixed(1)}</p></div><p className="max-w-sm text-sm leading-6 text-[var(--shell-muted)]">Focus next on: {result.next_focus.join(', ') || 'maintaining all four skills'}.</p></div><div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{result.skill_results.map((item) => <div key={item.skill} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">{item.skill}</p><p className="mt-2 text-2xl font-bold text-[var(--shell-ink)]">{item.estimated_band.toFixed(1)}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{item.correct_answers}/{item.total_questions} correct</p></div>)}</div><p className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">This is an initial estimate based on this diagnostic only. Use it to choose practice priorities, not as an official IELTS result.</p><SecondaryButton type="button" className="mt-5" onClick={() => window.location.assign('/learning-plan')}>Open learning plan</SecondaryButton></Panel>}
  </PageFrame>
}
