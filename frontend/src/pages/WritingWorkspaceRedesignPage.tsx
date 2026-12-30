import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, ProgressBar, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { analyzeWritingDraft, evaluateWriting, getWritingCatalog, getWritingMistakes, getWritingResearchStatus, inferWritingResearch, saveWritingVocabulary } from '../services/api'
import { correctionKey, unicodeOffsetToIndex } from '../services/writingAnnotations'
import { formatMetric } from '../utils/formatMetric'
import type { Feedback, ResearchInferenceResponse, WritingCatalog, WritingCorrectionCard, WritingDraftAnalysis, WritingExaminerResponse, WritingMistake, WritingResearchSummary, WritingTaskType, WritingType } from '../types/api'

type TaskDefinition = { id?: string; label: string; minimum: number; prompt: string; description: string; checklist: string[]; visual_type?: string | null; visual_data?: Record<string, unknown> | null; instructions?: string[]; source?: string }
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
  grammar: 'border-rose-200 bg-rose-50 text-rose-950',
  spelling: 'border-rose-200 bg-rose-50 text-rose-950',
  phrasing: 'border-amber-200 bg-amber-50 text-amber-950',
  vocabulary: 'border-sky-200 bg-sky-50 text-sky-950',
  coherence: 'border-indigo-200 bg-indigo-50 text-indigo-950',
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
    return {
      responseText: parsed.responseText,
      elapsed: typeof parsed.elapsed === 'number' ? Math.min(Math.max(parsed.elapsed, 0), 3600) : 0,
      revision: typeof parsed.revision === 'number' ? Math.max(parsed.revision, 0) : 0,
    }
  } catch {
    return emptyDraft()
  }
}

function FeedbackPanel({ feedback }: { feedback: Feedback }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
        <p className="text-sm font-semibold text-teal-800">Coaching estimate</p>
        <p className="mt-3 text-4xl font-extrabold tracking-[-0.05em] text-teal-950">{formatMetric(feedback.overall_band)}</p>
        <p className="mt-2 text-sm leading-6 text-teal-950/80">{feedback.summary}</p>
        <p className="mt-3 text-xs font-semibold text-teal-900">{feedback.evaluator_source} · not an official IELTS score</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {feedback.criteria.map((criterion) => (
          <article key={criterion.name} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4">
            <div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-[var(--shell-ink)]">{criterion.name}</p><span className="text-sm font-bold text-[var(--shell-action)]">{formatMetric(criterion.score)}</span></div>
            <p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{criterion.comment}</p>
          </article>
        ))}
      </div>
    </div>
  )
}

function CorrectionCards({ analysis, ignoredKeys, onAccept, onIgnore, onSaveVocabulary }: { analysis: WritingDraftAnalysis; ignoredKeys: Set<string>; onAccept: (annotation: WritingCorrectionCard) => void; onIgnore: (annotation: WritingCorrectionCard) => void; onSaveVocabulary: (annotation: WritingCorrectionCard) => void }) {
  const visible = analysis.annotations.filter((annotation) => !ignoredKeys.has(correctionKey(annotation)))
  if (!visible.length) return <p className="rounded-xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">{analysis.annotations.length ? 'All current suggestions were ignored.' : 'No surface correction pattern was detected in this pass. This is not a guarantee that the draft is error-free.'}</p>
  return (
    <div className="space-y-3">
      {visible.map((annotation) => (
        <article key={correctionKey(annotation)} className={`rounded-xl border p-4 ${categoryStyles[annotation.category] ?? 'border-slate-200 bg-slate-50 text-slate-900'}`}>
          <div className="flex items-center justify-between gap-2"><span className="text-xs font-bold tracking-wide">{annotation.category}</span><span className="text-xs opacity-70">Characters {annotation.start}–{annotation.end}</span></div>
          <p className="mt-3 text-sm font-bold">“{annotation.original}” → “{annotation.suggestion}”</p>
          <p className="mt-2 text-sm leading-6 opacity-80">{annotation.explanation}</p>
          <p className="mt-2 text-xs opacity-70">Revision {annotation.revision}; the draft was not changed.</p>
          <p className="mt-2 text-xs opacity-70">{annotation.source ?? 'surface evidence'}{annotation.uncertainty ? ` · ${annotation.uncertainty}` : ''}</p>
          <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => onAccept(annotation)} className="min-h-10 rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800">Accept correction</button><button type="button" onClick={() => onIgnore(annotation)} className="min-h-10 rounded-lg border border-current/20 px-3 py-2 text-xs font-bold hover:bg-white/60">Dismiss</button>{annotation.category === 'vocabulary' && <button type="button" onClick={() => onSaveVocabulary(annotation)} className="min-h-10 rounded-lg border border-current/20 px-3 py-2 text-xs font-bold hover:bg-white/60">Save vocabulary</button>}</div>
        </article>
      ))}
    </div>
  )
}

