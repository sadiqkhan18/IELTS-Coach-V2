import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, Field, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getGrammarTopics, retryGrammarSession, startGrammarSession, submitGrammarSession } from '../services/api'
import type { GrammarDifficulty, GrammarQuestion, GrammarQuestionResult, GrammarSession, GrammarSubmitResult, GrammarTopic } from '../types/api'

const difficulties: Array<{ value: GrammarDifficulty; label: string; description: string }> = [
  { value: 'basic', label: 'Basic', description: 'Core forms and clear sentences' },
  { value: 'intermediate', label: 'Intermediate', description: 'Connected context and common traps' },
  { value: 'advanced', label: 'Advanced', description: 'Formal, nuanced and IELTS-ready usage' },
]

function AnswerField({ question, value, onChange }: { question: GrammarQuestion; value: string; onChange: (value: string) => void }) {
  const canType = question.question_type !== 'multiple_choice' && question.question_type !== 'selection'
  return <div className="mt-5"><fieldset className="space-y-2"><legend className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-white/70">Guided choices — select one</legend>{question.options.map((option) => <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition ${value === option ? 'border-teal-300 bg-teal-50 text-teal-950' : 'border-white/20 bg-white/10 text-white hover:border-teal-200'}`}><input type="radio" name={question.id} value={option} checked={value === option} onChange={(event) => onChange(event.target.value)} className="mt-1" /> <span>{option}</span></label>)}</fieldset>{canType && <div className="mt-4"><label className="text-xs font-bold uppercase tracking-[0.12em] text-white/70" htmlFor={`answer-${question.id}`}>Or type your own answer</label><textarea id={`answer-${question.id}`} value={question.options.includes(value) ? '' : value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-24 w-full rounded-xl border border-white/20 bg-white text-slate-950 px-4 py-3 text-sm leading-6 outline-none focus:border-teal-300" placeholder={question.question_type === 'correction' ? 'Write the corrected sentence' : question.question_type === 'transformation' ? 'Write the transformed sentence' : 'Type the missing word or phrase'} /></div>}</div>
}

