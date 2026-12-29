import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { evaluateWritingMock, getWritingCatalog } from '../services/api'
import type { Feedback, WritingCatalog, WritingMockResponse, WritingTaskType, WritingType } from '../types/api'
import { formatMetric } from '../utils/formatMetric'

const prompts: Record<WritingTaskType, { label: string; minimum: number; allocation: string; prompt: string; checklist: string[] }> = {
  task1: {
    label: 'Task 1', minimum: 150, allocation: 'Suggested 20 minutes',
    prompt: 'The chart shows changes in the percentage of people using different forms of transport in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    checklist: ['Clear overview', 'Key features selected', 'Relevant comparisons', 'At least 150 words'],
  },
  task2: {
    label: 'Task 2', minimum: 250, allocation: 'Suggested 40 minutes',
    prompt: 'Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.',
    checklist: ['Every part answered', 'Clear position', 'Ideas developed', 'At least 250 words'],
  },
}

type MockDraft = { task1: string; task2: string; startedAt: number }
const STORAGE_KEY = 'ielts_coach_writing_mock_draft:v1'
const emptyDraft = (): MockDraft => ({ task1: '', task2: '', startedAt: Date.now() })

function loadDraft(): MockDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyDraft()
    const parsed = JSON.parse(raw) as Partial<MockDraft>
    if (typeof parsed.task1 !== 'string' || typeof parsed.task2 !== 'string' || typeof parsed.startedAt !== 'number') return emptyDraft()
    return { task1: parsed.task1, task2: parsed.task2, startedAt: parsed.startedAt }
  } catch { return emptyDraft() }
}

const wordCount = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0

function CriterionList({ feedback }: { feedback: Feedback }) {
  return <div className="grid gap-3 sm:grid-cols-2">{feedback.criteria.map((criterion) => <article key={criterion.name} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-slate-800">{criterion.name}</h3><span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">{formatMetric(criterion.score)}</span></div><p className="mt-2 text-xs leading-5 text-slate-500">{criterion.comment}</p></article>)}</div>
}

function TaskReport({ label, item }: { label: string; item: WritingMockResponse['task1'] }) {
  return <article className="rounded-3xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{label}</p><h3 className="mt-2 text-3xl font-extrabold text-slate-950">Band {formatMetric(item.feedback.overall_band)}</h3><p className="mt-1 text-sm text-slate-500">{item.word_count} words · minimum {item.minimum_words}</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Task reviewed</span></div><p className="mt-4 text-sm leading-6 text-slate-600">{item.feedback.summary}</p><div className="mt-5"><CriterionList feedback={item.feedback} /></div><div className="mt-5 grid gap-4 md:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-4"><h4 className="text-sm font-bold text-emerald-950">Strengths</h4><ul className="mt-2 space-y-1 text-xs leading-5 text-emerald-800">{item.feedback.strengths.map((entry) => <li key={entry}>✓ {entry}</li>)}</ul></div><div className="rounded-xl bg-amber-50 p-4"><h4 className="text-sm font-bold text-amber-950">Next improvements</h4><ul className="mt-2 space-y-1 text-xs leading-5 text-amber-900">{item.feedback.improvements.map((entry) => <li key={entry}>→ {entry}</li>)}</ul></div></div><div className="mt-4 rounded-xl bg-slate-50 p-4"><h4 className="text-sm font-bold text-slate-800">Language notes</h4><p className="mt-2 text-xs leading-5 text-slate-600">{item.feedback.grammar_notes.join(' ') || 'No additional grammar note was returned.'}</p><p className="mt-2 text-xs leading-5 text-slate-600">{item.feedback.vocabulary_notes.join(' ') || 'No additional vocabulary note was returned.'}</p></div></article>
}

