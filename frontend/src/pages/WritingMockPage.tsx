// @ts-nocheck
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { evaluateWritingMock } from '../services/api'

const prompts = {
  task1: 'The chart shows changes in the percentage of people using different forms of transport in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.',
  task2: 'Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.',
}

export function WritingMockPage() {
  const [task1, setTask1] = useState('')
  const [task2, setTask2] = useState('')
  const [activeTask, setActiveTask] = useState<'task1' | 'task2'>('task1')
  const [elapsed, setElapsed] = useState(0)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const counts = useMemo(() => ({ task1: task1.trim() ? task1.trim().split(/\s+/).length : 0, task2: task2.trim() ? task2.trim().split(/\s+/).length : 0 }), [task1, task2])

  useEffect(() => {
    if (result) return undefined
    const timer = window.setInterval(() => setElapsed((current) => Math.min(current + 1, 3600)), 1000)
    return () => window.clearInterval(timer)
  }, [result])

  async function submit() {
    if (counts.task1 < 150 || counts.task2 < 250) { setError('Complete at least 150 words for Task 1 and 250 words for Task 2 before submitting.'); return }
    setSubmitting(true); setError('')
    try { setResult(await evaluateWritingMock({ task1: { prompt: prompts.task1, response_text: task1 }, task2: { prompt: prompts.task2, response_text: task2 }, duration_seconds: elapsed })) }
    catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate the writing mock') }
    finally { setSubmitting(false) }
  }

  function startAgain() { setTask1(''); setTask2(''); setResult(null); setError(''); setElapsed(0); setActiveTask('task1') }
  const minutes = String(Math.floor((3600 - elapsed) / 60)).padStart(2, '0')
  const seconds = String((3600 - elapsed) % 60).padStart(2, '0')
  const value = activeTask === 'task1' ? task1 : task2
  const setValue = activeTask === 'task1' ? setTask1 : setTask2

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">{minutes}:{seconds}</span><Link to="/writing" className="text-sm font-bold text-slate-500">Individual tasks</Link></div></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-violet-600">Writing full mock · 60 minutes</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Complete both writing tasks.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Plan about 20 minutes for Task 1 and 40 minutes for Task 2. Drafts stay in this authenticated session until you submit both tasks.</p>{!result && <><div className="mt-8 flex flex-wrap gap-3"><button onClick={() => setActiveTask('task1')} className={`rounded-full px-5 py-3 text-sm font-bold ${activeTask === 'task1' ? 'bg-violet-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Task 1 · {counts.task1}/150 words</button><button onClick={() => setActiveTask('task2')} className={`rounded-full px-5 py-3 text-sm font-bold ${activeTask === 'task2' ? 'bg-violet-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Task 2 · {counts.task2}/250 words</button></div><section className="mt-8 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{activeTask === 'task1' ? 'Task 1 · 20-minute allocation' : 'Task 2 · 40-minute allocation'}</p><h2 className="mt-4 text-xl font-bold text-slate-950">{prompts[activeTask]}</h2><textarea className="mt-6 min-h-[26rem] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-violet-500 focus:bg-white" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Write your complete response here…" /><div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-bold text-slate-500">{counts[activeTask]} words · drafts are kept while you switch tasks</p>{activeTask === 'task1' ? <button onClick={() => setActiveTask('task2')} className="rounded-xl border border-violet-200 px-4 py-2.5 text-sm font-bold text-violet-700">Continue to Task 2</button> : <button disabled={submitting} onClick={() => void submit()} className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{submitting ? 'Examining both tasks…' : 'Submit complete mock'}</button>}</div>{error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</section></>}{result && <section className="mt-8 space-y-6"><div className="rounded-3xl bg-violet-50 p-7"><p className="text-xs font-bold uppercase tracking-wide text-violet-700">Combined coaching estimate</p><p className="mt-2 text-5xl font-extrabold text-slate-950">{result.combined_band.toFixed(1)}</p><p className="mt-3 text-sm leading-6 text-slate-700">{result.combined_feedback.summary}</p><p className="mt-2 text-xs text-slate-500">Task 2 is weighted twice. This is not an official IELTS score.</p><button onClick={startAgain} className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Start new mock</button></div><div className="grid gap-6 md:grid-cols-2">{([['Task 1', result.task1], ['Task 2', result.task2] as const]).map(([label, item]) => <article key={label} className="rounded-3xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold">{label} · {item.word_count} words · band {item.feedback.overall_band.toFixed(1)}</h2><p className="mt-3 text-sm leading-6 text-slate-500">{item.feedback.summary}</p><ul className="mt-4 space-y-2 text-sm text-slate-600">{item.feedback.improvements.slice(0, 3).map((improvement) => <li key={improvement}>→ {improvement}</li>)}</ul></article>)}</div><Link to={`/practice/results/${result.session.id}`} className="inline-block rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700">Open saved result</Link></section>}</main></div>
}
