import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getReadingTest, gradeReadingTest } from '../services/api'
import type { ReadingPassage, ReadingTest, ReadingTestGrade } from '../types/api'

type HighlightColor = 'yellow' | 'blue' | 'green' | 'pink'
type ReadingAnnotation = { id: string; passageId: string; contentVersion: string; start: number; end: number; selectedText: string; color: HighlightColor; note: string }
type PendingSelection = { start: number; end: number; selectedText: string }

const colorStyles: Record<HighlightColor, string> = { yellow: 'bg-yellow-200', blue: 'bg-sky-200', green: 'bg-emerald-200', pink: 'bg-pink-200' }
const annotationKey = (passage: ReadingPassage) => `ielts_coach_reading_annotations:${passage.id}:${passage.content_version}`
const wordCount = (value: string) => value.trim() ? value.trim().split(/\s+/).length : 0

function loadAnnotations(passage: ReadingPassage): ReadingAnnotation[] {
  try {
    const raw = localStorage.getItem(annotationKey(passage))
    if (!raw) return []
    const parsed = JSON.parse(raw) as ReadingAnnotation[]
    return parsed.filter((item) => item.passageId === passage.id && item.contentVersion === passage.content_version && item.start >= 0 && item.end > item.start && item.end <= passage.passage.length)
  } catch { return [] }
}

