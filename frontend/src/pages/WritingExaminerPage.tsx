import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { evaluateWriting } from '../services/api'
import type { Feedback, WritingExaminerResponse, WritingTaskType } from '../types/api'
import { formatMetric } from '../utils/formatMetric'

const tasks: Record<WritingTaskType, { label: string; minimum: number; prompt: string; description: string }> = {
  task1: {
    label: 'Task 1',
    minimum: 150,
    prompt: 'The chart shows changes in the percentage of people using different forms of transport in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
    description: 'Report the main features and comparisons objectively.',
  },
  task2: {
    label: 'Task 2',
    minimum: 250,
    prompt: 'Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.',
    description: 'Develop a clear position with explanations and examples.',
  },
}

function FeedbackPanel({ feedback }: { feedback: Feedback }) {
  return <div className="mt-8 space-y-5"><div className="rounded-2xl bg-teal-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-700">Coaching estimate</p><p className="mt-2 text-5xl font-extrabold text-slate-950">{formatMetric(feedback.overall_band)}</p><p className="mt-3 text-sm leading-6 text-slate-600">{feedback.summary}</p><p className="mt-3 text-xs font-semibold text-teal-800">Evaluator: {feedback.evaluator_source} · not an official IELTS score</p>{feedback.rag_sources?.length ? <p className="mt-1 text-xs text-teal-700">{feedback.rag_sources.length} retrieved IELTS coaching source{feedback.rag_sources.length === 1 ? '' : 's'} informed the evaluation.</p> : null}</div><div className="grid gap-3 sm:grid-cols-2">{feedback.criteria.map((criterion) => <div key={criterion.name} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-slate-800">{criterion.name}</p><span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700">{formatMetric(criterion.score)}</span></div><p className="mt-2 text-xs leading-5 text-slate-500">{criterion.comment}</p></div>)}</div><div className="grid gap-5 md:grid-cols-2"><div className="rounded-xl bg-emerald-50 p-5"><h2 className="font-bold text-emerald-950">What went well</h2><ul className="mt-3 space-y-2 text-sm leading-6 text-emerald-800">{feedback.strengths.map((item) => <li key={item}>✓ {item}</li>)}</ul></div><div className="rounded-xl bg-amber-50 p-5"><h2 className="font-bold text-amber-950">Next improvements</h2><ul className="mt-3 space-y-2 text-sm leading-6 text-amber-900">{feedback.improvements.map((item) => <li key={item}>→ {item}</li>)}</ul></div></div></div>
}

export function WritingExaminerPage() {
  const [taskType, setTaskType] = useState<WritingTaskType>('task2')
  const [responseText, setResponseText] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<WritingExaminerResponse | null>(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const task = tasks[taskType]
  const clientWordCount = useMemo(() => responseText.trim() ? responseText.trim().split(/\s+/).length : 0, [responseText])

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((current) => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  function chooseTask(nextTask: WritingTaskType) {
    setTaskType(nextTask)
    setResponseText('')
    setResult(null)
    setError('')
    setElapsed(0)
  }

  async function submit() {
    if (responseText.trim().length < 20) return
    setIsSubmitting(true)
    setError('')
    try {
      setResult(await evaluateWriting({ task_type: taskType, prompt: task.prompt, response_text: responseText, duration_seconds: elapsed }))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate this writing response')
    } finally {
      setIsSubmitting(false)
    }
  }

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">{minutes}:{seconds}</span><Link to="/practice" className="text-sm font-bold text-slate-500 hover:text-slate-950">Practice</Link></div></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-violet-600">Phase 05 · Writing examiner</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Write with an examiner’s eye.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">Choose a task, write under timed conditions, and receive an IELTS-style coaching estimate across the four writing criteria.</p><div className="mt-8 flex flex-wrap gap-3">{(['task1', 'task2'] as WritingTaskType[]).map((item) => <button key={item} onClick={() => chooseTask(item)} className={`rounded-full px-5 py-3 text-sm font-bold ${taskType === item ? 'bg-violet-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{tasks[item].label} · minimum {tasks[item].minimum} words</button>)}</div><div className="mt-8 grid gap-6 lg:grid-cols-[.85fr_1.15fr]"><section className="rounded-3xl bg-slate-950 p-7 text-white sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">{task.label}</p><h2 className="mt-4 text-2xl font-bold">Your question</h2><p className="mt-5 text-lg leading-8 text-slate-200">{task.prompt}</p><p className="mt-7 rounded-xl bg-white/10 p-4 text-sm leading-6 text-slate-300">{task.description} Aim for at least {task.minimum} words and leave time to proofread.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">Your response</p><p className={`mt-2 text-sm font-bold ${clientWordCount >= task.minimum ? 'text-emerald-600' : 'text-slate-400'}`}>{clientWordCount} / {task.minimum} words</p></div><span className="text-xs font-semibold text-slate-400">Qwen3 + local fallback</span></div><textarea className="mt-5 min-h-[28rem] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-violet-500 focus:bg-white" value={responseText} onChange={(event) => setResponseText(event.target.value)} placeholder="Write your complete answer here…" /><button disabled={isSubmitting || responseText.trim().length < 20} onClick={() => void submit()} className="mt-5 rounded-xl bg-violet-600 px-5 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Examining response…' : 'Submit to writing examiner'}</button>{error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</section></div>{result && <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{result.task_type === 'task1' ? 'Task 1' : 'Task 2'} result · {result.word_count} words</p><h2 className="mt-2 text-2xl font-bold text-slate-950">Your examiner feedback</h2><p className="mt-2 text-sm text-slate-500">{result.feedback.evaluator_source}</p></div><Link to={`/practice/results/${result.session.id}`} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 hover:border-slate-300">Open full result</Link></div><FeedbackPanel feedback={result.feedback} /></section>}</main></div>
}
