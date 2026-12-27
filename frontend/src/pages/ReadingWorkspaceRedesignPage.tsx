import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getReadingTest, gradeReadingTest } from '../services/api'
import type { ReadingPassage, ReadingTest, ReadingTestGrade } from '../types/api'

type HighlightColor = 'yellow' | 'blue' | 'green' | 'pink'
type ReadingAnnotation = { id: string; passageId: string; contentVersion: string; start: number; end: number; selectedText: string; color: HighlightColor; note: string }
type PendingSelection = { start: number; end: number; selectedText: string }

const colorStyles: Record<HighlightColor, string> = { yellow: 'bg-yellow-200', blue: 'bg-sky-200', green: 'bg-emerald-200', pink: 'bg-pink-200' }
const annotationKey = (passage: ReadingPassage) => `ielts_coach_reading_annotations:${passage.id}:${passage.content_version}`

function loadAnnotations(passage: ReadingPassage): ReadingAnnotation[] {
  try {
    const raw = localStorage.getItem(annotationKey(passage))
    if (!raw) return []
    const parsed = JSON.parse(raw) as ReadingAnnotation[]
    return parsed.filter((item) => item.passageId === passage.id && item.contentVersion === passage.content_version && item.start >= 0 && item.end > item.start && item.end <= passage.passage.length)
  } catch {
    return []
  }
}

function textOffset(root: Node, node: Node, offset: number) {
  const range = document.createRange()
  range.selectNodeContents(root)
  range.setEnd(node, offset)
  return range.toString().length
}

function renderAnnotatedText(text: string, annotations: ReadingAnnotation[], onSelect: (id: string) => void): ReactNode[] {
  const pieces: ReactNode[] = []
  let cursor = 0
  const ordered = [...annotations].sort((first, second) => first.start - second.start)
  for (const annotation of ordered) {
    if (annotation.start < cursor || annotation.end > text.length) continue
    if (annotation.start > cursor) pieces.push(<span key={`plain-${annotation.start}`}>{text.slice(cursor, annotation.start)}</span>)
    pieces.push(<mark key={annotation.id} onClick={() => onSelect(annotation.id)} className={`cursor-pointer rounded px-0.5 ${colorStyles[annotation.color]}`} title={annotation.note || 'Saved highlight'}>{text.slice(annotation.start, annotation.end)}</mark>)
    cursor = annotation.end
  }
  if (cursor < text.length) pieces.push(<span key="plain-tail">{text.slice(cursor)}</span>)
  return pieces
}