function AnnotatedPreview({ text, analysis, ignoredKeys, onSelect }: { text: string; analysis: WritingDraftAnalysis | null; ignoredKeys: Set<string>; onSelect: (annotation: WritingCorrectionCard) => void }) {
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
    content.push(<button type="button" key={correctionKey(annotation)} onClick={() => onSelect(annotation)} className="rounded bg-amber-100 px-0.5 text-left text-amber-950 underline decoration-dotted underline-offset-2" title={`${annotation.original} → ${annotation.suggestion}`}>{text.slice(start, end)}</button>)
    cursor = end
  }
  if (cursor < text.length) content.push(<span key="plain-tail">{text.slice(cursor)}</span>)
  return <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4"><p className="mb-2 text-xs font-bold text-slate-600">Inline evidence preview</p><div className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700" aria-label="Annotated writing preview">{content}</div><p className="mt-3 text-xs leading-5 text-slate-500">Highlights are evidence-linked suggestions. Accepting one explicitly changes the draft.</p></div>
}

function TaskVisual({ task }: { task: TaskDefinition }) {
  const data = task.visual_data
  if (!data || !task.visual_type) return null
  const labels = Array.isArray(data.labels) ? data.labels.map(String) : []
  const series = Array.isArray(data.series) ? data.series as Array<{ label?: string; values?: number[] }> : []
  const rows = Array.isArray(data.rows) ? data.rows as unknown[][] : []
  if (rows.length) return <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Original task data · table</p><table className="w-full text-left text-xs"><tbody>{rows.map((row, index) => <tr key={index} className="border-b border-[var(--shell-line)] last:border-0">{row.map((cell, cellIndex) => <td key={cellIndex} className="px-2 py-2 font-medium text-[var(--shell-muted)]">{String(cell)}</td>)}</tr>)}</tbody></table></div>
  if (!labels.length || !series.length) return <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">Original process data: {Array.isArray(data.steps) ? (data.steps as unknown[]).map(String).join(' → ') : 'Review the task sequence carefully.'}</div>
  const max = Math.max(...series.flatMap((item) => item.values ?? [0]), 1)
  return <div className="mt-5 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><p className="mb-4 text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Original task data · {task.visual_type}</p><div className="space-y-3">{labels.map((label, index) => <div key={label}><div className="mb-1 flex justify-between gap-2 text-xs text-[var(--shell-muted)]"><span>{label}</span><span>{series.map((item) => `${item.label ?? ''} ${item.values?.[index] ?? ''}`).join(' · ')}</span></div><div className="h-2 rounded-full bg-[var(--shell-control)]">{series.map((item) => <span key={item.label} className="mr-1 inline-block h-2 rounded-full bg-teal-500 align-top" style={{ width: `${((item.values?.[index] ?? 0) / max) * 100}%` }} />)}</div></div>)}</div></div>
}

