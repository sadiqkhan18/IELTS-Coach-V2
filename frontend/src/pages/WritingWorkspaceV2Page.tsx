import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { analyzeWritingDraft, evaluateWriting } from '../services/api'
import { correctionKey, unicodeOffsetToIndex } from '../services/writingAnnotations'
import type { Feedback, WritingCorrectionCard, WritingDraftAnalysis, WritingExaminerResponse, WritingTaskType, WritingType } from '../types/api'
import { formatMetric } from '../utils/formatMetric'

type TaskDefinition = { label: string; minimum: number; prompt: string; description: string; checklist: string[] }
type DraftState = { responseText: string; elapsed: number; revision: number }

const taskDefinitions: Record<WritingType, Record<WritingTaskType, TaskDefinition>> = {
  academic: {
    task1: { label: 'Academic Task 1', minimum: 150, prompt: 'The chart shows changes in the percentage of people using different forms of transport in a city between 2000 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.', description: 'Report the main features and comparisons objectively. Do not add an unsupported opinion.', checklist: ['Write a clear overview', 'Select the key features', 'Make relevant comparisons', 'Use accurate figures where available'] },
    task2: { label: 'Academic Task 2', minimum: 250, prompt: 'Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.', description: 'Develop a clear position with explanations and examples.', checklist: ['Answer every part of the question', 'State a clear position', 'Develop each main idea', 'Use examples to support your argument'] },
  },
  general: {
    task1: { label: 'General Training Task 1', minimum: 150, prompt: 'You recently moved to a new neighbourhood and want to introduce yourself to a neighbour. Write a letter explaining why you moved, describing your new home, and inviting the neighbour to meet you.', description: 'Cover all three points and choose a tone suitable for a friendly neighbour.', checklist: ['Make the purpose clear', 'Cover all bullet points', 'Keep the tone appropriate', 'Use a suitable opening and closing'] },
    task2: { label: 'General Training Task 2', minimum: 250, prompt: 'Some people believe technology has made communication easier, while others think it has reduced the quality of personal relationships. Discuss both views and give your own opinion.', description: 'Develop a clear position with explanations and examples.', checklist: ['Answer every part of the question', 'State a clear position', 'Develop each main idea', 'Use examples to support your argument'] },
  },
}

const categoryStyles: Record<string, string> = {
  grammar: 'border-rose-200 bg-rose-50 text-rose-900',
  spelling: 'border-rose-200 bg-rose-50 text-rose-900',
  phrasing: 'border-amber-200 bg-amber-50 text-amber-900',
  vocabulary: 'border-sky-200 bg-sky-50 text-sky-900',
  coherence: 'border-indigo-200 bg-indigo-50 text-indigo-900',
}

const draftKey = (writingType: WritingType, taskType: WritingTaskType) => `ielts_coach_writing_draft:${writingType}:${taskType}`
const emptyDraft = (): DraftState => ({ responseText: '', elapsed: 0, revision: 0 })
const countWords = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0

function loadDraft(writingType: WritingType, taskType: WritingTaskType): DraftState {
  try {
    const raw = localStorage.getItem(draftKey(writingType, taskType))
    if (!raw) return emptyDraft()
    const parsed = JSON.parse(raw) as Partial<DraftState>
    if (typeof parsed.responseText !== 'string') return emptyDraft()
    return { responseText: parsed.responseText, elapsed: typeof parsed.elapsed === 'number' ? Math.min(Math.max(parsed.elapsed, 0), 3600) : 0, revision: typeof parsed.revision === 'number' ? Math.max(parsed.revision, 0) : 0 }
  } catch { return emptyDraft() }
}

function FeedbackPanel({ feedback }: { feedback: Feedback }) {
  return <div className="space-y-4"><div className="rounded-2xl bg-teal-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-teal-700">Coaching estimate</p><p className="mt-2 text-4xl font-extrabold text-slate-950">{formatMetric(feedback.overall_band)}</p><p className="mt-2 text-sm leading-6 text-slate-600">{feedback.summary}</p><p className="mt-2 text-xs font-semibold text-teal-800">{feedback.evaluator_source} · not an official IELTS score</p></div><div className="grid gap-2">{feedback.criteria.map((criterion) => <div key={criterion.name} className="rounded-xl border border-slate-200 bg-white p-3"><div className="flex justify-between gap-3"><p className="text-xs font-bold text-slate-800">{criterion.name}</p><span className="text-xs font-bold text-teal-700">{formatMetric(criterion.score)}</span></div><p className="mt-1 text-xs leading-5 text-slate-500">{criterion.comment}</p></div>)}</div></div>
}

