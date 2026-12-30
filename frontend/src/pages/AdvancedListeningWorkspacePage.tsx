import { useEffect, useMemo, useRef, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, ProgressBar, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { getListeningHistory, getListeningMistakes, getListeningTest, getListeningTests, getListeningTestPlaybackText, gradeListeningTest } from '../services/api'
import { speakSyntheticText } from '../services/speechPlayback'
import type { ListeningAdvancedGrade, ListeningAdvancedQuestion, ListeningAdvancedTest, ListeningAnswerValue, ListeningHistoryItem, ListeningMistake, ListeningTestSummary } from '../types/api'
import { ListeningMockExperienceRedesignPage } from './ListeningMockExperienceRedesignPage'

function formatClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function newAttemptId(testId: string) {
  return `${testId}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function AnswerField({ question, value, onChange }: { question: ListeningAdvancedQuestion; value: ListeningAnswerValue | undefined; onChange: (value: ListeningAnswerValue) => void }) {
  if (question.options.length) {
    const multiple = question.question_type === 'multiple_answer'
    const selected = Array.isArray(value) ? value : value ? [value] : []
    return <div className="mt-3 grid gap-2 sm:grid-cols-2">{question.options.map((option) => {
      const checked = selected.includes(option)
      return <label key={option} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${checked ? 'border-[var(--shell-action)] bg-teal-50 text-teal-950' : 'border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>
        <input type={multiple ? 'checkbox' : 'radio'} name={question.id} value={option} checked={checked} onChange={() => onChange(multiple ? (checked ? selected.filter((item) => item !== option) : [...selected, option]) : option)} />
        <span>{option}</span>
      </label>
    })}</div>
  }
  return <input aria-label={`Answer ${question.number}`} value={typeof value === 'string' ? value : ''} onChange={(event) => onChange(event.target.value)} placeholder={question.word_limit ? `Up to ${question.word_limit} words` : 'Type your answer'} className="mt-3 min-h-11 w-full rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm text-[var(--shell-ink)] outline-none focus:border-[var(--shell-action)] focus:ring-2 focus:ring-teal-100" />
}

function MistakeReview({ mistakes, grade }: { mistakes: ListeningMistake[]; grade: ListeningAdvancedGrade }) {
  const reviewed = grade.results.filter((result) => !result.correct)
  return <Panel className="mt-6 p-6" aria-label="Listening mistake review">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Review the evidence</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Mistakes worth revisiting</h2></div><span className="text-sm text-[var(--shell-muted)]">{reviewed.length} item{reviewed.length === 1 ? '' : 's'}</span></div>
    <div className="mt-5 space-y-4">{reviewed.map((item) => <article key={item.question_id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><p className="font-bold text-[var(--shell-ink)]">{item.question_id}</p><span className="text-xs font-bold text-[var(--shell-muted)]">{item.question_type.replace(/_/g, ' ')}</span></div>
      <p className="mt-3 text-[var(--shell-muted)]">Your answer: <span className="font-semibold text-rose-700">{item.selected_answer ? (Array.isArray(item.selected_answer) ? item.selected_answer.join(', ') : item.selected_answer) : 'Unanswered'}</span></p>
      <p className="mt-1 text-[var(--shell-muted)]">Correct answer: <span className="font-semibold text-emerald-700">{item.correct_answer}</span></p>
      <p className="mt-3 leading-6 text-[var(--shell-muted)]">{item.explanation}</p>
      <blockquote className="mt-3 border-l-2 border-teal-500 pl-3 leading-6 text-[var(--shell-ink)]">“{item.transcript_evidence}”</blockquote>
      {!item.audio_timestamps && <p className="mt-3 text-xs font-medium text-[var(--shell-muted)]">Audio timestamps are unavailable; section playback is the available evidence.</p>}
    </article>)}</div>
    {mistakes.length > 0 && <p className="mt-4 text-xs text-[var(--shell-muted)]">Saved mistake records are private to this account and can be used by future Listening coaching tools.</p>}
  </Panel>
}

function Results({ grade, mistakes, onReset }: { grade: ListeningAdvancedGrade; mistakes: ListeningMistake[]; onReset: () => void }) {
  return <div className="mt-8" aria-label="Listening mock results">
    <Panel className="border-teal-200 bg-teal-50 p-6"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">{grade.estimated_band == null ? 'Listening accuracy' : 'Coaching estimate'} · {grade.test_title}</p><h2 className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-slate-950">{grade.correct_answers}/{grade.total_questions} correct</h2><p className="mt-2 text-sm font-semibold text-teal-900">{grade.percentage}% accuracy · {formatClock(grade.duration_seconds)}</p></div><div className="text-right"><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">{grade.estimated_band == null ? 'Band status' : 'Estimated band'}</p><p className="mt-2 text-4xl font-extrabold text-slate-950">{grade.estimated_band?.toFixed(1) ?? 'Not available'}</p></div></div><p className="mt-4 text-xs leading-5 text-teal-900">{grade.estimated_band == null ? 'Raw score and accuracy are shown. A band conversion is withheld until the complete 40-question assessment is graded.' : 'A deterministic coaching estimate for a valid 40-question mock; it is not an official IELTS score conversion.'}</p></Panel>
    <Panel className="mt-6 p-6"><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-bold uppercase text-emerald-700">Correct</p><p className="mt-1 text-2xl font-extrabold text-emerald-950">{grade.correct_answers}</p></div><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs font-bold uppercase text-rose-700">Incorrect</p><p className="mt-1 text-2xl font-extrabold text-rose-950">{grade.incorrect_answers}</p></div><div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-bold uppercase text-amber-700">Unanswered</p><p className="mt-1 text-2xl font-extrabold text-amber-950">{grade.unanswered_questions}</p></div></div><div className="mt-6 grid gap-3 sm:grid-cols-2">{grade.section_performance.map((section) => <div key={section.section_id} className="rounded-xl border border-[var(--shell-line)] p-4"><div className="flex justify-between gap-3 text-sm font-bold"><span>Section {section.section_number}</span><span>{section.correct_answers}/{section.total_questions}</span></div><ProgressBar value={section.percentage} label={`Section ${section.section_number} performance`} /></div>)}</div></Panel>
    <Panel className="mt-6 p-6"><h2 className="text-xl font-bold text-[var(--shell-ink)]">Listening transcript</h2><p className="mt-1 text-sm text-[var(--shell-muted)]">Transcript evidence is unlocked after submission. Highlighted excerpts below are the reviewed evidence for each mistake.</p><div className="mt-4 grid gap-3 md:grid-cols-2">{Object.entries(grade.transcript_by_section).map(([sectionId, transcript]) => <details key={sectionId} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><summary className="cursor-pointer text-sm font-bold text-[var(--shell-ink)]">{sectionId}</summary><p className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">{transcript}</p></details>)}</div></Panel>
    <MistakeReview mistakes={mistakes} grade={grade} />
    <div className="mt-6 flex flex-wrap gap-3"><PrimaryButton type="button" onClick={onReset}>Choose another test</PrimaryButton><SecondaryButton type="button" onClick={() => window.location.assign('/listening/modules')}>Section practice</SecondaryButton><SecondaryButton type="button" onClick={() => window.location.assign('/dashboard')}>Return to dashboard</SecondaryButton></div>
  </div>
}

export function AdvancedListeningWorkspacePage() {
  const [summaries, setSummaries] = useState<ListeningTestSummary[]>([])
  const [activeTest, setActiveTest] = useState<ListeningAdvancedTest | null>(null)
  const [grade, setGrade] = useState<ListeningAdvancedGrade | null>(null)
  const [history, setHistory] = useState<ListeningHistoryItem[]>([])
  const [mistakes, setMistakes] = useState<ListeningMistake[]>([])
  const [answers, setAnswers] = useState<Record<string, ListeningAnswerValue>>({})
  const [sectionIndex, setSectionIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [playedSections, setPlayedSections] = useState<string[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [legacyFallback, setLegacyFallback] = useState(false)
  const speechCancelRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    getListeningTests().then((items) => {
      setSummaries(items)
      if (items[0]) void chooseTest(items[0].id)
    }).catch(() => setLegacyFallback(true)).finally(() => setIsLoading(false))
    getListeningHistory().then(setHistory).catch(() => undefined)
    getListeningMistakes().then(setMistakes).catch(() => undefined)
    return () => { speechCancelRef.current?.(); speechCancelRef.current = null }
  }, [])

  useEffect(() => {
    if (grade || legacyFallback) return undefined
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [grade, legacyFallback])

  async function chooseTest(testId: string) {
    setError('')
    try {
      const test = await getListeningTest(testId)
      speechCancelRef.current?.(); speechCancelRef.current = null; setActiveTest(test); setGrade(null); setAnswers({}); setPlayedSections([]); setSectionIndex(0); setQuestionIndex(0); setElapsed(0)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load this Listening test') }
  }

  async function playSection() {
    const section = activeTest?.sections[sectionIndex]
    if (!activeTest || !section || playedSections.includes(section.id)) return
    setError('')
    try {
      const playback = await getListeningTestPlaybackText(activeTest.id, section.id)
      setIsPlaying(true)
      const playbackHandle = speakSyntheticText(playback.text, {
        rate: 0.86,
        onStart: () => setPlayedSections((current) => [...new Set([...current, section.id])]),
      })
      speechCancelRef.current = playbackHandle.cancel
      await playbackHandle.promise
      if (speechCancelRef.current === playbackHandle.cancel) speechCancelRef.current = null
      setIsPlaying(false)
    } catch (cause) { setIsPlaying(false); setError(cause instanceof Error ? cause.message : 'Unable to play this section') }
  }

  async function submit() {
    if (!activeTest || isSubmitting || grade) return
    setError(''); setIsSubmitting(true)
    try {
      const result = await gradeListeningTest(activeTest.id, answers, elapsed, newAttemptId(activeTest.id))
      setGrade(result)
      getListeningHistory().then(setHistory).catch(() => undefined)
      getListeningMistakes().then(setMistakes).catch(() => undefined)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to grade the Listening mock') } finally { setIsSubmitting(false) }
  }

  const activeSection = activeTest?.sections[sectionIndex]
  const activeQuestion = activeSection?.questions[questionIndex]
  const overallQuestionNumber = activeTest && activeSection ? activeTest.sections.slice(0, sectionIndex).reduce((total, item) => total + item.questions.length, 0) + questionIndex + 1 : 0
  const answered = useMemo(() => Object.values(answers).filter((value) => Array.isArray(value) ? value.length > 0 : value.trim().length > 0).length, [answers])

  function selectSection(index: number) {
    if (index !== sectionIndex) {
      speechCancelRef.current?.()
      speechCancelRef.current = null
      setIsPlaying(false)
    }
    setSectionIndex(index)
    setQuestionIndex(0)
  }

  function previousQuestion() {
    if (!activeTest || !activeSection) return
    if (questionIndex > 0) setQuestionIndex((value) => value - 1)
    else if (sectionIndex > 0) {
      const previous = activeTest.sections[sectionIndex - 1]
      setSectionIndex((value) => value - 1)
      setQuestionIndex(Math.max(previous.questions.length - 1, 0))
    }
  }

  function nextQuestion() {
    if (!activeTest || !activeSection) return
    if (questionIndex < activeSection.questions.length - 1) setQuestionIndex((value) => value + 1)
    else if (sectionIndex < activeTest.sections.length - 1) {
      setSectionIndex((value) => value + 1)
      setQuestionIndex(0)
    }
  }

  const isFirstQuestion = sectionIndex === 0 && questionIndex === 0
  const isLastQuestion = !!activeTest && !!activeSection && sectionIndex === activeTest.sections.length - 1 && questionIndex === activeSection.questions.length - 1

  if (legacyFallback) return <ListeningMockExperienceRedesignPage />
  return <PageFrame>
    <PageHeader eyebrow="Listening · four-section workspace" title="Listen once. Answer from memory." description="Choose a reviewed original mock, work through four sections, and inspect evidence only after grading. Synthetic browser playback is clearly labelled and is not strong exam-content protection." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/listening/modules')}>Section practice</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading Listening tests…</StatusMessage></div>}
    {!isLoading && summaries.length === 0 && <div className="mt-8"><EmptyState title="Listening tests unavailable" description="No complete reviewed Listening tests were returned by the backend." /></div>}
    {summaries.length > 0 && <CollapsibleOptionPanel title="Listening test directory" summary={`${summaries.length} reviewed tests · ${summaries.length * 40} questions`} className="mt-6"><div className="max-h-56 overflow-y-auto pr-1"><div className="grid gap-2 lg:grid-cols-3">{summaries.map((summary) => <button key={summary.id} type="button" onClick={() => void chooseTest(summary.id)} className={`rounded-xl border p-3 text-left transition ${activeTest?.id === summary.id ? 'border-teal-500 bg-teal-50' : 'border-[var(--shell-line)] bg-[var(--shell-control)] hover:bg-[var(--shell-hover)]'}`}><div className="flex items-start justify-between gap-3"><span className="text-xs font-bold uppercase tracking-wide text-[var(--shell-action)]">{summary.difficulty}</span><span className="text-xs text-[var(--shell-muted)]">{summary.duration_minutes} min</span></div><p className="mt-2 font-bold text-[var(--shell-ink)]">{summary.title}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{summary.section_count} sections · {summary.total_questions} questions · {summary.completed_attempts} completed</p></button>)}</div></div></CollapsibleOptionPanel>}
    {activeTest && !grade && activeSection && activeQuestion && <div className="mt-6"><div className="flex flex-wrap items-center gap-3"><div className="flex gap-2" role="tablist" aria-label="Listening mock sections">{activeTest.sections.map((section, index) => <button key={section.id} type="button" role="tab" aria-selected={sectionIndex === index} onClick={() => selectSection(index)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${sectionIndex === index ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>Section {index + 1}</button>)}</div><span className="ml-auto text-sm font-semibold text-[var(--shell-muted)]">{answered}/{activeTest.total_questions} answered · {formatClock(elapsed)}</span></div><div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)]"><Panel className="bg-[var(--shell-ink)] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-300">Section {sectionIndex + 1} · {activeSection.speaker_context}</p><h2 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-white">{activeSection.title}</h2><p className="mt-3 text-sm leading-6 text-slate-300">{activeSection.speaker_context} Playback is one-time in this mock. Transcript review opens after submission.</p><PrimaryButton type="button" className="mt-8 bg-teal-300 text-slate-950" disabled={isPlaying || playedSections.includes(activeSection.id)} onClick={() => void playSection()}>{isPlaying ? 'Playing…' : playedSections.includes(activeSection.id) ? 'Section played' : 'Play synthetic audio'}</PrimaryButton><p className="mt-4 text-xs leading-5 text-slate-300">Browser speech synthesis · script delivery is inspectable and not strong exam security. Retry remains available if the browser reports a playback error.</p></Panel><Panel className="p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Section {sectionIndex + 1} · Question {questionIndex + 1} of {activeSection.questions.length} · Overall {overallQuestionNumber}/{activeTest.total_questions}</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Answer what you heard</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">{answered}/{activeTest.total_questions} answered</span></div><div className="mt-6"><fieldset><legend className="text-sm font-bold leading-6 text-[var(--shell-ink)]"><span className="mr-2 text-[var(--shell-action)]">{activeQuestion.number}.</span>{activeQuestion.prompt}</legend><AnswerField question={activeQuestion} value={answers[activeQuestion.id]} onChange={(value) => setAnswers((current) => ({ ...current, [activeQuestion.id]: value }))} /></fieldset></div></Panel></div><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[var(--shell-muted)]">Question {overallQuestionNumber} of {activeTest.total_questions} · answers are preserved when you move between questions and sections.</p><div className="flex gap-3">{!isFirstQuestion && <SecondaryButton type="button" onClick={previousQuestion}>Previous</SecondaryButton>}{!isLastQuestion && <PrimaryButton type="button" onClick={nextQuestion}>Next question</PrimaryButton>}{isLastQuestion && <PrimaryButton type="button" disabled={isSubmitting} onClick={() => void submit()}>{isSubmitting ? 'Grading…' : 'Submit listening mock'}</PrimaryButton>}</div></div></div>}
    {grade && <Results grade={grade} mistakes={mistakes} onReset={() => { setGrade(null); setAnswers({}); setPlayedSections([]); setSectionIndex(0); setQuestionIndex(0); setElapsed(0) }} />}
    {history.length > 0 && !grade && <Panel className="mt-6 p-6"><h2 className="text-xl font-bold text-[var(--shell-ink)]">Listening history</h2><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{history.slice(0, 6).map((item) => <div key={item.session_id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4 text-sm"><p className="font-bold text-[var(--shell-ink)]">{item.test_title}</p><p className="mt-1 text-[var(--shell-muted)]">{item.correct_answers}/{item.total_questions} · {item.score?.toFixed(1) ?? '—'} band estimate</p></div>)}</div></Panel>}
  </PageFrame>
}