function TaskVisualReadable({ task }: { task: TaskDefinition }) {
  const data = task.visual_data
  if (!data || !task.visual_type) return null
  const labels = Array.isArray(data.labels) ? data.labels.map(String) : []
  const series = Array.isArray(data.series) ? data.series as Array<{ label?: string; values?: number[] }> : []
  if (task.visual_type !== 'bar' || !labels.length || !series.length) return <TaskVisual task={task} />
  const max = Math.max(...series.flatMap((item) => item.values ?? [0]), 1)
  const colors = ['#24694e', '#d29a2e', '#4b7f9f', '#b85c5c']
  const left = 52
  const top = 24
  const width = 720
  const height = 300
  const plotWidth = width - left - 20
  const plotHeight = height - top - 48
  const groupWidth = plotWidth / labels.length
  const barWidth = Math.max(8, Math.min(34, (groupWidth * 0.72) / series.length))
  return <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4">
    <div className="flex flex-wrap items-start justify-between gap-3"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Original task data - grouped bar chart</p><div className="flex flex-wrap gap-4 text-xs text-[var(--shell-muted)]" aria-label="Chart legend">{series.map((item, index) => <span key={item.label ?? index} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: colors[index % colors.length] }} />{item.label ?? `Series ${index + 1}`}</span>)}</div></div>
    <svg className="mt-3 h-auto min-w-[620px] w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Readable grouped bar chart">
      <g stroke="currentColor" opacity=".14">{[0, .25, .5, .75, 1].map((fraction) => <line key={fraction} x1={left} x2={width - 20} y1={top + plotHeight * fraction} y2={top + plotHeight * fraction} />)}</g>
      <g fill="currentColor" fontSize="11" opacity=".72">{[0, .25, .5, .75, 1].map((fraction) => <text key={fraction} x="4" y={top + plotHeight * (1 - fraction) + 4}>{Math.round(max * fraction)}%</text>)}{labels.map((label, index) => <text key={label} textAnchor="middle" x={left + groupWidth * (index + .5)} y={height - 12}>{label}</text>)}</g>
      {labels.map((label, labelIndex) => series.map((item, seriesIndex) => { const value = item.values?.[labelIndex] ?? 0; const barHeight = (value / max) * plotHeight; return <rect key={`${label}-${item.label ?? seriesIndex}`} x={left + groupWidth * labelIndex + groupWidth * .14 + barWidth * seriesIndex} y={top + plotHeight - barHeight} width={barWidth - 3} height={barHeight} rx="3" fill={colors[seriesIndex % colors.length]}><title>{`${label} - ${item.label ?? `Series ${seriesIndex + 1}`}: ${value}%`}</title></rect> }))}
    </svg>
    <table className="mt-3 w-full text-left text-xs"><caption className="sr-only">Exact values used in the grouped bar chart</caption><thead><tr><th className="px-2 py-1 text-[var(--shell-muted)]">Category</th>{series.map((item, index) => <th key={item.label ?? index} className="px-2 py-1 text-[var(--shell-muted)]">{item.label ?? `Series ${index + 1}`}</th>)}</tr></thead><tbody>{labels.map((label, index) => <tr key={label} className="border-t border-[var(--shell-line)]"><th className="px-2 py-1 font-semibold text-[var(--shell-ink)]">{label}</th>{series.map((item, index2) => <td key={item.label ?? index2} className="px-2 py-1 text-[var(--shell-muted)]">{item.values?.[index] ?? 0}%</td>)}</tr>)}</tbody></table>
  </div>
}