function ResultReview({ item }: { item: GrammarQuestionResult }) {
  return <article className={`rounded-xl border p-4 ${item.correct ? 'border-teal-200 bg-teal-50/70' : 'border-rose-200 bg-rose-50/70'}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className={`text-xs font-bold uppercase tracking-[0.12em] ${item.correct ? 'text-teal-800' : 'text-rose-800'}`}>{item.correct ? 'Correct answer' : 'Needs another look'}</span><span className="text-xs font-semibold text-[var(--shell-muted)]">{item.question_type.replace('_', ' ')}</span></div><div className="mt-3 grid gap-3 md:grid-cols-2"><div><p className="text-xs font-bold text-[var(--shell-muted)]">Your answer</p><p className="mt-1 text-sm leading-6">{item.student_answer || 'No answer submitted'}</p></div><div><p className="text-xs font-bold text-[var(--shell-muted)]">Correct answer</p><p className="mt-1 text-sm font-semibold leading-6">{item.correct_answer}</p></div></div><p className="mt-3 text-sm leading-6"><strong>Grammar rule:</strong> {item.grammar_rule}</p><p className="mt-2 text-sm leading-6"><strong>Explanation:</strong> {item.explanation}</p><p className="mt-2 text-sm leading-6" lang="ur" dir="rtl"><strong>اردو وضاحت:</strong> {item.explanation_urdu}</p><p className="mt-2 rounded-lg bg-[var(--shell-surface)] px-3 py-2 text-sm leading-6"><strong>Example:</strong> {item.correct_sentence}</p></article>
}

export function GrammarPracticePage() {
  const [topics, setTopics] = useState<GrammarTopic[]>([])
  const [topic, setTopic] = useState('')
  const [difficulty, setDifficulty] = useState<GrammarDifficulty>('basic')
  const [session, setSession] = useState<GrammarSession | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<GrammarSubmitResult | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { getGrammarTopics().then((items) => { setTopics(items); setTopic(items[0]?.topic ?? '') }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load Grammar Practice')).finally(() => setLoading(false)) }, [])
  useEffect(() => { if (!session || result) return undefined; const timer = window.setInterval(() => setElapsed((value) => value + 1), 1_000); return () => window.clearInterval(timer) }, [session, result])

  const currentQuestion = session?.questions[currentIndex] ?? null
  const completedCount = session ? Object.keys(answers).filter((id) => session.questions.some((question) => question.id === id) && answers[id].trim()).length : 0
  const selectedTopic = useMemo(() => topics.find((item) => item.topic === topic), [topics, topic])

  async function begin() {
    setWorking(true); setError(''); setResult(null); setAnswers({}); setCurrentIndex(0); setElapsed(0)
    try { setSession(await startGrammarSession({ topic, difficulty, question_limit: 10 })) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to start Grammar Practice') } finally { setWorking(false) }
  }

  async function submit() {
    if (!session || working) return
    setWorking(true); setError('')
    try { setResult(await submitGrammarSession(session.id, { answers, duration_seconds: elapsed })); setSession((current) => current ? { ...current, status: 'completed' } : current) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to submit Grammar Practice') } finally { setWorking(false) }
  }

  async function retryIncorrect() {
    if (!result) return
    setWorking(true); setError('')
    try { setSession(await retryGrammarSession(result.session.id)); setResult(null); setAnswers({}); setCurrentIndex(0); setElapsed(0) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to start the retry') } finally { setWorking(false) }
  }

  if (loading) return <PageFrame><LoadingState label="Loading Grammar Practice…" /></PageFrame>
  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Practice Studio · Grammar" title="Build accuracy one rule at a time." description="Grammar Practice is a deterministic learning activity. Results are percentages and evidence, never IELTS band scores." actions={<Link to="/practice" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Back to Practice Studio</Link>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {!session && <Panel className="mt-8 p-6"><div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Choose your focus</p><h2 className="mt-2 text-2xl font-bold">A focused grammar set</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--shell-muted)]">Every topic has original multiple-choice, fill-in, correction, selection, and transformation questions. Objective answers are checked locally, so normal practice does not call an AI model.</p><div className="mt-6"><Field label="Grammar topic" htmlFor="grammar-topic"><select id="grammar-topic" value={topic} onChange={(event) => setTopic(event.target.value)} className="min-h-11 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm">{topics.map((item) => <option key={item.topic} value={item.topic}>{item.topic} · {item.question_count} questions</option>)}</select></Field></div></div><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Difficulty</p><div className="mt-3 space-y-2">{difficulties.map((item) => <label key={item.value} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${difficulty === item.value ? 'border-teal-600 bg-teal-50' : 'border-[var(--shell-line)] bg-[var(--shell-control)]'}`}><input type="radio" name="grammar-difficulty" checked={difficulty === item.value} onChange={() => setDifficulty(item.value)} className="mt-1" /><span><span className="block text-sm font-bold">{item.label}</span><span className="mt-1 block text-xs text-[var(--shell-muted)]">{item.description}</span></span></label>)}</div><PrimaryButton type="button" className="mt-5 w-full" disabled={!topic || working} onClick={() => void begin()}>{working ? 'Preparing…' : 'Start grammar practice'}</PrimaryButton><p className="mt-3 text-xs text-[var(--shell-muted)]">{selectedTopic?.question_count ?? 0} validated questions are available for this topic.</p></div></div></Panel>}
    {session && !result && currentQuestion && <Panel className="mt-8 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">{session.topic} · {session.difficulty}</p><p className="mt-2 text-sm text-[var(--shell-muted)]">Question {currentIndex + 1} of {session.questions.length} · {completedCount} answered</p></div><span className="rounded-lg bg-[var(--shell-control)] px-3 py-2 font-mono text-sm font-bold">{String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-[var(--shell-line)]"><div className="h-full rounded-full bg-[var(--shell-action)] transition-all" style={{ width: `${((currentIndex + 1) / session.questions.length) * 100}%` }} /></div><article className="mt-8 rounded-2xl bg-[var(--shell-ink)] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-recommendation-action)]">{currentQuestion.question_type.replace('_', ' ')}</p><h2 className="mt-4 text-xl font-bold leading-8">{currentQuestion.prompt}</h2><AnswerField question={currentQuestion} value={answers[currentQuestion.id] ?? ''} onChange={(value) => setAnswers((current) => ({ ...current, [currentQuestion.id]: value }))} /></article><div className="mt-6 flex flex-wrap items-center justify-between gap-3"><div className="flex gap-2"><SecondaryButton type="button" disabled={currentIndex === 0} onClick={() => setCurrentIndex((value) => Math.max(value - 1, 0))}>Previous</SecondaryButton><SecondaryButton type="button" disabled={currentIndex >= session.questions.length - 1} onClick={() => setCurrentIndex((value) => Math.min(value + 1, session.questions.length - 1))}>Next</SecondaryButton></div><PrimaryButton type="button" disabled={working || completedCount === 0} onClick={() => void submit()}>{working ? 'Checking…' : 'Submit answers'}</PrimaryButton></div></Panel>}
    {result && <div className="mt-8 space-y-5"><Panel className="p-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Practice result · percentage only</p><h2 className="mt-2 text-3xl font-bold">{result.session.correct_count}/{result.session.total_questions} correct</h2><p className="mt-2 text-sm text-[var(--shell-muted)]">{result.session.score_percent}% · {result.incorrect_question_ids.length ? `${result.incorrect_question_ids.length} to retry` : 'All answers correct'}</p></div><div className="flex flex-wrap gap-2"><SecondaryButton type="button" disabled={!result.incorrect_question_ids.length || working} onClick={() => void retryIncorrect()}>Retry incorrect</SecondaryButton><PrimaryButton type="button" onClick={() => { setSession(null); setResult(null); setAnswers({}); setElapsed(0) }}>New practice</PrimaryButton></div></div></Panel><section aria-label="Grammar answer explanations" className="space-y-3">{result.results.map((item) => <ResultReview key={item.question_id} item={item} />)}</section></div>}
    {!session && topics.length === 0 && <EmptyState title="Grammar content is unavailable" description="The authenticated Grammar Practice catalogue did not return any topics." />}
  </PageFrame>
}

export default GrammarPracticePage