function textOffset(root: Node, node: Node, offset: number): number {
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

function ResultSummary({ result, onNewTest }: { result: ReadingTestGrade; onNewTest: () => void }) {
  return <section className="mt-8 rounded-3xl bg-amber-50 p-7"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Reading practice result</p><p className="mt-2 text-5xl font-extrabold text-slate-950">{result.estimated_band.toFixed(1)}</p><p className="mt-2 text-sm font-semibold text-slate-700">{result.correct_answers}/{result.total_questions} correct · {result.percentage}%</p><div className="mt-6 grid gap-3 md:grid-cols-2">{result.results.map((item) => <article key={item.question_id} className="rounded-xl bg-white p-4 text-sm leading-6 text-slate-600"><span className={item.correct ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>{item.correct ? 'Correct' : 'Review'}</span><p className="mt-1">{item.explanation}</p><p className="mt-1 text-xs text-slate-500">Evidence: {item.evidence}</p></article>)}</div><button onClick={onNewTest} className="mt-6 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Start new Reading test</button></section>
}

export function ReadingWorkspacePage() {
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
  const [isSubmitting, setIsSubmitting] = useState(false)
  const passageTextRef = useRef<HTMLDivElement | null>(null)
  const activePassage = test?.passages[activeIndex] ?? null
  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const visibleQuestions = activePassage?.questions ?? []
  const isTimeLimited = mode === 'mock'
  const timeEnded = isTimeLimited && elapsed >= 3600

  useEffect(() => {
    setTest(null)
    setResult(null)
    setAnswers({})
    setMarkedForReview(new Set())
    setElapsed(0)
    setError('')
    getReadingTest(mode).then(setTest).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load the Reading test'))
  }, [mode])

  useEffect(() => {
    if (!activePassage) { setAnnotations([]); return }
    setAnnotations(loadAnnotations(activePassage))
    setSelectedAnnotationId(null)
    setPendingSelection(null)
    setNote('')
  }, [activePassage])

  useEffect(() => {
    if (!activePassage) return
    const timer = window.setTimeout(() => localStorage.setItem(annotationKey(activePassage), JSON.stringify(annotations)), 250)
    return () => window.clearTimeout(timer)
  }, [activePassage, annotations])

  useEffect(() => {
    if (result) return undefined
    const timer = window.setInterval(() => setElapsed((current) => isTimeLimited ? Math.min(current + 1, 3600) : current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [result, isTimeLimited])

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
    if (overlaps) { setError('This selection overlaps an existing highlight. Remove or select a different passage span.'); return }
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
    if (isTimeLimited && elapsed > 3600) { setError('The Reading mock time limit has ended.'); return }
    setIsSubmitting(true)
    try { setResult(await gradeReadingTest(answers, elapsed, mode)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to grade the Reading test') } finally { setIsSubmitting(false) }
  }

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')
  const selectedAnnotation = annotations.find((annotation) => annotation.id === selectedAnnotationId) ?? null

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className={`rounded-full px-4 py-2 font-mono text-sm font-bold text-white ${timeEnded ? 'bg-rose-700' : 'bg-slate-950'}`}>{minutes}:{seconds}</span><Link to="/reading/drill" className="text-sm font-bold text-slate-500">Read-aloud drill</Link></div></div></header><main className="mx-auto max-w-[1500px] px-5 py-8 sm:px-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-600">Reading workspace</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Read for evidence.</h1><p className="mt-3 max-w-3xl text-base leading-7 text-slate-500">Select passage text to save versioned highlights and notes. Answer keys stay on the server; grading remains deterministic and separate from annotations.</p></div><div className="flex gap-2"><button onClick={() => setMode('practice')} className={`rounded-full px-4 py-2.5 text-sm font-bold ${mode === 'practice' ? 'bg-amber-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Practice</button><button onClick={() => setMode('mock')} className={`rounded-full px-4 py-2.5 text-sm font-bold ${mode === 'mock' ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Mock</button></div></div>{error && <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}{test && activePassage && !result && <><div className="mt-7 flex flex-wrap items-center gap-3"><p className="text-sm font-semibold text-slate-500">{answered}/{test.total_questions} answered</p>{test.passages.map((passage, index) => <button key={passage.id} onClick={() => setActiveIndex(index)} className={`rounded-full px-4 py-2 text-xs font-bold ${activeIndex === index ? 'bg-amber-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Passage {index + 1}</button>)}<span className="text-xs text-slate-400">{markedForReview.size} marked for review</span></div><div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]"><section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">{activePassage.topic} · {activePassage.difficulty}</p><h2 className="mt-3 text-2xl font-bold text-slate-950">{activePassage.title}</h2><p className="mt-2 text-xs text-slate-400">Select text below to highlight or annotate it. This annotation is tied to {activePassage.content_version}.</p><div ref={passageTextRef} onMouseUp={handleSelection} className="mt-6 whitespace-pre-line text-base leading-8 text-slate-700">{renderAnnotatedText(activePassage.passage, annotations, setSelectedAnnotationId)}</div>{pendingSelection && <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Selected text</p><p className="mt-2 text-sm leading-6 text-amber-950">“{pendingSelection.selectedText}”</p><div className="mt-3 flex flex-wrap items-center gap-2">{(['yellow', 'blue', 'green', 'pink'] as HighlightColor[]).map((item) => <button key={item} onClick={() => setColor(item)} className={`h-7 w-7 rounded-full border-2 ${colorStyles[item]} ${color === item ? 'border-slate-950' : 'border-white'}`} aria-label={`Use ${item} highlight`} />)}<input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional note" className="min-w-40 flex-1 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm outline-none" /><button onClick={saveHighlight} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">Save highlight</button><button onClick={() => setPendingSelection(null)} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900">Cancel</button></div></div>}{annotations.length > 0 && <div className="mt-6 border-t border-slate-100 pt-5"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Saved annotations</p><div className="mt-3 space-y-2">{annotations.map((annotation) => <div key={annotation.id} className={`flex items-start justify-between gap-3 rounded-xl p-3 ${colorStyles[annotation.color]}`}><button onClick={() => setSelectedAnnotationId(annotation.id)} className="text-left text-xs leading-5 text-slate-700"><span className="font-bold">{annotation.selectedText}</span>{annotation.note && <span className="block mt-1 opacity-75">{annotation.note}</span>}</button><button onClick={() => removeHighlight(annotation.id)} className="text-[11px] font-bold text-slate-600">Remove</button></div>)}</div></div>}{selectedAnnotation && <p className="mt-4 text-xs text-slate-500">Selected annotation: {selectedAnnotation.note || selectedAnnotation.selectedText}</p>}</section><section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">Questions</p><p className="mt-2 text-sm font-bold text-slate-500">{activePassage.questions.length} questions in this passage</p></div><span className="text-xs text-slate-400">{mode === 'practice' ? 'Practice feedback' : 'No hints'}</span></div><div className="mt-6 space-y-7">{visibleQuestions.map((question, index) => <fieldset key={question.id}><div className="flex items-start justify-between gap-3"><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. {question.prompt}</legend><button onClick={() => setMarkedForReview((current) => { const next = new Set(current); if (next.has(question.id)) next.delete(question.id); else next.add(question.id); return next })} className={`shrink-0 text-[11px] font-bold ${markedForReview.has(question.id) ? 'text-amber-700' : 'text-slate-400'}`}>{markedForReview.has(question.id) ? 'Marked' : 'Mark'}</button></div>{question.options.length ? <div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-semibold ${answers[question.id] === option ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-500'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div> : <input className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-amber-500 focus:bg-white" value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder={question.word_limit ? `Up to ${question.word_limit} word${question.word_limit === 1 ? '' : 's'}` : 'Your answer'} />}</fieldset>)}</div><div className="mt-8 flex flex-wrap gap-3"><button disabled={isSubmitting || timeEnded} onClick={() => setActiveIndex((current) => Math.min(current + 1, (test?.passages.length ?? 1) - 1))} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 disabled:opacity-50">Next passage</button>{activeIndex === (test.passages.length - 1) && <button disabled={isSubmitting || timeEnded} onClick={() => void submit()} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{isSubmitting ? 'Grading test...' : 'Submit Reading test'}</button>}</div></section></div></>}{result && <ResultSummary result={result} onNewTest={startNewTest} />}</main></div>
}
