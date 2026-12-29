import { useEffect, useMemo, useRef, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getListeningModules, getListeningPlaybackText, gradeListening, playListeningAudio } from '../services/api'
import { speakSyntheticText } from '../services/speechPlayback'
import type { ListeningGrade, ListeningModule } from '../types/api'

function AnswerOptions({ module, questionIndex, answers, onAnswer }: { module: ListeningModule; questionIndex: number; answers: Record<string, string>; onAnswer: (questionId: string, answer: string) => void }) {
  const question = module.questions[questionIndex]
  if (!question) return null
  return <fieldset><legend className="text-sm font-bold leading-6 text-[var(--shell-ink)]">{questionIndex + 1}. {question.prompt}</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{question.options.map((option) => <label key={option} className={`flex min-h-11 cursor-pointer items-center rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${answers[question.id] === option ? 'border-[var(--shell-action)] bg-teal-50 text-teal-900' : 'border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => onAnswer(question.id, option)} />{option}</label>)}</div></fieldset>
}

export function ListeningExaminerRedesignPage() {
  const [modules, setModules] = useState<ListeningModule[]>([])
  const [active, setActive] = useState<ListeningModule | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [grade, setGrade] = useState<ListeningGrade | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackMode, setPlaybackMode] = useState('')
  const [questionIndex, setQuestionIndex] = useState(0)
  const [playbackRate, setPlaybackRate] = useState(1)
  const speechCancelRef = useRef<(() => void) | null>(null)
  const speechPlaybackRef = useRef<ReturnType<typeof speakSyntheticText> | null>(null)
  const localAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    getListeningModules().then((items) => { setModules(items); setActive(items[0] ?? null) }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load listening modules')).finally(() => setIsLoading(false))
  }, [])

  useEffect(() => () => {
    localAudioRef.current?.pause()
    localAudioRef.current = null
    speechCancelRef.current?.()
    speechCancelRef.current = null
    speechPlaybackRef.current = null
  }, [])

  async function playAudio() {
    if (!active) return
    setError('')
    if (localAudioRef.current) {
      localAudioRef.current.playbackRate = playbackRate
      await localAudioRef.current.play().catch(() => setError('Listening audio could not be played.'))
      setIsPlaying(true)
      return
    }
    localAudioRef.current?.pause()
    localAudioRef.current = null
    try {
      if (active.audio_available) {
        const audioBlob = await playListeningAudio(active.id)
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        localAudioRef.current = audio
        audio.playbackRate = playbackRate
        audio.onended = () => { setIsPlaying(false); localAudioRef.current = null; URL.revokeObjectURL(audioUrl) }
        audio.onerror = () => { setIsPlaying(false); localAudioRef.current = null; URL.revokeObjectURL(audioUrl); setError('Listening audio could not be played.') }
        setIsPlaying(true); setPlaybackMode('Configured local audio'); await audio.play(); return
      }
    } catch {
      // Continue to the protected browser voice fallback.
    }
    try {
      const playback = await getListeningPlaybackText(active.id)
      setIsPlaying(true); setPlaybackMode('Browser voice fallback')
      const playbackHandle = speakSyntheticText(playback.text, { rate: playbackRate * 0.85 })
      speechCancelRef.current = playbackHandle.cancel
      speechPlaybackRef.current = playbackHandle
      await playbackHandle.promise
      speechCancelRef.current = null
      speechPlaybackRef.current = null
      setIsPlaying(false)
    } catch (playbackError) { setIsPlaying(false); setError(playbackError instanceof Error ? playbackError.message : 'Unable to play listening passage') }
  }

  function chooseModule(item: ListeningModule) {
    localAudioRef.current?.pause(); localAudioRef.current = null
    speechCancelRef.current?.(); speechCancelRef.current = null; speechPlaybackRef.current = null; setIsPlaying(false); setActive(item); setAnswers({}); setGrade(null); setError(''); setQuestionIndex(0); setPlaybackMode('')
  }

  function pauseAudio() { if (localAudioRef.current && !localAudioRef.current.paused) localAudioRef.current.pause(); else speechPlaybackRef.current?.pause(); setIsPlaying(false) }
  function resumeAudio() { if (localAudioRef.current) { void localAudioRef.current.play(); setIsPlaying(true) } else { speechPlaybackRef.current?.resume(); setIsPlaying(true) } }
  function stopAudio() { localAudioRef.current?.pause(); speechCancelRef.current?.(); speechCancelRef.current = null; speechPlaybackRef.current = null; setIsPlaying(false) }
  function restartAudio() { stopAudio(); window.setTimeout(() => void playAudio(), 0) }

  async function submitAnswers() {
    if (!active) return
    setError('')
    if (answered === 0) { setError('Answer at least one question before submitting. Unanswered questions can remain blank after you begin.'); return }
    try { setGrade(await gradeListening(active.id, answers)) } catch (gradeError) { setError(gradeError instanceof Error ? gradeError.message : 'Unable to grade listening answers') }
  }

  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const displayBand = grade?.estimated_band == null ? null : grade.estimated_band.toFixed(1)

  return <PageFrame>
    <PageHeader eyebrow="Listening practice · protected playback" title="Listen for the detail." description="Play a local passage when configured, or use the browser voice fallback. Answer without a transcript, then review the estimate and explanations." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/listening')}>Open listening mock</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading listening modules…</StatusMessage></div>}
    {!isLoading && !active && <div className="mt-8"><EmptyState title="Listening practice unavailable" description="No listening module was returned by the backend." /></div>}
    {active && <div className="mt-8">
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Practice playback controls"><SecondaryButton type="button" onClick={pauseAudio}>Pause</SecondaryButton><SecondaryButton type="button" onClick={resumeAudio}>Resume</SecondaryButton><SecondaryButton type="button" onClick={restartAudio}>Restart</SecondaryButton><SecondaryButton type="button" onClick={stopAudio}>Stop</SecondaryButton><label className="inline-flex items-center gap-2 rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">Speed<select aria-label="Playback speed" className="rounded bg-[var(--shell-control)]" value={playbackRate} onChange={(event) => { const rate = Number(event.target.value); setPlaybackRate(rate); if (localAudioRef.current) localAudioRef.current.playbackRate = rate }}>{[0.75, 1, 1.25].map((rate) => <option key={rate} value={rate}>{rate}x</option>)}</select></label></div>
      {modules.length > 1 && <div className="flex flex-wrap gap-2" role="tablist" aria-label="Listening modules">{modules.map((item) => <button key={item.id} type="button" role="tab" aria-selected={active.id === item.id} onClick={() => chooseModule(item)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${active.id === item.id ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)]' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{item.title}</button>)}</div>}
      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]"><Panel className="bg-[var(--shell-ink)] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-300">Audio passage</p><h2 className="mt-3 text-2xl font-extrabold tracking-[-0.04em]">{active.title}</h2><p className="mt-3 text-sm text-slate-300">{active.accent} · approximately {active.duration_minutes} minutes</p><PrimaryButton type="button" className="mt-8 bg-sky-400 text-slate-950" onClick={() => void playAudio()} disabled={isPlaying}>{isPlaying ? 'Playing…' : 'Play passage'}</PrimaryButton>{playbackMode && <p className="mt-4 text-xs font-bold text-sky-300">Playback: {playbackMode}</p>}<p className="mt-5 text-xs leading-5 text-slate-300">The transcript remains protected until grading. Local audio is used when configured; browser voice is the transparent fallback. Retry is available if playback reports an error.</p></Panel><Panel className="p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Question {questionIndex + 1} of {active.questions.length}</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Show what you heard</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">{answered}/{active.questions.length} answered</span></div><div className="mt-6"><AnswerOptions module={active} questionIndex={questionIndex} answers={answers} onAnswer={(questionId, answer) => setAnswers((current) => ({ ...current, [questionId]: answer }))} /></div><div className="mt-6 flex flex-wrap justify-between gap-3">{questionIndex > 0 && <SecondaryButton type="button" onClick={() => setQuestionIndex((value) => value - 1)}>Previous</SecondaryButton>}{questionIndex < active.questions.length - 1 && <PrimaryButton type="button" onClick={() => setQuestionIndex((value) => value + 1)}>Next question</PrimaryButton>}{questionIndex === active.questions.length - 1 && <PrimaryButton type="button" onClick={() => void submitAnswers()}>Submit answers</PrimaryButton>}</div>{grade && <div className="mt-7 border-t border-[var(--shell-line)] pt-7" aria-label="Listening practice result"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Listening practice result</p><p className="mt-2 text-4xl font-extrabold tracking-[-0.05em] text-[var(--shell-ink)]">{grade.estimated_band == null ? 'Practice accuracy only' : grade.estimated_band.toFixed(1)}</p><p className="mt-2 text-sm font-semibold text-[var(--shell-muted)]">{grade.correct_answers}/{grade.total_questions} correct · {grade.percentage}% accuracy</p><div className="mt-4 space-y-3">{grade.results.map((item) => <div key={item.question_id} className="rounded-lg bg-[var(--shell-control)] p-3 text-sm leading-6"><p className={item.correct ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>{item.correct ? 'Correct' : 'Incorrect'}</p><p className="mt-1 text-[var(--shell-muted)]">{item.explanation}</p>{!item.correct && <p className="mt-1 text-xs text-[var(--shell-muted)]">Correct answer: {item.correct_answer}</p>}</div>)}</div></div>}</Panel></div>
    </div>}
  </PageFrame>
}
