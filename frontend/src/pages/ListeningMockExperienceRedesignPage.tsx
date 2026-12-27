import { useEffect, useMemo, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getListeningMock, getListeningPlaybackText, getPracticeSessions, gradeListeningMock, playListeningAudio } from '../services/api'
import type { ListeningMock, ListeningMockGrade, ListeningModule, PracticeSession } from '../types/api'

function formatClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

function AnswerOptions({ module, answers, onAnswer }: { module: ListeningModule; answers: Record<string, string>; onAnswer: (questionId: string, answer: string) => void }) {
  return <div className="space-y-6">{module.questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-[var(--shell-ink)]">{index + 1}. {question.prompt}</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{question.options.map((option) => <label key={option} className={`flex min-h-11 cursor-pointer items-center rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${answers[question.id] === option ? 'border-[var(--shell-action)] bg-teal-50 text-teal-900' : 'border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => onAnswer(question.id, option)} />{option}</label>)}</div></fieldset>)}</div>
}

function MockResults({ grade, mock, onNewTest }: { grade: ListeningMockGrade; mock: ListeningMock | null; onNewTest: () => void }) {
  return <div className="space-y-6" aria-label="Listening mock results">
    <Panel className="border-sky-200 bg-sky-50 p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-sky-700">Estimated practice result</p><p className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-slate-950">{grade.estimated_band.toFixed(1)}</p></div><div className="text-right text-sm font-semibold text-sky-900"><p>{grade.correct_answers}/{grade.total_questions} correct</p><p>{grade.percentage}% accuracy</p></div></div><p className="mt-4 text-xs leading-5 text-sky-900">Local practice estimate only; it is not an official IELTS conversion.</p><PrimaryButton type="button" className="mt-5" onClick={onNewTest}>Start new test</PrimaryButton></Panel>
    <Panel className="p-5 sm:p-6"><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-lg bg-emerald-50 p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Correct</p><p className="mt-1 text-xl font-bold text-emerald-900">{grade.correct_answers}</p></div><div className="rounded-lg bg-rose-50 p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wide text-rose-700">Incorrect</p><p className="mt-1 text-xl font-bold text-rose-900">{grade.incorrect_answers}</p></div><div className="rounded-lg bg-amber-50 p-3 text-sm"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Unanswered</p><p className="mt-1 text-xl font-bold text-amber-900">{grade.unanswered_questions}</p></div></div><div className="mt-5 grid gap-3 md:grid-cols-2">{grade.results.map((item) => <article key={item.question_id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4 text-sm leading-6"><span className={item.correct ? 'font-bold text-emerald-700' : item.selected_answer ? 'font-bold text-rose-700' : 'font-bold text-amber-700'}>{item.correct ? 'Correct' : item.selected_answer ? 'Incorrect' : 'Unanswered'}</span><p className="mt-2 text-[var(--shell-muted)]">{item.explanation}</p>{!item.correct && <p className="mt-2 text-xs text-[var(--shell-muted)]">Correct answer: <span className="font-semibold text-[var(--shell-ink)]">{item.correct_answer}</span></p>}</article>)}</div></Panel>
    <Panel className="p-5 sm:p-6"><h2 className="text-xl font-bold text-[var(--shell-ink)]">Listening transcript</h2><p className="mt-1 text-sm text-[var(--shell-muted)]">Transcript review is unlocked after submission so the first listen remains protected.</p><div className="mt-4 space-y-3">{Object.entries(grade.transcript_by_section).map(([sectionId, transcript]) => <details key={sectionId} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><summary className="cursor-pointer text-sm font-bold text-[var(--shell-ink)]">{mock?.sections.find((section) => section.id === sectionId)?.title ?? sectionId}</summary><p className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">{transcript}</p></details>)}</div></Panel>
  </div>
}

export function ListeningMockExperienceRedesignPage() {
  const [mock, setMock] = useState<ListeningMock | null>(null)
  const [grade, setGrade] = useState<ListeningMockGrade | null>(null)
  const [history, setHistory] = useState<PracticeSession[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [sectionIndex, setSectionIndex] = useState(0)
  const [playedSections, setPlayedSections] = useState<string[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([getListeningMock(), getPracticeSessions('listening')]).then(([loadedMock, loadedHistory]) => { setMock(loadedMock); setHistory(loadedHistory) }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load the listening mock')).finally(() => setIsLoading(false))
  }, [])

  useEffect(() => {
    if (grade) return undefined
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [grade])

  const active = mock?.sections[sectionIndex] ?? null
  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])

  async function playSection() {
    if (!active || playedSections.includes(active.id)) return
    setError('')
    try {
      if (active.audio_available) {
        const url = URL.createObjectURL(await playListeningAudio(active.id))
        const audio = new Audio(url)
        audio.onended = () => { setIsPlaying(false); URL.revokeObjectURL(url) }
        audio.onerror = () => { setIsPlaying(false); URL.revokeObjectURL(url); setError('Listening audio could not be played.') }
        setIsPlaying(true)
        await audio.play()
      } else {
        const playback = await getListeningPlaybackText(active.id)
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(playback.text)
        utterance.rate = 0.85
        utterance.onend = () => setIsPlaying(false)
        setIsPlaying(true)
        window.speechSynthesis.speak(utterance)
      }
      setPlayedSections((current) => [...new Set([...current, active.id])])
    } catch (cause) { setIsPlaying(false); setError(cause instanceof Error ? cause.message : 'Unable to play this section') }
  }

  async function submit() {
    if (!mock) return
    setError(''); setIsSubmitting(true)
    try {
      const unanswered = Math.max(mock.total_questions - answered, 0)
      if (unanswered > 0) setError(`${unanswered} question${unanswered === 1 ? '' : 's'} unanswered. They will be marked unanswered in your result.`)
      setGrade(await gradeListeningMock(answers, elapsed))
      setHistory(await getPracticeSessions('listening'))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to grade the listening mock') } finally { setIsSubmitting(false) }
  }

  function startNewTest() {
    window.speechSynthesis.cancel(); setGrade(null); setAnswers({}); setPlayedSections([]); setSectionIndex(0); setElapsed(0); setError('')
  }

  return <PageFrame>
    <PageHeader eyebrow="Listening mock · protected review" title="Listen once. Answer from memory." description="Complete the reviewed two-section pilot, then inspect explanations and transcripts only after grading. This is local practice content, not an official IELTS test." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/listening/modules')}>Section practice</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone={grade ? 'info' : 'error'}>{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading listening sections and saved history…</StatusMessage></div>}
    {!isLoading && !mock && <div className="mt-8"><EmptyState title="Listening mock unavailable" description="The listening mock service did not return a test. Try again when the backend is available." /></div>}
    {mock && !grade && active && <div className="mt-8">
      <div className="flex flex-wrap items-center gap-2"><div className="flex gap-2" role="tablist" aria-label="Listening mock sections">{mock.sections.map((section, index) => <button key={section.id} type="button" role="tab" aria-selected={sectionIndex === index} onClick={() => setSectionIndex(index)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${sectionIndex === index ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)]' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>Section {index + 1}</button>)}</div><span className="ml-auto text-sm font-semibold text-[var(--shell-muted)]">{answered}/{mock.total_questions} answered · {playedSections.length}/{mock.sections.length} played · {formatClock(elapsed)}</span></div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"><Panel className="bg-[var(--shell-ink)] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-300">Section {sectionIndex + 1} · {active.accent}</p><h2 className="mt-3 text-2xl font-extrabold tracking-[-0.04em]">{active.title}</h2><p className="mt-3 text-sm leading-6 text-slate-300">Playback is limited to one attempt in this mock. Transcript review opens after submission.</p><PrimaryButton type="button" className="mt-8 bg-sky-400 text-slate-950" disabled={isPlaying || playedSections.includes(active.id)} onClick={() => void playSection()}>{isPlaying ? 'Playing…' : playedSections.includes(active.id) ? 'Section played' : 'Play section'}</PrimaryButton></Panel><Panel className="p-6"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Questions</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Answer from what you heard</h2></div><span className="text-xs text-[var(--shell-muted)]">Required review: {mock.total_questions} questions</span></div><div className="mt-6"><AnswerOptions module={active} answers={answers} onAnswer={(questionId, answer) => setAnswers((current) => ({ ...current, [questionId]: answer }))} /></div></Panel></div>
      <PrimaryButton type="button" className="mt-6" disabled={isSubmitting} onClick={() => void submit()}>{isSubmitting ? 'Grading mock…' : 'Submit listening mock'}</PrimaryButton>
    </div>}
    {grade && <div className="mt-8"><MockResults grade={grade} mock={mock} onNewTest={startNewTest} /></div>}
    {history.length > 0 && <Panel className="mt-8 p-6"><h2 className="text-xl font-bold text-[var(--shell-ink)]">Saved result history</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{history.slice(0, 4).map((session) => <div key={session.id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4 text-sm"><p className="font-bold text-[var(--shell-ink)]">{session.score?.toFixed(1) ?? '—'} estimated band</p><p className="mt-1 text-[var(--shell-muted)]">{session.duration_seconds}s · {new Date(session.completed_at).toLocaleDateString()}</p></div>)}</div></Panel>}
  </PageFrame>
}