function CorrectionCards({ analysis, ignoredKeys, onAccept, onIgnore }: { analysis: WritingDraftAnalysis; ignoredKeys: Set<string>; onAccept: (annotation: WritingCorrectionCard) => void; onIgnore: (annotation: WritingCorrectionCard) => void }) {
  const visible = analysis.annotations.filter((annotation) => !ignoredKeys.has(correctionKey(annotation)))
  if (!visible.length) return <p className="rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">{analysis.annotations.length ? 'All current suggestions were ignored.' : 'No surface correction pattern was detected in this pass. This is not a guarantee that the draft is error-free.'}</p>
  return <div className="space-y-3">{visible.map((annotation) => <article key={correctionKey(annotation)} className={`rounded-xl border p-4 ${categoryStyles[annotation.category]}`}><div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase tracking-wide">{annotation.category}</span><span className="text-[11px] opacity-70">{annotation.start}–{annotation.end}</span></div><p className="mt-2 text-sm font-semibold">“{annotation.original}” → “{annotation.suggestion}”</p><p className="mt-1 text-xs leading-5 opacity-80">{annotation.explanation}</p><p className="mt-2 text-[11px] opacity-70">Revision {annotation.revision}; the draft was not changed.</p><div className="mt-3 flex gap-2"><button type="button" onClick={() => onAccept(annotation)} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">Accept correction</button><button type="button" onClick={() => onIgnore(annotation)} className="rounded-lg border border-current/20 px-3 py-2 text-xs font-bold">Ignore</button></div></article>)}</div>
}

function AnnotatedPreview({ text, analysis, ignoredKeys }: { text: string; analysis: WritingDraftAnalysis | null; ignoredKeys: Set<string> }) {
  if (!analysis || !text.trim()) return null
  const visible = analysis.annotations.filter((annotation) => !ignoredKeys.has(correctionKey(annotation)))
  if (!visible.length) return null
  const content: ReactNode[] = []
  let cursor = 0
  for (const annotation of visible) {
    const start = unicodeOffsetToIndex(text, annotation.start)
    const end = unicodeOffsetToIndex(text, annotation.end)
    if (start < cursor || end <= start || end > text.length) continue
    if (start > cursor) content.push(<span key={`plain-${start}`}>{text.slice(cursor, start)}</span>)
    content.push(<mark key={correctionKey(annotation)} className="rounded bg-amber-100 px-0.5 text-amber-950" title={`${annotation.original} -> ${annotation.suggestion}`}>{text.slice(start, end)}</mark>)
    cursor = end
  }
  if (cursor < text.length) content.push(<span key="plain-tail">{text.slice(cursor)}</span>)
  return <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4"><p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">Annotated preview</p><div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700" aria-label="Annotated writing preview">{content}</div><p className="mt-2 text-[11px] text-slate-400">Highlights are evidence-linked suggestions. Accepting one explicitly changes the draft.</p></div>
}