export function WritingMockWorkspacePage() {
  const [draft, setDraft] = useState<MockDraft>(() => loadDraft())
  const [activeTask, setActiveTask] = useState<WritingTaskType>('task1')
  const [writingType, setWritingType] = useState<WritingType>('academic')
  const [catalog, setCatalog] = useState<WritingCatalog | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [result, setResult] = useState<WritingMockResponse | null>(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const elapsed = Math.min(3600, Math.max(0, Math.floor((now - draft.startedAt) / 1000)))
  const expired = elapsed >= 3600
  const counts = useMemo(() => ({ task1: wordCount(draft.task1), task2: wordCount(draft.task2) }), [draft.task1, draft.task2])
  const activeValue = draft[activeTask]
  const catalogTask1 = catalog ? (writingType === 'academic' ? catalog.academic_task1[0] : catalog.general_task1[0]) : null
  const catalogTask2 = catalog?.task2[0] ?? null
  const activeCatalogTask = activeTask === 'task2' ? catalogTask2 : catalogTask1
  const activeDefinition = activeCatalogTask ? { ...prompts[activeTask], prompt: activeCatalogTask.prompt, checklist: activeCatalogTask.checklist, label: activeTask === 'task1' ? `${writingType === 'academic' ? 'Academic' : 'General Training'} Task 1` : 'Task 2' } : prompts[activeTask]
  const ready = true

  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { void getWritingCatalog().then(setCatalog).catch(() => setCatalog(null)) }, [])
  useEffect(() => { const timer = window.setTimeout(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(draft)), 350); return () => window.clearTimeout(timer) }, [draft])

  function updateActiveTask(value: string) {
    setDraft((current) => ({ ...current, [activeTask]: value }))
    setError('')
  }

  async function submit() {
    setSubmitting(true)
    setError('')
    try {
      setResult(await evaluateWritingMock({ writing_type: writingType, task1: { prompt: catalogTask1?.prompt ?? prompts.task1.prompt, response_text: draft.task1 }, task2: { prompt: catalogTask2?.prompt ?? prompts.task2.prompt, response_text: draft.task2 }, duration_seconds: elapsed }))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate the Writing mock')
    } finally { setSubmitting(false) }
  }

  function startNewMock() {
    localStorage.removeItem(STORAGE_KEY)
    setDraft(emptyDraft())
    setActiveTask('task1')
    setResult(null)
    setError('')
    setNow(Date.now())
  }

  const remaining = 3600 - elapsed
  const time = `${String(Math.floor(Math.max(remaining, 0) / 60)).padStart(2, '0')}:${String(Math.max(remaining, 0) % 60).padStart(2, '0')}`

  if (result) return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/writing" className="text-sm font-bold text-violet-600">Individual practice</Link></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><div className="rounded-3xl bg-violet-50 p-7 sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Writing mock completed</p><div className="mt-3 flex flex-wrap items-end justify-between gap-5"><div><h1 className="text-4xl font-extrabold text-slate-950">{result.combined_band === null ? 'Feedback-only mock report' : `Combined band ${result.combined_band.toFixed(1)}`}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-slate-700">{result.combined_feedback.summary}</p></div><span className="rounded-full bg-white px-4 py-2 text-xs font-bold text-violet-700">Task 2 weighted twice</span></div><p className="mt-4 text-xs text-slate-600">This is a coaching estimate from the existing examiner, not an official IELTS result.</p></div><div className="mt-7 grid gap-6 lg:grid-cols-2"><TaskReport label="Task 1" item={result.task1} /><TaskReport label="Task 2" item={result.task2} /></div><section className="mt-7 rounded-3xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold text-slate-950">Combined recommendations</h2><ul className="mt-4 space-y-2 text-sm leading-6 text-slate-600">{result.combined_feedback.improvements.map((entry) => <li key={entry}>→ {entry}</li>)}</ul></section><div className="mt-7 flex flex-wrap gap-3"><Link to={`/practice/results/${result.session.id}`} className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700">Open saved result</Link><button onClick={startNewMock} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Start new Writing mock</button></div></main></div>

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className={`rounded-full px-4 py-2 font-mono text-sm font-bold text-white ${expired ? 'bg-rose-700' : 'bg-slate-950'}`} aria-label="Writing mock countdown">{expired ? '00:00' : time}</span><Link to="/writing" className="text-sm font-bold text-slate-500">Individual tasks</Link></div></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-violet-600">Writing full mock · 60 minutes</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Complete both writing tasks.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Your two drafts are saved independently while you move between tasks. Mock mode provides no live correction cards; submit both tasks to receive the complete report.</p></div><div className="rounded-2xl border border-slate-200 bg-white p-4 text-right"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Readiness</p><p className={`mt-2 text-sm font-bold ${ready ? 'text-emerald-600' : 'text-slate-500'}`}>{ready ? 'Both tasks ready' : 'Both tasks required'}</p><p className="mt-1 text-xs text-slate-400">{expired ? 'Time ended; review and submit.' : 'Suggested allocation: 20 / 40 minutes'}</p></div></div><div className="mt-8 flex flex-wrap gap-3">{(['task1', 'task2'] as WritingTaskType[]).map((item) => <button key={item} onClick={() => setActiveTask(item)} className={`rounded-full px-5 py-3 text-sm font-bold ${activeTask === item ? 'bg-violet-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{prompts[item].label} · {counts[item]}/{prompts[item].minimum}</button>)}</div><section className="mt-6 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"><aside className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">{activeDefinition.label} · {activeDefinition.allocation}</p><h2 className="mt-5 text-xl font-bold leading-8">{activeDefinition.prompt}</h2><div className="mt-7 rounded-xl bg-white/10 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-300">Checklist</p><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-200">{activeDefinition.checklist.map((entry) => <li key={entry}>✓ {entry}</li>)}</ul></div></aside><div className="rounded-3xl border border-slate-200 bg-white p-7"><div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{activeDefinition.label} response</p><p className={`mt-2 text-sm font-bold ${counts[activeTask] >= activeDefinition.minimum ? 'text-emerald-600' : 'text-slate-400'}`}>{counts[activeTask]} / {activeDefinition.minimum} words</p></div><span className="text-xs text-slate-400">Revision preserved while switching</span></div><textarea readOnly={expired} value={activeValue} onChange={(event) => updateActiveTask(event.target.value)} className="mt-5 min-h-[28rem] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-violet-500 focus:bg-white read-only:cursor-not-allowed read-only:opacity-70" placeholder="Write your response here..." aria-label={`${activeDefinition.label} response`} /><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">{expired ? 'The shared timer has ended. You can submit if both minimums are complete.' : 'No live AI corrections are run in mock mode.'}</p>{activeTask === 'task1' ? <button onClick={() => setActiveTask('task2')} className="rounded-xl border border-violet-200 px-4 py-2.5 text-sm font-bold text-violet-700">Continue to Task 2</button> : <button disabled={submitting || !ready} onClick={() => void submit()} className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{submitting ? 'Examining both tasks...' : 'Submit complete mock'}</button>}</div>{error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}</div></section></main></div>
}