export function WritingWorkspaceRedesignPage() {
  const [writingType, setWritingType] = useState<WritingType>('academic')
  const [taskType, setTaskType] = useState<WritingTaskType>('task2')
  const [selectedTaskId, setSelectedTaskId] = useState('task2-01')
  const [catalog, setCatalog] = useState<WritingCatalog | null>(null)
  const [mistakes, setMistakes] = useState<WritingMistake[]>([])
  const [researchSummary, setResearchSummary] = useState<WritingResearchSummary | null>(null)
  const [draft, setDraft] = useState<DraftState>(() => loadDraft('academic', 'task2'))
  const [analysis, setAnalysis] = useState<WritingDraftAnalysis | null>(null)
  const [result, setResult] = useState<WritingExaminerResponse | null>(null)
  const [error, setError] = useState('')
  const [saveState, setSaveState] = useState('Draft recovery is on')
  const [analysisBusy, setAnalysisBusy] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [ignoredKeys, setIgnoredKeys] = useState<Set<string>>(new Set())
  const [acceptedCount, setAcceptedCount] = useState(0)
  const [researchInference, setResearchInference] = useState<ResearchInferenceResponse | null>(null)
  const [researchBusy, setResearchBusy] = useState(false)
  const analysisAbort = useRef<AbortController | null>(null)
  const lastAnalyzedText = useRef('')
  const submissionAttemptId = useRef<string | null>(null)
  const catalogTasks = catalog ? (taskType === 'task2' ? catalog.task2 : writingType === 'academic' ? catalog.academic_task1 : catalog.general_task1) : []
  const selectedCatalogTask = catalogTasks.find((item) => item.id === selectedTaskId) ?? catalogTasks[0]
  const task: TaskDefinition = selectedCatalogTask ? {
    id: selectedCatalogTask.id, label: `${selectedCatalogTask.writing_type === 'academic' ? 'Academic' : 'General Training'} ${selectedCatalogTask.task_type === 'task1' ? 'Task 1' : 'Task 2'}`,
    minimum: selectedCatalogTask.task_type === 'task1' ? 150 : 250, prompt: selectedCatalogTask.prompt,
    description: selectedCatalogTask.instructions.join(' '), checklist: selectedCatalogTask.checklist,
    visual_type: selectedCatalogTask.visual_type, visual_data: selectedCatalogTask.visual_data, instructions: selectedCatalogTask.instructions, source: selectedCatalogTask.source,
  } : taskDefinitions[writingType][taskType]
  const words = countWords(draft.responseText)

  useEffect(() => {
    void getWritingCatalog().then(setCatalog).catch(() => setCatalog(null))
    void getWritingMistakes().then(setMistakes).catch(() => setMistakes([]))
    void getWritingResearchStatus().then(setResearchSummary).catch(() => setResearchSummary(null))
  }, [])

  useEffect(() => {
    if (catalogTasks.length && !catalogTasks.some((item) => item.id === selectedTaskId)) setSelectedTaskId(catalogTasks[0].id)
  }, [catalog, writingType, taskType, catalogTasks, selectedTaskId])

  useEffect(() => {
    const timer = window.setInterval(() => setDraft((current) => current.elapsed >= 3600 ? current : { ...current, elapsed: current.elapsed + 1 }), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(draftKey(writingType, taskType), JSON.stringify(draft))
        setSaveState('Draft saved locally')
      } catch {
        setSaveState('Draft stays in this session')
      }
    }, 450)
    return () => window.clearTimeout(timer)
  }, [draft.responseText, draft.revision, draft.elapsed, writingType, taskType])

  useEffect(() => {
    analysisAbort.current?.abort()
    lastAnalyzedText.current = ''
    setAnalysis(null)
    setIgnoredKeys(new Set())
    setAcceptedCount(0)
    setAnalysisBusy(false)
  }, [writingType, taskType])

  useEffect(() => {
    if (draft.responseText.trim().length < 20 || (lastAnalyzedText.current && Math.abs(draft.responseText.length - lastAnalyzedText.current.length) < 8)) return undefined
    const timer = window.setTimeout(() => {
      const controller = new AbortController()
      analysisAbort.current?.abort()
      analysisAbort.current = controller
      setAnalysisBusy(true)
      void analyzeWritingDraft({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, revision: draft.revision }, controller.signal)
        .then((next) => { if (next.revision === draft.revision) { setAnalysis(next); lastAnalyzedText.current = draft.responseText } })
        .catch((analysisError) => { if (!(analysisError instanceof Error && analysisError.name === 'AbortError')) setError(analysisError instanceof Error ? analysisError.message : 'Draft analysis is unavailable') })
        .finally(() => { if (!controller.signal.aborted) setAnalysisBusy(false) })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [draft.responseText, draft.revision, task.prompt, taskType, writingType])

  function resetView() {
    analysisAbort.current?.abort()
    setAnalysisBusy(false)
    setAnalysis(null)
    setResult(null)
    setError('')
    setIgnoredKeys(new Set())
    setAcceptedCount(0)
    lastAnalyzedText.current = ''
    submissionAttemptId.current = null
  }

  function chooseTask(next: WritingTaskType) { resetView(); setTaskType(next); const nextTasks = catalog ? (next === 'task2' ? catalog.task2 : writingType === 'academic' ? catalog.academic_task1 : catalog.general_task1) : []; setSelectedTaskId(nextTasks[0]?.id ?? (next === 'task2' ? 'task2-01' : writingType === 'academic' ? 'academic-chart-01' : 'general-letter-01')); setDraft(loadDraft(writingType, next)) }
  function chooseType(next: WritingType) { resetView(); setWritingType(next); const nextTasks = catalog ? (taskType === 'task2' ? catalog.task2 : next === 'academic' ? catalog.academic_task1 : catalog.general_task1) : []; setSelectedTaskId(nextTasks[0]?.id ?? (taskType === 'task2' ? 'task2-01' : next === 'academic' ? 'academic-chart-01' : 'general-letter-01')); setDraft(loadDraft(next, taskType)) }
  function updateResponse(value: string) { submissionAttemptId.current = null; setDraft((current) => ({ ...current, responseText: value, revision: current.revision + 1 })); setIgnoredKeys(new Set()); setResult(null); setError(''); setSaveState('Saving draft...') }
  function ignoreCorrection(annotation: WritingCorrectionCard) { setIgnoredKeys((current) => new Set(current).add(correctionKey(annotation))) }

  async function saveVocabulary(annotation: WritingCorrectionCard) {
    try { await saveWritingVocabulary(annotation.suggestion, `${annotation.original} → ${annotation.suggestion}: ${annotation.explanation}`); setError('Vocabulary saved to your Writing mistake review.'); void getWritingMistakes().then(setMistakes) } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Unable to save vocabulary') }
  }

  function acceptCorrection(annotation: WritingCorrectionCard) {
    if (annotation.revision !== draft.revision) { setError('This correction belongs to an older revision. Type again to request fresh evidence.'); setAnalysis(null); return }
    const start = unicodeOffsetToIndex(draft.responseText, annotation.start)
    const end = unicodeOffsetToIndex(draft.responseText, annotation.end)
    if (start < 0 || end > draft.responseText.length || draft.responseText.slice(start, end) !== annotation.original) { setError('The draft changed before this correction was accepted. Fresh analysis is required.'); setAnalysis(null); return }
    setDraft((current) => ({ ...current, responseText: `${current.responseText.slice(0, start)}${annotation.suggestion}${current.responseText.slice(end)}`, revision: current.revision + 1 }))
    setAnalysis(null)
    setIgnoredKeys(new Set())
    setAcceptedCount((current) => current + 1)
    setSaveState('Saving accepted correction...')
    setError('')
    lastAnalyzedText.current = ''
  }

  async function reviewDraft() {
    if (words < task.minimum) { setError(`Write at least ${task.minimum} words before requesting a coaching estimate.`); return }
    const revision = draft.revision
    const controller = new AbortController()
    analysisAbort.current?.abort()
    analysisAbort.current = controller
    setAnalysisBusy(true)
    setError('')
    try {
      const next = await analyzeWritingDraft({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, revision, include_estimate: true }, controller.signal)
      if (next.revision === revision) { setAnalysis(next); lastAnalyzedText.current = draft.responseText }
    } catch (reviewError) {
      if (!(reviewError instanceof Error && reviewError.name === 'AbortError')) setError(reviewError instanceof Error ? reviewError.message : 'Unable to review this draft')
    } finally {
      if (!controller.signal.aborted) setAnalysisBusy(false)
    }
  }

  async function submit() {
    if (words === 0) { setError('Write a non-empty response before submitting it for practice feedback.'); return }
    if (!submissionAttemptId.current) submissionAttemptId.current = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `writing-${Date.now()}-${Math.random().toString(36).slice(2)}`
    setSubmitting(true)
    setError('')
    try { setResult(await evaluateWriting({ task_type: taskType, writing_type: writingType, prompt: task.prompt, response_text: draft.responseText, duration_seconds: draft.elapsed, attempt_id: submissionAttemptId.current ?? undefined, practice_mode: true })) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate this writing response') } finally { setSubmitting(false) }
  }

  async function runWritingResearch() {
    if (taskType !== 'task2') { setError('The trained research artifact is validated for Task 2 only.'); return }
    if (words < 250) { setError('Write at least 250 words before running the Task 2 research estimate.'); return }
    setResearchBusy(true); setError(''); setResearchInference(null)
    try { setResearchInference(await inferWritingResearch(draft.responseText, task.prompt)) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Writing research inference was unavailable') } finally { setResearchBusy(false) }
  }

  function startNewDraft() {
    try { localStorage.removeItem(draftKey(writingType, taskType)) } catch { /* session state still resets */ }
    resetView()
    setDraft(emptyDraft())
    setSaveState('New draft')
  }

  const time = `${String(Math.floor(draft.elapsed / 60)).padStart(2, '0')}:${String(draft.elapsed % 60).padStart(2, '0')}`

  return (
    <PageFrame maxWidth="max-w-[1600px]">
      <PageHeader
        eyebrow={`${writingType === 'academic' ? 'Academic' : 'General Training'} writing examiner`}
        title="Write with an examiner's eye."
        description="Draft in the centre, inspect evidence on the right, and keep the task requirements visible while you work."
        actions={<div className="flex flex-wrap items-center gap-3"><span className="rounded-lg bg-[var(--shell-ink)] px-4 py-2.5 font-mono text-sm font-bold text-[var(--shell-surface)]" aria-label="Writing timer">{time}</span><Link to="/writing/mock" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] hover:bg-[var(--shell-hover)]">Full mock</Link><Link to="/practice" className="inline-flex min-h-11 items-center rounded-lg px-2 py-2.5 text-sm font-bold text-[var(--shell-muted)] hover:text-[var(--shell-ink)]">Practice studio</Link></div>}
      />

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}

      {researchSummary && <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5" aria-labelledby="writing-research-heading"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-800">Research label · Task 2 only</p><h2 id="writing-research-heading" className="mt-2 text-lg font-bold text-amber-950">Score-estimation research is not active</h2><p className="mt-2 max-w-4xl text-sm leading-6 text-amber-900">The existing Groq examiner and criterion-level coaching remain available. This compact random-forest result is a sanitized research summary only; it never auto-scores this live draft and does not produce an official IELTS result.</p></div><span className="rounded-full bg-white/70 px-3 py-1.5 text-xs font-bold text-amber-900">{researchSummary.uncertainty_status}</span></div><dl className="mt-4 grid gap-3 sm:grid-cols-4 text-xs"><div><dt className="text-amber-800">Selected model</dt><dd className="mt-1 font-bold text-amber-950">{researchSummary.selected_model}</dd></div><div><dt className="text-amber-800">Eligible examples</dt><dd className="mt-1 font-bold text-amber-950">{researchSummary.eligible_examples.toLocaleString()}</dd></div><div><dt className="text-amber-800">Holdout rows</dt><dd className="mt-1 font-bold text-amber-950">{researchSummary.holdout_rows.toLocaleString()}</dd></div><div><dt className="text-amber-800">Production</dt><dd className="mt-1 font-bold text-amber-950">Disabled</dd></div></dl><p className="mt-4 text-xs leading-5 text-amber-900">Provenance: {researchSummary.label_provenance}</p></section>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[0.78fr_1.4fr_0.92fr]">
        <CollapsibleOptionPanel title="Writing setup" summary={`${writingType === 'academic' ? 'Academic' : 'General Training'} · ${taskType === 'task1' ? 'Task 1' : 'Task 2'}`} className="space-y-5">
          <Panel className="p-5">
            <p className="text-sm font-semibold text-[var(--shell-action)]">Test type</p>
            <div className="mt-4 grid grid-cols-2 gap-2">{(['academic', 'general'] as WritingType[]).map((item) => <button key={item} type="button" aria-pressed={writingType === item} onClick={() => chooseType(item)} className={`min-h-11 rounded-lg px-3 py-2.5 text-sm font-bold capitalize transition ${writingType === item ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)]' : 'bg-[var(--shell-control)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{item}</button>)}</div>
          </Panel>
          <Panel className="p-5">
            <div className="flex items-end justify-between gap-3"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Task navigation</p><h2 className="mt-2 text-lg font-extrabold text-[var(--shell-ink)]">Choose a task</h2></div><span className="text-xs text-[var(--shell-muted)]">Drafts are separate</span></div>
            <div className="mt-4 space-y-2">{(['task1', 'task2'] as WritingTaskType[]).map((item) => <button key={item} type="button" aria-pressed={taskType === item} onClick={() => chooseTask(item)} className={`w-full rounded-xl px-4 py-3 text-left text-sm font-bold transition ${taskType === item ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200' : 'bg-[var(--shell-control)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{`${writingType === 'academic' ? 'Academic' : 'General Training'} ${item === 'task1' ? 'Task 1' : 'Task 2'}`}<span className="mt-1 block text-xs font-medium opacity-75">Minimum {item === 'task1' ? 150 : 250} words · {catalog?.counts[item === 'task1' ? writingType === 'academic' ? 'academic_task1' : 'general_task1' : 'task2'] ?? '…'} prompts</span></button>)}</div>
            {catalogTasks.length > 0 && <label className="mt-4 block text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Prompt library<select value={selectedCatalogTask?.id ?? ''} onChange={(event) => { resetView(); setSelectedTaskId(event.target.value); setDraft(loadDraft(writingType, taskType)) }} className="mt-2 min-h-11 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 text-sm font-semibold text-[var(--shell-ink)]">{catalogTasks.map((item) => <option key={item.id} value={item.id}>{item.id} · {item.title}</option>)}</select></label>}
          </Panel>
          <Panel className="p-5">
            <p className="text-sm font-semibold text-[var(--shell-action)]">Task checklist</p>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-[var(--shell-muted)]">{task.checklist.map((item) => <li key={item}>✓ {item}</li>)}</ul>
            <p className="mt-5 rounded-xl bg-[var(--shell-control)] p-4 text-sm leading-6 text-[var(--shell-muted)]">{task.description}</p>
          </Panel>
        </CollapsibleOptionPanel>

        <Panel className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-[var(--shell-action)]">{task.label}</p><p className={`mt-2 text-sm font-bold ${words >= task.minimum ? 'text-emerald-700' : 'text-[var(--shell-muted)]'}`} aria-live="polite">{words} / {task.minimum} words</p></div><div className="text-right text-xs text-[var(--shell-muted)]"><p role="status" aria-live="polite">{saveState}</p><p className="mt-1">Revision {draft.revision}</p></div></div>
            <ProgressBar value={(words / task.minimum) * 100} label={`${words} of ${task.minimum} words written`} />
          <div className="mt-6 rounded-2xl bg-[var(--shell-ink)] p-6 text-[var(--shell-surface)]"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-semibold text-teal-300">Your question</p>{task.id && <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-teal-100">{task.id}</span>}</div><p className="mt-4 text-base leading-7 text-slate-200">{task.prompt}</p><TaskVisualReadable task={task} /></div>
          <label htmlFor="writing-redesign-response" className="sr-only">Writing response</label>
          <textarea id="writing-redesign-response" className="mt-5 min-h-[30rem] w-full rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-5 py-4 text-sm leading-7 text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)] focus:bg-[var(--shell-surface)]" value={draft.responseText} onChange={(event) => updateResponse(event.target.value)} placeholder="Write your complete answer here..." aria-describedby="writing-redesign-help" />
          <div id="writing-redesign-help" className="mt-3 flex flex-wrap justify-between gap-3 text-sm text-[var(--shell-muted)]"><span>Drafts autosave in this browser.</span><span>{words >= task.minimum ? 'Minimum reached' : `${task.minimum - words} words to minimum`}</span></div>
          <div className="mt-5 flex flex-wrap gap-3"><SecondaryButton type="button" disabled={analysisBusy || words < task.minimum} onClick={() => void reviewDraft()}>{analysisBusy ? 'Reviewing...' : 'Review draft estimate'}</SecondaryButton><SecondaryButton type="button" disabled={researchBusy || taskType !== 'task2' || words < 250} onClick={() => void runWritingResearch()}>{researchBusy ? 'Running ML…' : 'Run ML Research Estimate'}</SecondaryButton><PrimaryButton type="button" disabled={submitting || words < task.minimum} onClick={() => void submit()}>{submitting ? 'Examining response...' : 'Submit to examiner'}</PrimaryButton><SecondaryButton type="button" onClick={startNewDraft}>Start new draft</SecondaryButton></div>
        </Panel>

        <aside>
          <Panel className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Live feedback</p><h2 className="mt-2 text-xl font-extrabold text-[var(--shell-ink)]">Evidence and suggestions</h2></div>{analysisBusy && <span className="text-sm font-semibold text-[var(--shell-action)]" role="status" aria-live="polite">Checking...</span>}</div>
            <p className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">Cards are suggestions only. No correction is applied without your click.</p>
            {acceptedCount > 0 && <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">{acceptedCount} correction{acceptedCount === 1 ? '' : 's'} accepted explicitly.</p>}
            {analysis ? <div className="mt-5 space-y-5"><div className="rounded-xl bg-[var(--shell-control)] p-4"><p className="text-sm font-bold text-[var(--shell-ink)]">Revision {analysis.revision} · {analysis.word_count} words</p>{analysis.suggestions.length > 0 && <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--shell-muted)]">{analysis.suggestions.map((suggestion) => <li key={suggestion}>→ {suggestion}</li>)}</ul>}</div><CorrectionCards analysis={analysis} ignoredKeys={ignoredKeys} onAccept={acceptCorrection} onIgnore={ignoreCorrection} onSaveVocabulary={(annotation) => void saveVocabulary(annotation)} /><AnnotatedPreview text={draft.responseText} analysis={analysis} ignoredKeys={ignoredKeys} onSelect={() => undefined} />{analysis.feedback && <div><p className="mb-3 text-sm font-semibold text-teal-700">Criterion-level coaching estimate</p><FeedbackPanel feedback={analysis.feedback} /></div>}</div> : <div className="mt-5"><EmptyState title="No review yet" description={`Keep typing for lightweight checks, then request a review at ${task.minimum} words. Suggestions remain evidence-linked and optional.`} />{mistakes.length > 0 && <div className="mt-5 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><p className="text-sm font-bold text-[var(--shell-ink)]">Mistake review</p><p className="mt-1 text-xs text-[var(--shell-muted)]">Recent evidence from your saved Writing sessions.</p><ul className="mt-3 space-y-2 text-xs text-[var(--shell-muted)]">{mistakes.slice(0, 4).map((mistake) => <li key={mistake.id}><span className="font-bold">{mistake.evidence}</span> → {mistake.correction}</li>)}</ul></div>}</div>}
          </Panel>
        </aside>
      </div>

      {researchInference && <Panel className="mt-8 border border-amber-200 bg-amber-50 p-6" aria-label="ML research result"><p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-800">Custom-trained model output · separate from Groq feedback</p><h2 className="mt-2 text-xl font-bold text-amber-950">Task 2 research estimate: {researchInference.predicted_band?.toFixed(1)}</h2><p className="mt-2 text-sm leading-6 text-amber-900">{researchInference.interpretation}</p><p className="mt-2 text-xs text-amber-800">{researchInference.model_version} · {researchInference.algorithm} · {researchInference.inference_latency_ms} ms · {researchInference.uncertainty_status}</p><p className="mt-3 text-xs leading-5 text-amber-900">{researchInference.limitations?.join(' ')}</p><p className="mt-2 font-mono text-[11px] text-amber-800">Execution {researchInference.execution_id} · artifact {researchInference.artifact_sha256?.slice(0, 12)}…</p></Panel>}
      {result && <Panel className="mt-8 p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Final assessment report</p><h2 className="mt-2 text-2xl font-extrabold text-[var(--shell-ink)]">{result.task_type === 'task1' ? 'Task 1' : 'Task 2'} · {result.word_count} words</h2></div><Link to={`/practice/results/${result.session.id}`} className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] hover:bg-[var(--shell-hover)]">Open saved result</Link></div><div className="mt-6"><FeedbackPanel feedback={result.feedback} /></div></Panel>}
    </PageFrame>
  )
}
