import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { getReadingTest, gradeReadingTest } from '../services/api'
import type { ReadingAnswerResult, ReadingPassage, ReadingTest, ReadingTestGrade } from '../types/api'

type Track = 'academic' | 'general_training'
type Mode = 'practice' | 'mock'
type Annotation = { id: string; start: number; end: number; text: string; note: string }

const annotationKey = (passage: ReadingPassage) => `ielts_coach_reading_annotations:${passage.id}:${passage.content_version}`

function loadAnnotations(passage: ReadingPassage): Annotation[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(annotationKey(passage)) ?? '[]') as Annotation[]
    return parsed.filter((item) => item.start >= 0 && item.end > item.start && item.end <= passage.passage.length)
  } catch {
    return []
  }
}

function renderPassage(text: string, annotations: Annotation[], evidence: { start: number; end: number } | null, search: string): ReactNode[] {
  const marks = [...annotations.map((item) => ({ start: item.start, end: item.end, className: 'bg-amber-200', label: item.note || 'Saved highlight' })), ...(evidence ? [{ start: evidence.start, end: evidence.end, className: 'bg-sky-200 underline decoration-sky-700 decoration-2 underline-offset-4', label: 'Answer evidence' }] : [])]
    .filter((item) => item.start >= 0 && item.end > item.start)
    .sort((a, b) => a.start - b.start)
  const output: ReactNode[] = []
  let cursor = 0
  marks.forEach((mark, index) => {
    if (mark.start < cursor || mark.start >= text.length) return
    if (mark.start > cursor) output.push(<span key={`plain-${index}`}>{text.slice(cursor, mark.start)}</span>)
    output.push(<mark key={`mark-${index}`} className={`rounded px-0.5 ${mark.className}`} title={mark.label}>{text.slice(mark.start, mark.end)}</mark>)
    cursor = Math.min(text.length, mark.end)
  })
  if (cursor < text.length) output.push(<span key="plain-tail">{text.slice(cursor)}</span>)
  if (!marks.length && search.trim()) {
    const found = text.toLocaleLowerCase().indexOf(search.trim().toLocaleLowerCase())
    if (found >= 0) return [<span key="before">{text.slice(0, found)}</span>, <mark key="search" className="rounded bg-lime-200">{text.slice(found, found + search.trim().length)}</mark>, <span key="after">{text.slice(found + search.trim().length)}</span>]
  }
  return output
}