export function WritingWorkspaceV2Page() {
  const [writingType, setWritingType] = useState<WritingType>('academic')
  const [taskType, setTaskType] = useState<WritingTaskType>('task2')
  const [draft, setDraft] = useState<DraftState>(() => loadDraft('academic', 'task2'))
  const [analysis, setAnalysis] = useState<WritingDraftAnalysis | null>(null)
  const [result, setResult] = useState<WritingExaminerResponse | null>(null)
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('Draft recovery is on')
  const [analysisBusy, setAnalysisBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [ignoredKeys, setIgnoredKeys] = useState<Set<string>>(new Set())
  const [acceptedCount, setAcceptedCount] = useState(0)
  const analysisAbort = useRef<AbortController | null>(null)
  const lastAnalyzedText = useRef('')
  const task = taskDefinitions[writingType][taskType]
  const words = countWords(draft.responseText)

  useEffect(() => { const timer = window.setInterval(() => setDraft((current) => current.elapsed >= 3600 ? current : { ...current, elapsed: current.elapsed + 1 }), 1000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { const timer = window.setTimeout(() => { localStorage.setItem(draftKey(writingType, taskType), JSON.stringify(draft)); setSaveState('Draft saved locally') }, 450); return () => window.clearTimeout(timer) }, [draft.responseText, draft.revision, writingType, taskType])
  useEffect(() => { analysisAbort.current?.abort(); lastAnalyzedText.current = ''; setAnalysis(null); setIgnoredKeys(new Set()); setAcceptedCount(0); setAnalysisBusy(false) }, [writingType, taskType])
  useEffect(() => {
    if (draft.responseText.trim().length < 20 || (lastAnalyzedText.current && Math.abs(draft.responseText.length - lastAnalyzedText.current.length) < 8)) return undefined
    const timer = window.setTimeout(() => {
      const controller = new AbortController()
      analysisAbort.current?.abort()
      analysisAbort.current = controller
      setAnalysisBusy(true)
      void analyzeWritingDraft({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, revision: draft.revision }, controller.signal).then((next) => { if (next.revision === draft.revision) { setAnalysis(next); lastAnalyzedText.current = draft.responseText } }).catch((analysisError) => { if (!(analysisError instanceof Error && analysisError.name === 'AbortError')) setError(analysisError instanceof Error ? analysisError.message : 'Draft analysis is unavailable') }).finally(() => { if (!controller.signal.aborted) setAnalysisBusy(false) })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [draft.responseText, draft.revision, task.prompt, taskType, writingType])

  function resetView() { analysisAbort.current?.abort(); setAnalysisBusy(false); setAnalysis(null); setResult(null); setError(''); setIgnoredKeys(new Set()); setAcceptedCount(0); lastAnalyzedText.current = '' }
  function chooseTask(next: WritingTaskType) { resetView(); setTaskType(next); setDraft(loadDraft(writingType, next)) }
  function chooseType(next: WritingType) { resetView(); setWritingType(next); setDraft(loadDraft(next, taskType)) }
  function updateResponse(value: string) { setDraft((current) => ({ ...current, responseText: value, revision: current.revision + 1 })); setIgnoredKeys(new Set()); setResult(null); setError(''); setSaveState('Saving draft...') }
  function ignoreCorrection(annotation: WritingCorrectionCard) { setIgnoredKeys((current) => new Set(current).add(correctionKey(annotation))) }
  function acceptCorrection(annotation: WritingCorrectionCard) {
    if (annotation.revision !== draft.revision) { setError('This correction belongs to an older revision. Type again to request fresh evidence.'); setAnalysis(null); return }
    const start = unicodeOffsetToIndex(draft.responseText, annotation.start)
    const end = unicodeOffsetToIndex(draft.responseText, annotation.end)
    if (draft.responseText.slice(start, end) !== annotation.original) { setError('The draft changed before this correction was accepted. Fresh analysis is required.'); setAnalysis(null); return }
    setDraft((current) => ({ ...current, responseText: `${current.responseText.slice(0, start)}${annotation.suggestion}${current.responseText.slice(end)}`, revision: current.revision + 1 }))
    setAnalysis(null); setIgnoredKeys(new Set()); setAcceptedCount((current) => current + 1); setSaveState('Saving accepted correction...'); setError(''); lastAnalyzedText.current = ''
  }
  async function reviewDraft() {
    if (words < task.minimum) { setError(`Write at least ${task.minimum} words before requesting a coaching estimate.`); return }
    const revision = draft.revision; const controller = new AbortController(); analysisAbort.current?.abort(); analysisAbort.current = controller; setAnalysisBusy(true); setError('')
    try { const next = await analyzeWritingDraft({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, revision, include_estimate: true }, controller.signal); if (next.revision === revision) { setAnalysis(next); lastAnalyzedText.current = draft.responseText } } catch (reviewError) { if (!(reviewError instanceof Error && reviewError.name === 'AbortError')) setError(reviewError instanceof Error ? reviewError.message : 'Unable to review this draft') } finally { if (!controller.signal.aborted) setAnalysisBusy(false) }
  }
  async function submit() {
    if (words < task.minimum) { setError(`This ${task.label} needs at least ${task.minimum} words before final evaluation.`); return }
    setSubmitting(true); setError('')
    try { setResult(await evaluateWriting({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, duration_seconds: draft.elapsed })) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate this writing response') } finally { setSubmitting(false) }
  }
  function startNewDraft() { localStorage.removeItem(draftKey(writingType, taskType)); resetView(); setDraft(emptyDraft()); setSaveState('New draft') }
  const time = `${String(Math.floor(draft.elapsed / 60)).padStart(2, '0')}:${String(draft.elapsed % 60).padStart(2, '0')}`

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white" aria-label="Writing timer">{time}</span><Link to="/writing/mock" className="text-sm font-bold text-violet-600">Full mock</Link><Link to="/practice" className="text-sm font-bold text-slate-500">Practice</Link></div></div></header><main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8"><div className="mb-7"><p className="text-sm font-bold uppercase tracking-[0.18em] text-violet-600">Writing examiner · practice workspace</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Write with an examiner's eye.</h1><p className="mt-3 max-w-3xl text-base leading-7 text-slate-500">Separate drafts recover in this browser. Surface checks are revision-aware suggestions; the examiner runs only when you explicitly review or submit.</p></div><div className="grid gap-6 lg:grid-cols-[0.85fr_1.45fr_0.9fr]">
    <aside className="space-y-5"><section className="rounded-3xl bg-slate-950 p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">Test type</p><div className="mt-4 grid grid-cols-2 gap-2">{(['academic', 'general'] as WritingType[]).map((item) => <button key={item} onClick={() => chooseType(item)} className={`rounded-xl px-3 py-3 text-sm font-bold capitalize ${writingType === item ? 'bg-violet-500 text-white' : 'bg-white/10 text-slate-300'}`}>{item}</button>)}</div></section><section className="rounded-3xl border border-slate-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">Task navigation</p><div className="mt-4 space-y-2">{(['task1', 'task2'] as WritingTaskType[]).map((item) => <button key={item} onClick={() => chooseTask(item)} className={`w-full rounded-xl px-4 py-3 text-left text-sm font-bold ${taskType === item ? 'bg-violet-600 text-white' : 'bg-slate-50 text-slate-600'}`}>{taskDefinitions[writingType][item].label}<span className="mt-1 block text-xs font-medium opacity-75">Minimum {taskDefinitions[writingType][item].minimum} words</span></button>)}</div></section><section className="rounded-3xl border border-slate-200 bg-white p-6"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">Checklist</p><ul className="mt-4 space-y-3 text-sm leading-5 text-slate-600">{task.checklist.map((item) => <li key={item}>✓ {item}</li>)}</ul><p className="mt-5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">{task.description}</p></section></aside>
    <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{task.label}</p><p className={`mt-2 text-sm font-bold ${words >= task.minimum ? 'text-emerald-600' : 'text-slate-400'}`}>{words} / {task.minimum} words</p></div><div className="text-right text-xs text-slate-400"><p>{saveState}</p><p className="mt-1">Draft revision {draft.revision}</p></div></div><div className="mt-5 rounded-2xl bg-slate-950 p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">Your question</p><p className="mt-4 text-base leading-7 text-slate-200">{task.prompt}</p></div><label htmlFor="writing-response" className="sr-only">Writing response</label><textarea id="writing-response" className="mt-5 min-h-[30rem] w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm leading-7 outline-none focus:border-violet-500 focus:bg-white" value={draft.responseText} onChange={(event) => updateResponse(event.target.value)} placeholder="Write your complete answer here..." aria-describedby="writing-editor-help" /><div id="writing-editor-help" className="mt-3 flex justify-between gap-3 text-xs text-slate-500"><span>Use the review panel to inspect evidence before changing anything.</span><span>{words >= task.minimum ? 'Minimum reached' : `${task.minimum - words} words to minimum`}</span></div><div className="mt-5 flex flex-wrap gap-3"><button disabled={analysisBusy || words < task.minimum} onClick={() => void reviewDraft()} className="rounded-xl border border-violet-200 px-4 py-3 text-sm font-bold text-violet-700 disabled:opacity-50">{analysisBusy ? 'Reviewing...' : 'Review draft estimate'}</button><button disabled={submitting || words < task.minimum} onClick={() => void submit()} className="rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{submitting ? 'Examining response...' : 'Submit to examiner'}</button><button onClick={startNewDraft} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600">Start new draft</button></div>{error && <p className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}</section>
    <aside><section className="rounded-3xl border border-slate-200 bg-white p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">Live review</p><h2 className="mt-2 text-lg font-bold text-slate-950">Evidence and suggestions</h2></div>{analysisBusy && <span className="text-xs font-semibold text-violet-600">Checking...</span>}</div><p className="mt-3 text-xs leading-5 text-slate-500">Cards are suggestions only. Text offsets use Unicode code points, and no correction is applied without your click.</p>{acceptedCount > 0 && <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{acceptedCount} correction{acceptedCount === 1 ? '' : 's'} accepted explicitly.</p>}{analysis ? <div className="mt-5 space-y-5"><div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-bold text-slate-700">Revision {analysis.revision} · {analysis.word_count} words</p><ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600">{analysis.suggestions.map((suggestion) => <li key={suggestion}>→ {suggestion}</li>)}</ul></div><CorrectionCards analysis={analysis} ignoredKeys={ignoredKeys} onAccept={acceptCorrection} onIgnore={ignoreCorrection} /><AnnotatedPreview text={draft.responseText} analysis={analysis} ignoredKeys={ignoredKeys} />{analysis.feedback && <div><p className="mb-3 text-xs font-bold uppercase tracking-wide text-teal-700">Explicit coaching estimate</p><FeedbackPanel feedback={analysis.feedback} /></div>}</div> : <p className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-500">Keep typing for lightweight checks. A rubric estimate appears only after you request a review with the minimum word count.</p>}</section></aside>
  </div>{result && <section className="mt-7 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-600">{result.task_type === 'task1' ? 'Task 1' : 'Task 2'} result · {result.word_count} words</p><h2 className="mt-2 text-2xl font-bold text-slate-950">Your examiner feedback</h2></div><Link to={`/practice/results/${result.session.id}`} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700">Open full result</Link></div><div className="mt-6"><FeedbackPanel feedback={result.feedback} /></div></section>}</main></div>
}