function ReadingResult({ result, onNewTest }: { result: ReadingTestGrade; onNewTest: () => void }) {
  return (
    <Panel className="mt-8 p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-amber-700">Reading practice result</p><h2 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[var(--shell-ink)]">Estimated band {result.estimated_band.toFixed(1)}</h2></div><p className="text-sm font-bold text-[var(--shell-muted)]">{result.correct_answers}/{result.total_questions} correct · {result.percentage}%</p></div>
      <p className="mt-4 max-w-3xl text-sm leading-6 text-[var(--shell-muted)]">This is a deterministic estimate from the local Reading answer key, not an official IELTS result. Review the evidence and explanations below.</p>
      <div className="mt-6 grid gap-3 md:grid-cols-2">{result.results.map((item) => <article key={item.question_id} className={`rounded-xl border p-4 ${item.correct ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}><span className={`text-sm font-bold ${item.correct ? 'text-emerald-800' : 'text-rose-800'}`}>{item.correct ? 'Correct' : 'Review this answer'}</span><p className="mt-2 text-sm leading-6 text-slate-700">{item.explanation}</p><p className="mt-2 text-xs leading-5 text-slate-600">Evidence: {item.evidence}</p></article>)}</div>
      <PrimaryButton type="button" className="mt-6" onClick={onNewTest}>Start new Reading test</PrimaryButton>
    </Panel>
  )
}

export function ReadingWorkspaceRedesignPage() {
  const [mode, setMode] = useState<'practice' | 'mock'>('practice')
  const [test, setTest] = useState<ReadingTest | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [markedForReview, setMarkedForReview] = useState<Set<string>>(new Set())
  const [annotations, setAnnotations] = useState<ReadingAnnotation[]>([])
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null)
  const [note, setNote] = useState('')
  const [color, setColor] = useState<HighlightColor>('yellow')
  const [result, setResult] = useState<ReadingTestGrade | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const passageTextRef = useRef<HTMLDivElement | null>(null)
  const activePassage = test?.passages[activeIndex] ?? null
  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const visibleQuestions = activePassage?.questions ?? []
  const timeEnded = mode === 'mock' && elapsed >= 3600

  useEffect(() => {
    setIsLoading(true)
    setTest(null)
    setResult(null)
    setAnswers({})
    setMarkedForReview(new Set())
    setElapsed(0)
    setError('')
    getReadingTest(mode).then(setTest).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load the Reading test')).finally(() => setIsLoading(false))
  }, [mode])

  useEffect(() => {
    if (!activePassage) { setAnnotations([]); return }
    setAnnotations(loadAnnotations(activePassage))
    setSelectedAnnotationId(null)
    setPendingSelection(null)
    setNote('')
  }, [activePassage])

  useEffect(() => {
    if (!activePassage) return undefined
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(annotationKey(activePassage), JSON.stringify(annotations)) } catch { /* annotations remain usable in memory */ }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [activePassage, annotations])

  useEffect(() => {
    if (result) return undefined
    const timer = window.setInterval(() => setElapsed((current) => mode === 'mock' ? Math.min(current + 1, 3600) : current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [result, mode])

  function handleSelection() {
    const selection = window.getSelection()
    const root = passageTextRef.current
    if (!selection || selection.rangeCount === 0 || !root) return
    const range = selection.getRangeAt(0)
    if (!root.contains(range.commonAncestorContainer)) return
    const selectedText = range.toString()
    if (!selectedText.trim()) return
    const start = textOffset(root, range.startContainer, range.startOffset)
    const end = textOffset(root, range.endContainer, range.endOffset)
    if (end <= start) return
    setPendingSelection({ start, end, selectedText })
  }

  function saveHighlight() {
    if (!activePassage || !pendingSelection) return
    const overlaps = annotations.some((annotation) => pendingSelection.start < annotation.end && pendingSelection.end > annotation.start)
    if (overlaps) { setError('This selection overlaps an existing highlight. Remove it or select a different passage span.'); return }
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${pendingSelection.start}`
    setAnnotations((current) => [...current, { id, passageId: activePassage.id, contentVersion: activePassage.content_version, ...pendingSelection, color, note: note.trim() }])
    setPendingSelection(null)
    setNote('')
    setError('')
    window.getSelection()?.removeAllRanges()
  }

  function removeHighlight(id: string) {
    setAnnotations((current) => current.filter((annotation) => annotation.id !== id))
    setSelectedAnnotationId(null)
  }

  function startNewTest() {
    setResult(null)
    setAnswers({})
    setMarkedForReview(new Set())
    setActiveIndex(0)
    setElapsed(0)
    setError('')
  }

  async function submit() {
    setError('')
    if (mode === 'mock' && timeEnded) { setError('The Reading mock time limit has ended.'); return }
    setIsSubmitting(true)
    try { setResult(await gradeReadingTest(answers, elapsed, mode)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to grade the Reading test') } finally { setIsSubmitting(false) }
  }

  const time = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`
  const selectedAnnotation = annotations.find((annotation) => annotation.id === selectedAnnotationId) ?? null

  return (
    <PageFrame maxWidth="max-w-[1600px]">
      <PageHeader
        eyebrow="Reading workspace"
        title="Read for evidence."
        description="Read on the left, answer on the right, and save versioned highlights or notes without exposing the protected answer key."
        actions={<div className="flex flex-wrap items-center gap-3"><span className={`rounded-lg px-4 py-2.5 font-mono text-sm font-bold text-white ${timeEnded ? 'bg-rose-700' : 'bg-[var(--shell-ink)]'}`} aria-label="Reading timer">{time}</span><Link to="/reading/drill" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] hover:bg-[var(--shell-hover)]">Read-aloud drill</Link></div>}
      />

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
      {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading the protected Reading test...</StatusMessage></div>}
      {!isLoading && !test && !error && <div className="mt-8"><EmptyState title="Reading content is unavailable" description="The Reading test could not be loaded from the configured service." /></div>}

      {test && activePassage && !result && <>
        <section className="mt-8 flex flex-wrap items-center gap-3" aria-label="Reading test controls"><div className="flex rounded-lg bg-[var(--shell-control)] p-1"><button type="button" aria-pressed={mode === 'practice'} onClick={() => setMode('practice')} className={`min-h-10 rounded-md px-4 py-2 text-sm font-bold ${mode === 'practice' ? 'bg-[var(--shell-surface)] text-[var(--shell-ink)] shadow-sm' : 'text-[var(--shell-muted)]'}`}>Practice</button><button type="button" aria-pressed={mode === 'mock'} onClick={() => setMode('mock')} className={`min-h-10 rounded-md px-4 py-2 text-sm font-bold ${mode === 'mock' ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)] shadow-sm' : 'text-[var(--shell-muted)]'}`}>Mock</button></div><p className="text-sm font-semibold text-[var(--shell-muted)]">{answered}/{test.total_questions} answered</p><p className="text-sm text-[var(--shell-muted)]">{markedForReview.size} marked for review</p><p className="text-sm text-[var(--shell-muted)]">{mode === 'practice' ? 'Practice feedback available' : 'One-hour mock limit'}</p></section>
        <div className="mt-6 flex flex-wrap gap-2" aria-label="Passage navigation">{test.passages.map((passage, index) => <button key={passage.id} type="button" aria-pressed={activeIndex === index} onClick={() => setActiveIndex(index)} className={`min-h-10 rounded-lg px-4 py-2 text-sm font-bold ${activeIndex === index ? 'bg-amber-600 text-white' : 'border border-[var(--shell-line)] bg-[var(--shell-surface)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>Passage {index + 1}</button>)}</div>

        <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <Panel className="p-6 sm:p-8">
            <p className="text-sm font-semibold text-amber-700">{activePassage.topic} · {activePassage.difficulty}</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">{activePassage.title}</h2><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">Select text below to create a versioned highlight or note. This annotation is tied to {activePassage.content_version}.</p>
            <div ref={passageTextRef} onMouseUp={handleSelection} className="mt-6 whitespace-pre-line text-base leading-8 text-[var(--shell-ink)]">{renderAnnotatedText(activePassage.passage, annotations, setSelectedAnnotationId)}</div>
            {pendingSelection && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-semibold text-amber-800">Selected text</p><p className="mt-2 text-sm leading-6 text-amber-950">“{pendingSelection.selectedText}”</p><div className="mt-4 flex flex-wrap items-center gap-2">{(['yellow', 'blue', 'green', 'pink'] as HighlightColor[]).map((item) => <button key={item} type="button" onClick={() => setColor(item)} className={`h-8 w-8 rounded-full border-2 ${colorStyles[item]} ${color === item ? 'border-slate-950' : 'border-white'}`} aria-label={`Use ${item} highlight`} aria-pressed={color === item} />)}<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional note" aria-label="Optional highlight note" className="min-h-10 min-w-40 flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500" /><PrimaryButton type="button" onClick={saveHighlight}>Save highlight</PrimaryButton><SecondaryButton type="button" onClick={() => setPendingSelection(null)}>Cancel</SecondaryButton></div></div>}
            {annotations.length > 0 && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-sm font-semibold text-[var(--shell-muted)]">Saved annotations</p><div className="mt-3 space-y-2">{annotations.map((annotation) => <div key={annotation.id} className={`flex items-start justify-between gap-3 rounded-xl p-3 ${colorStyles[annotation.color]}`}><button type="button" onClick={() => setSelectedAnnotationId(annotation.id)} className="text-left text-sm leading-6 text-slate-700"><span className="font-bold">{annotation.selectedText}</span>{annotation.note && <span className="mt-1 block opacity-75">{annotation.note}</span>}</button><button type="button" onClick={() => removeHighlight(annotation.id)} className="min-h-9 px-2 text-xs font-bold text-slate-700 underline">Remove</button></div>)}</div></div>}
            {selectedAnnotation && <p className="mt-4 text-sm text-[var(--shell-muted)]">Selected annotation: {selectedAnnotation.note || selectedAnnotation.selectedText}</p>}
          </Panel>

          <Panel className="p-6 sm:p-8">
            <div className="flex items-end justify-between gap-3"><div><p className="text-sm font-semibold text-amber-700">Questions</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Answer with evidence</h2></div><span className="text-sm text-[var(--shell-muted)]">{visibleQuestions.length} in passage</span></div>
            <div className="mt-6 space-y-7">{visibleQuestions.map((question, index) => <fieldset key={question.id}><div className="flex items-start justify-between gap-3"><legend className="text-sm font-bold leading-6 text-[var(--shell-ink)]">{index + 1}. {question.prompt}</legend><button type="button" aria-pressed={markedForReview.has(question.id)} onClick={() => setMarkedForReview((current) => { const next = new Set(current); if (next.has(question.id)) next.delete(question.id); else next.add(question.id); return next })} className={`shrink-0 text-xs font-bold underline ${markedForReview.has(question.id) ? 'text-amber-700' : 'text-[var(--shell-muted)]'}`}>{markedForReview.has(question.id) ? 'Marked' : 'Mark'}</button></div>{question.options.length ? <div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold transition ${answers[question.id] === option ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div> : <input className="mt-3 min-h-11 w-full rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm text-[var(--shell-ink)] outline-none focus:border-amber-500 focus:bg-[var(--shell-surface)]" value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder={question.word_limit ? `Up to ${question.word_limit} word${question.word_limit === 1 ? '' : 's'}` : 'Your answer'} aria-label={`Answer to question ${index + 1}`} />}</fieldset>)}</div>
            <div className="mt-8 flex flex-wrap gap-3"><SecondaryButton type="button" disabled={isSubmitting || timeEnded} onClick={() => setActiveIndex((current) => Math.min(current + 1, (test?.passages.length ?? 1) - 1))}>Next passage</SecondaryButton>{activeIndex === test.passages.length - 1 && <PrimaryButton type="button" disabled={isSubmitting || timeEnded} onClick={() => void submit()}>{isSubmitting ? 'Grading test...' : 'Submit Reading test'}</PrimaryButton>}</div>
          </Panel>
        </div>
      </>}

      {result && <ReadingResult result={result} onNewTest={startNewTest} />}
    </PageFrame>
  )
}