function ResultPanel({ result, onEvidence, onRetry, onNext }: { result: ReadingTestGrade; onEvidence: (item: ReadingAnswerResult) => void; onRetry: () => void; onNext: () => void }) {
  const unanswered = result.results.filter((item) => !item.selected_answer).length
  const incorrect = result.results.length - result.correct_answers - unanswered
  return <Panel className="mt-8 p-6 sm:p-8" aria-label="Reading results">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Reading result · {result.track === 'general_training' ? 'General Training' : 'Academic'}</p><h2 className="mt-2 text-3xl font-extrabold tracking-[-0.05em] text-[var(--shell-ink)]">{result.mode === 'mock' ? `Estimated band ${result.estimated_band?.toFixed(1) ?? '—'}` : `${result.correct_answers}/${result.total_questions} correct`}</h2></div><p className="text-sm font-bold text-[var(--shell-muted)]">{result.percentage}% accuracy · {incorrect} incorrect · {unanswered} unanswered</p></div>
    <p className="mt-4 text-sm leading-6 text-[var(--shell-muted)]">Raw score {result.correct_answers}/{result.total_questions} · {result.scoring_method ?? 'answer-key conversion'} · {result.mode === 'mock' && result.estimated_band != null ? 'band estimate available' : 'accuracy feedback only'}. This is deterministic Reading evidence, not an official IELTS result.</p>
    <div className="mt-6 grid gap-3 md:grid-cols-2">{result.results.map((item) => <article key={item.question_id} className={`rounded-xl border p-4 ${item.correct ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}><div className="flex items-center justify-between gap-3"><span className={`text-sm font-bold ${item.correct ? 'text-emerald-800' : 'text-rose-800'}`}>{item.correct ? 'Correct' : item.selected_answer ? 'Review this answer' : 'Unanswered'}</span><button type="button" className="text-xs font-bold text-[var(--shell-action)] underline" onClick={() => onEvidence(item)}>View evidence</button></div><p className="mt-2 text-sm leading-6 text-slate-700">{item.explanation}</p><p className="mt-2 text-xs leading-5 text-slate-600">Your answer: {item.selected_answer || '—'} · Correct answer: {item.correct_answer}</p></article>)}</div>
    <div className="mt-6 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={onRetry}>Retry this passage</SecondaryButton><PrimaryButton type="button" onClick={onNext}>Start next practice</PrimaryButton></div>
  </Panel>
}

export function AdvancedReadingWorkspacePage() {
  const [track, setTrack] = useState<Track>('academic')
  const [mode, setMode] = useState<Mode>('practice')
  const [test, setTest] = useState<ReadingTest | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [flags, setFlags] = useState<Set<string>>(new Set())
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [selection, setSelection] = useState<{ start: number; end: number; text: string } | null>(null)
  const [note, setNote] = useState('')
  const [search, setSearch] = useState('')
  const [fontSize, setFontSize] = useState(100)
  const [evidence, setEvidence] = useState<{ start: number; end: number } | null>(null)
  const [dictionaryWord, setDictionaryWord] = useState('')
  const [result, setResult] = useState<ReadingTestGrade | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const passageRef = useRef<HTMLDivElement | null>(null)
  const activePassage = test?.passages[activeIndex] ?? null
  const activeQuestion = activePassage?.questions[questionIndex] ?? null
  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const timeEnded = mode === 'mock' && elapsed >= 3600
  const time = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  useEffect(() => {
    setIsLoading(true); setTest(null); setResult(null); setAnswers({}); setFlags(new Set()); setActiveIndex(0); setQuestionIndex(0); setElapsed(0); setError('')
    getReadingTest(mode, track).then(setTest).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load the Reading test')).finally(() => setIsLoading(false))
  }, [mode, track])

  useEffect(() => {
    if (!activePassage) { setAnnotations([]); return }
    setAnnotations(loadAnnotations(activePassage)); setSelection(null); setEvidence(null)
  }, [activePassage])

  useEffect(() => {
    if (!activePassage) return undefined
    const timer = window.setTimeout(() => { try { localStorage.setItem(annotationKey(activePassage), JSON.stringify(annotations)) } catch { /* local annotation remains usable */ } }, 200)
    return () => window.clearTimeout(timer)
  }, [activePassage, annotations])

  useEffect(() => {
    if (result) return undefined
    const timer = window.setInterval(() => setElapsed((current) => mode === 'mock' ? Math.min(3600, current + 1) : current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [result, mode])

  function selectPassage(index: number) { setActiveIndex(index); setQuestionIndex(0); setEvidence(null) }
  function selectQuestion(index: number) { setQuestionIndex(index); document.getElementById(`reading-question-${index}`)?.focus() }
  function handleSelection() {
    const root = passageRef.current; const selected = window.getSelection()
    if (!root || !selected || selected.rangeCount === 0 || !selected.toString().trim()) return
    const range = selected.getRangeAt(0); if (!root.contains(range.commonAncestorContainer)) return
    const measure = document.createRange(); measure.selectNodeContents(root); measure.setEnd(range.startContainer, range.startOffset); const start = measure.toString().length
    measure.selectNodeContents(root); measure.setEnd(range.endContainer, range.endOffset); const end = measure.toString().length
    if (end > start) setSelection({ start, end, text: selected.toString() })
  }
  function saveSelection() {
    if (!activePassage || !selection) return
    setAnnotations((current) => [...current, { id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`, start: selection.start, end: selection.end, text: selection.text, note: note.trim() }])
    setSelection(null); setNote(''); window.getSelection()?.removeAllRanges()
  }
  async function submit() {
    if (timeEnded) { setError('The 60-minute Reading mock has ended. Submit is no longer available.'); return }
    setError(''); setIsSubmitting(true)
    try { setResult(await gradeReadingTest(answers, elapsed, mode, track)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to grade the Reading test') } finally { setIsSubmitting(false) }
  }
  function showEvidence(item: ReadingAnswerResult) {
    const passageIndex = test?.passages.findIndex((passage) => passage.questions.some((question) => question.id === item.question_id)) ?? -1
    if (passageIndex >= 0) { setActiveIndex(passageIndex); setQuestionIndex(test?.passages[passageIndex].questions.findIndex((question) => question.id === item.question_id) ?? 0) }
    const start = item.evidence_start ?? test?.passages[passageIndex]?.passage.toLocaleLowerCase().indexOf(item.evidence.toLocaleLowerCase()) ?? -1
    if (start >= 0) setEvidence({ start, end: start + item.evidence.length })
    window.setTimeout(() => passageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }
  function resetPractice(index: number) { setResult(null); setAnswers({}); setFlags(new Set()); setElapsed(0); setActiveIndex(index); setQuestionIndex(0); setError('') }
  function startAgain() { resetPractice(activeIndex) }
  function startNext() {
    if (!test || activeIndex >= test.passages.length - 1) { setError('All passages in this Reading set have been practised. Choose a deliberate retry or change the track.'); return }
    resetPractice(activeIndex + 1)
  }

  return <PageFrame maxWidth="max-w-[1600px]" className="reading-workspace-page">
    <PageHeader eyebrow="Reading workspace" title="Read for evidence." description="Choose a mode, keep the passage in view, and make every answer traceable to the text." actions={<div className="flex flex-wrap items-center gap-2"><span className={`rounded-lg px-4 py-2.5 font-mono text-sm font-bold text-white ${timeEnded ? 'bg-rose-700' : 'bg-[var(--shell-ink)]'}`} aria-label="Reading timer">{time}</span><Link to="/reading/drill" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] hover:bg-[var(--shell-hover)]">Open read-aloud coach</Link></div>} />
     {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
     <CollapsibleOptionPanel title="Reading setup" summary={`${mode === 'mock' ? 'Timed mock' : 'Comprehension practice'} · ${track === 'academic' ? 'Academic' : 'General Training'}`} className="reading-compact-options">
       <div className="grid gap-2 sm:grid-cols-2"><button type="button" onClick={() => setMode('practice')} aria-pressed={mode === 'practice'} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'practice' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Comprehension practice</button><button type="button" onClick={() => setMode('mock')} aria-pressed={mode === 'mock'} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'mock' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Timed Reading mock</button><button type="button" onClick={() => setTrack('academic')} aria-pressed={track === 'academic'} className={`rounded-lg px-3 py-2 text-xs font-bold ${track === 'academic' ? 'bg-amber-100 text-amber-900' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Academic</button><button type="button" onClick={() => setTrack('general_training')} aria-pressed={track === 'general_training'} className={`rounded-lg px-3 py-2 text-xs font-bold ${track === 'general_training' ? 'bg-amber-100 text-amber-900' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>General Training</button></div>
     </CollapsibleOptionPanel>
    <section className="mt-8 flex flex-wrap items-center justify-between gap-4" aria-label="Reading modes"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setMode('practice')} aria-pressed={mode === 'practice'} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${mode === 'practice' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Comprehension practice</button><Link to="/reading/drill" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold text-[var(--shell-muted)]">Read-aloud coach</Link><button type="button" onClick={() => setMode('mock')} aria-pressed={mode === 'mock'} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${mode === 'mock' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Timed Reading mock</button></div><div className="flex gap-2"><button type="button" onClick={() => setTrack('academic')} aria-pressed={track === 'academic'} className={`rounded-full px-3 py-2 text-xs font-bold ${track === 'academic' ? 'bg-amber-100 text-amber-900' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Academic</button><button type="button" onClick={() => setTrack('general_training')} aria-pressed={track === 'general_training'} className={`rounded-full px-3 py-2 text-xs font-bold ${track === 'general_training' ? 'bg-amber-100 text-amber-900' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>General Training</button></div></section>
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading the protected Reading test…</StatusMessage></div>}
    {!isLoading && !test && !error && <div className="mt-8"><EmptyState title="Reading content is unavailable" description="The Reading test could not be loaded from the configured service." /></div>}
     {test && activePassage && !result && <>
       <CollapsibleOptionPanel title="Passage selection" summary={`${activePassage.title} · ${answered}/${test.total_questions} answered`} className="reading-passage-options">
         <div className="space-y-1">{test.passages.map((passage, index) => <button key={passage.id} type="button" aria-pressed={activeIndex === index} onClick={() => selectPassage(index)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-bold ${activeIndex === index ? 'bg-amber-600 text-white' : 'text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><span>Passage {index + 1}</span><span>{passage.questions.length} questions</span></button>)}</div>
       </CollapsibleOptionPanel>
      <section className="mt-6 flex flex-wrap items-center gap-3" aria-label="Passage navigation"><p className="mr-2 text-sm font-bold text-[var(--shell-muted)]">{answered}/{test.total_questions} answered · {flags.size} marked</p>{test.passages.map((passage, index) => <button key={passage.id} type="button" aria-pressed={activeIndex === index} onClick={() => selectPassage(index)} className={`min-h-10 rounded-lg px-3 py-2 text-xs font-bold ${activeIndex === index ? 'bg-amber-600 text-white' : 'border border-[var(--shell-line)] bg-[var(--shell-surface)] text-[var(--shell-muted)]'}`}>Passage {index + 1}</button>)}</section>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Panel className="flex min-h-[40rem] min-w-0 flex-col overflow-hidden p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-amber-700">{activePassage.category} · {activePassage.difficulty}</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">{activePassage.title}</h2><p className="mt-2 text-xs text-[var(--shell-muted)]">{activePassage.source} · {activePassage.license}</p></div><div className="flex flex-wrap gap-2"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search passage" aria-label="Search within passage" className="min-h-10 w-36 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm text-[var(--shell-ink)]" /><button type="button" onClick={() => setFontSize((current) => Math.max(85, current - 10))} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold" aria-label="Decrease passage font size">A−</button><button type="button" onClick={() => setFontSize((current) => Math.min(125, current + 10))} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold" aria-label="Increase passage font size">A+</button></div></div><div ref={passageRef} onMouseUp={handleSelection} className="mt-6 min-h-0 flex-1 overflow-y-auto whitespace-pre-line leading-8 text-[var(--shell-ink)]" style={{ fontSize: `${fontSize}%` }}>{renderPassage(activePassage.passage, annotations, evidence, search)}</div>{selection && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-sm font-bold text-amber-900">Save this passage note</p><p className="mt-1 text-sm text-amber-950">“{selection.text}”</p><div className="mt-3 flex flex-wrap gap-2"><input value={note} onChange={(event) => setNote(event.target.value)} aria-label="Passage note" placeholder="Optional note" className="min-h-10 min-w-48 flex-1 rounded-lg border border-amber-200 bg-white px-3 text-sm" /><PrimaryButton type="button" onClick={saveSelection}>Save highlight</PrimaryButton><SecondaryButton type="button" onClick={() => setDictionaryWord(selection.text)}>Dictionary lookup</SecondaryButton><SecondaryButton type="button" onClick={() => setSelection(null)}>Cancel</SecondaryButton></div></div>}{dictionaryWord && <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4"><p className="text-sm font-bold text-sky-950">Dictionary: {dictionaryWord}</p><p className="mt-1 text-xs leading-5 text-sky-900">No reviewed dictionary/Urdu/IPA source is configured in this build. Definitions and pronunciation symbols are intentionally not invented.</p><button type="button" className="mt-2 text-xs font-bold text-sky-900 underline" onClick={() => setDictionaryWord('')}>Close lookup</button></div>}{annotations.length > 0 && <p className="mt-4 text-xs text-[var(--shell-muted)]">{annotations.length} personal highlight{annotations.length === 1 ? '' : 's'} saved for this passage.</p>}</Panel>
        <Panel className="flex min-h-[40rem] min-w-0 flex-col overflow-hidden p-6 sm:p-8"><div className="flex items-end justify-between gap-3"><div><p className="text-sm font-semibold text-amber-700">{mode === 'mock' ? 'Strict mock' : 'Practice questions'}</p><h2 className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Answer with evidence</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">{activePassage.questions.length} in passage</span></div><div className="mt-5 flex flex-wrap gap-2" aria-label="Question navigation">{activePassage.questions.map((question, index) => <button key={question.id} type="button" onClick={() => selectQuestion(index)} aria-label={`Question ${index + 1}`} aria-current={questionIndex === index ? 'step' : undefined} className={`min-h-9 min-w-9 rounded-full px-2 text-xs font-bold ${questionIndex === index ? 'bg-amber-600 text-white' : answers[question.id] ? 'bg-emerald-100 text-emerald-800' : flags.has(question.id) ? 'bg-sky-100 text-sky-800' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{index + 1}</button>)}</div>{activeQuestion && <fieldset id={`reading-question-${questionIndex}`} tabIndex={-1} className="mt-8"><legend className="text-base font-bold leading-7 text-[var(--shell-ink)]">{questionIndex + 1}. {activeQuestion.prompt}</legend>{activeQuestion.options.length ? <div className="mt-4 grid gap-2">{activeQuestion.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold ${answers[activeQuestion.id] === option ? 'border-amber-500 bg-amber-50 text-amber-900' : 'border-[var(--shell-line)] text-[var(--shell-muted)]'}`}><input className="sr-only" type="radio" name={activeQuestion.id} value={option} checked={answers[activeQuestion.id] === option} onChange={() => setAnswers((current) => ({ ...current, [activeQuestion.id]: option }))} />{option}</label>)}</div> : <input aria-label={`Answer to question ${questionIndex + 1}`} value={answers[activeQuestion.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [activeQuestion.id]: event.target.value }))} placeholder={activeQuestion.word_limit ? `Up to ${activeQuestion.word_limit} word${activeQuestion.word_limit === 1 ? '' : 's'}` : 'Your answer'} className="mt-4 min-h-11 w-full rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm text-[var(--shell-ink)]" />}</fieldset>}{activeQuestion && <div className="mt-6 flex flex-wrap gap-2"><SecondaryButton type="button" disabled={questionIndex === 0} onClick={() => selectQuestion(questionIndex - 1)}>Previous</SecondaryButton><SecondaryButton type="button" disabled={questionIndex === activePassage.questions.length - 1} onClick={() => selectQuestion(questionIndex + 1)}>Next</SecondaryButton><button type="button" onClick={() => setFlags((current) => { const next = new Set(current); next.has(activeQuestion.id) ? next.delete(activeQuestion.id) : next.add(activeQuestion.id); return next })} className="min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold text-[var(--shell-action)] underline">{flags.has(activeQuestion.id) ? 'Unmark review' : 'Flag for review'}</button></div>}<div className="mt-auto border-t border-[var(--shell-line)] pt-6"><p className="text-xs leading-5 text-[var(--shell-muted)]">{mode === 'mock' ? 'Dictionary and coaching hints are disabled in strict mock mode.' : 'Answers are saved in this session. Use the passage evidence before submitting.'}</p><PrimaryButton type="button" className="mt-4 w-full" disabled={isSubmitting || timeEnded} onClick={() => void submit()}>{isSubmitting ? 'Grading test…' : 'Submit Reading test'}</PrimaryButton></div></Panel>
      </div>
    </>}
    {result && <ResultPanel result={result} onEvidence={showEvidence} onRetry={startAgain} onNext={startNext} />}
  </PageFrame>
}
