import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getListeningMock, getListeningPlaybackText, getPracticeSessions, gradeListeningMock, playListeningAudio } from '../services/api'
import type { ListeningMock, ListeningMockGrade, PracticeSession } from '../types/api'

export function ListeningMockExperiencePage() {
  const [mock, setMock] = useState<ListeningMock | null>(null)
  const [grade, setGrade] = useState<ListeningMockGrade | null>(null)
  const [history, setHistory] = useState<PracticeSession[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [sectionIndex, setSectionIndex] = useState(0)
  const [playedSections, setPlayedSections] = useState<string[]>([])
  const [elapsed, setElapsed] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    void getListeningMock().then(setMock).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load the listening mock'))
    void getPracticeSessions('listening').then(setHistory).catch(() => undefined)
  }, [])

  useEffect(() => {
    if (grade) return undefined
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [grade])

  const active = mock?.sections[sectionIndex] ?? null
  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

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
        const utterance = new SpeechSynthesisUtterance(playback.text)
        utterance.rate = 0.85
        utterance.onend = () => setIsPlaying(false)
        setIsPlaying(true)
        window.speechSynthesis.speak(utterance)
      }
      setPlayedSections((current) => [...new Set([...current, active.id])])
    } catch (cause) {
      setIsPlaying(false)
      setError(cause instanceof Error ? cause.message : 'Unable to play this section')
    }
  }

  async function submit() {
    setIsSubmitting(true)
    setError('')
    try {
      const unanswered = Math.max((mock?.total_questions ?? 0) - answered, 0)
      if (unanswered > 0) {
        setError(`${unanswered} question${unanswered === 1 ? '' : 's'} unanswered. They will be marked unanswered in your result.`)
      }
      setGrade(await gradeListeningMock(answers, elapsed))
      setHistory(await getPracticeSessions('listening'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to grade the listening mock')
    } finally {
      setIsSubmitting(false)
    }
  }

  function startNewTest() {
    window.speechSynthesis.cancel()
    setGrade(null)
    setAnswers({})
    setPlayedSections([])
    setSectionIndex(0)
    setElapsed(0)
    setError('')
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/dashboard"><LogoMark /></Link>
          <div className="flex items-center gap-4">
            <span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white" aria-label="Elapsed time">{clock}</span>
            <Link to="/listening/modules" className="text-sm font-bold text-slate-500">Section practice</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-sky-600">Listening mock pilot</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Listen once. Answer from memory.</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">This local pilot combines two reviewed scripts. It is not an official IELTS test.</p>

        {mock && !grade && <>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {mock.sections.map((section, index) => <button key={section.id} onClick={() => setSectionIndex(index)} className={`rounded-full px-4 py-2.5 text-sm font-bold ${sectionIndex === index ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Section {index + 1}</button>)}
            <span className="ml-auto text-sm font-semibold text-slate-400">{answered}/{mock.total_questions} answered · {playedSections.length}/{mock.sections.length} played</span>
          </div>
          {active && <section className="mt-8 grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
            <div className="rounded-3xl bg-slate-950 p-7 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-300">Section {sectionIndex + 1} · {active.accent}</p>
              <h2 className="mt-3 text-2xl font-bold">{active.title}</h2>
              <p className="mt-2 text-sm text-slate-400">Playback is limited to one attempt in this mock pilot.</p>
              <button disabled={isPlaying || playedSections.includes(active.id)} onClick={() => void playSection()} className="mt-8 rounded-xl bg-sky-400 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{isPlaying ? 'Playing…' : playedSections.includes(active.id) ? 'Section played' : 'Play section'}</button>
              <p className="mt-5 text-xs leading-5 text-slate-500">Transcript review is available only after submission.</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-600">Questions</p>
              <div className="mt-5 space-y-7">{active.questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. {question.prompt}</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-semibold ${answers[question.id] === option ? 'border-sky-500 bg-sky-50 text-sky-800' : 'border-slate-200 text-slate-500'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div></fieldset>)}</div>
            </div>
          </section>}
          <button disabled={isSubmitting} onClick={() => void submit()} className="mt-8 rounded-xl bg-slate-950 px-6 py-3.5 text-sm font-bold text-white disabled:opacity-50">{isSubmitting ? 'Grading mock…' : 'Submit listening mock'}</button>
        </>}

        {grade && <section className="mt-8 space-y-6">
          <div className="rounded-3xl bg-sky-50 p-7">
            <p className="text-xs font-bold uppercase tracking-wide text-sky-700">Estimated practice result</p>
            <p className="mt-2 text-5xl font-extrabold text-slate-950">{grade.estimated_band.toFixed(1)}</p>
            <p className="mt-2 text-sm font-semibold text-slate-700">{grade.correct_answers} correct · {grade.incorrect_answers} incorrect · {grade.unanswered_questions} unanswered · {grade.percentage}% accuracy</p>
            <p className="mt-2 text-xs text-slate-500">Local pilot estimate only; not an official IELTS conversion.</p>
            <button type="button" onClick={startNewTest} className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Start new test</button>
          </div>
          <div className="grid gap-3 md:grid-cols-2">{grade.results.map((item) => <article key={item.question_id} className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600"><span className={item.correct ? 'font-bold text-emerald-700' : item.selected_answer ? 'font-bold text-rose-700' : 'font-bold text-amber-700'}>{item.correct ? 'Correct' : item.selected_answer ? 'Incorrect' : 'Unanswered'}</span><p className="mt-1">{item.explanation}</p>{!item.correct && <p className="mt-1 text-xs text-slate-500">Correct answer: {item.correct_answer}</p>}</article>)}</div>
          <div className="rounded-3xl border border-slate-200 bg-white p-7"><h2 className="text-xl font-bold">Reviewed transcripts</h2><div className="mt-4 space-y-3">{Object.entries(grade.transcript_by_section).map(([sectionId, transcript]) => <details key={sectionId} className="rounded-xl bg-slate-50 p-4"><summary className="cursor-pointer text-sm font-bold text-slate-800">{mock?.sections.find((section) => section.id === sectionId)?.title ?? sectionId}</summary><p className="mt-3 text-sm leading-6 text-slate-600">{transcript}</p></details>)}</div></div>
        </section>}

        {history.length > 0 && <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-7"><h2 className="text-xl font-bold">Listening history</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{history.slice(0, 4).map((session) => <div key={session.id} className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-bold text-slate-800">{session.score?.toFixed(1) ?? '—'} estimated band</p><p className="mt-1 text-slate-500">{session.duration_seconds}s · {new Date(session.completed_at).toLocaleDateString()}</p></div>)}</div></section>}
        {error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
      </main>
    </div>
  )
}
