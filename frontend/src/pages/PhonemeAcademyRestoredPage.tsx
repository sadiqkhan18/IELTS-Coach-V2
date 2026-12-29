import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getPhonemeCurriculum, getPhonemeLesson, getPhonemeProgress, savePhonemeProgress, submitPhonemeQuiz } from '../services/api'
import type { PhonemeLesson, PhonemeProgress, PhonemeQuizResponse, PhonemeSummary } from '../types/api'

type Filter = 'all' | 'consonant' | 'short_vowel' | 'long_vowel' | 'diphthong' | 'not_started' | 'in_progress' | 'completed'

const filters: Filter[] = ['all', 'consonant', 'short_vowel', 'long_vowel', 'diphthong', 'not_started', 'in_progress', 'completed']

function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const voice = new SpeechSynthesisUtterance(text)
  voice.lang = 'en-GB'
  voice.rate = 0.82
  window.speechSynthesis.speak(voice)
}

export function PhonemeAcademyRestoredPage() {
  const [catalogue, setCatalogue] = useState<PhonemeSummary[]>([])
  const [progress, setProgress] = useState<Record<string, PhonemeProgress>>({})
  const [lesson, setLesson] = useState<PhonemeLesson | null>(null)
  const [quiz, setQuiz] = useState<PhonemeQuizResponse | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState<Filter>('all')
  const [error, setError] = useState('')
  const [recording, setRecording] = useState(false)
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => {
    Promise.all([getPhonemeCurriculum(), getPhonemeProgress()])
      .then(([items, saved]) => {
        setCatalogue(items)
        setProgress(Object.fromEntries(saved.map((item) => [item.lesson_id, item])))
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load Phoneme Academy'))

    return () => {
      if (recorder.current?.state !== 'inactive') recorder.current?.stop()
      recorder.current = null
      stream.current?.getTracks().forEach((track) => track.stop())
      stream.current = null
      if (recordingUrl) URL.revokeObjectURL(recordingUrl)
      window.speechSynthesis?.cancel()
    }
  }, [recordingUrl])

  const visible = catalogue.filter((item) => filter === 'all' || item.category === filter || (progress[item.id]?.status ?? 'not_started') === filter)

  async function openLesson(item: PhonemeSummary) {
    try {
      setError('')
      setQuiz(null)
      setAnswers({})
      setRecordingUrl(null)
      setLesson(await getPhonemeLesson(item.id))
      const saved = await savePhonemeProgress(item.id, { status: 'in_progress', answered_question_count: 0 })
      setProgress((current) => ({ ...current, [item.id]: saved }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open lesson')
    }
  }

  async function startRecording() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone recording is unavailable in this browser.')
      if (recorder.current?.state !== 'inactive') recorder.current?.stop()
      stream.current?.getTracks().forEach((track) => track.stop())
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true })
      chunks.current = []
      const next = new MediaRecorder(stream.current)
      next.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      next.onstop = () => {
        const url = URL.createObjectURL(new Blob(chunks.current, { type: next.mimeType || 'audio/webm' }))
        setRecordingUrl((current) => { if (current) URL.revokeObjectURL(current); return url })
        stream.current?.getTracks().forEach((track) => track.stop())
        stream.current = null
        recorder.current = null
        chunks.current = []
      }
      recorder.current = next
      next.start()
      setRecording(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Microphone permission was not granted')
    }
  }

  function stopRecording() {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop()
    recorder.current = null
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    setRecording(false)
  }

  async function submitQuiz() {
    if (!lesson) return
    try {
      const result = await submitPhonemeQuiz(lesson.id, answers, lesson.id + '-' + Date.now())
      setQuiz(result)
      setProgress((current) => ({ ...current, [lesson.id]: result.progress }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to grade quiz')
    }
  }

  return (
    <PageFrame maxWidth="max-w-6xl">
      <PageHeader
        eyebrow="Phoneme Academy · British English classroom inventory"
        title="Learn the sound, then practise it."
        description="A deterministic 44-sound course with English and Roman Urdu guidance. Quiz accuracy is learning evidence, not a pronunciation correctness score."
        actions={<Link to="/pronunciation" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Open Pronunciation Lab</Link>}
      />

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}

      <Panel className="mt-8 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Course inventory</p>
            <h2 className="mt-2 text-xl font-bold">44 lessons · 220 validated quiz questions</h2>
          </div>
          <span className="text-xs text-[var(--shell-muted)]">Synthetic example audio is clearly labelled</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {filters.map((item) => (
            <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={'rounded-full px-3 py-2 text-xs font-bold ' + (filter === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]')}>
              {item.replace('_', ' ')}
            </button>
          ))}
        </div>
      </Panel>

      {lesson && (
        <Panel className="mt-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[var(--shell-action)]">/{lesson.symbol}/ · {lesson.category_label}</p>
              <h2 className="mt-2 text-2xl font-extrabold">{lesson.sound_name}</h2>
              <p className="mt-1 text-xs text-[var(--shell-muted)]">{lesson.accent}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton type="button" onClick={() => speak(lesson.example_words.join(', '))}>Hear example words</SecondaryButton>
              <SecondaryButton type="button" onClick={() => speak(lesson.practice_sentences[0])}>Hear sentence</SecondaryButton>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl bg-[var(--shell-control)] p-4"><h3 className="font-bold">English explanation</h3><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{lesson.english_explanation}</p></div>
            <div className="rounded-xl bg-[var(--shell-control)] p-4"><h3 className="font-bold">Roman Urdu guidance</h3><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{lesson.roman_urdu_explanation}</p></div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="font-bold">Spelling patterns and examples</h3>
              <ul className="mt-2 space-y-2 text-sm text-[var(--shell-muted)]">
                {lesson.spelling_patterns.map((text, index) => <li key={text + '-' + index}>• {text}</li>)}
                <li>• {lesson.example_words.join(' · ')}</li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold">Compare and avoid confusion</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{lesson.similar_sound ? 'Compare /' + lesson.similar_sound.symbol + '/. ' + lesson.similar_sound.explanation : lesson.common_confusion}</p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-[var(--shell-line)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Recording practice</h3><span className="text-xs text-[var(--shell-muted)]">Recording is not proof of phoneme correctness.</span></div>
            <p className="mt-2 text-sm text-[var(--shell-muted)]">{lesson.reference_audio_note}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <PrimaryButton type="button" onClick={() => recording ? stopRecording() : void startRecording()}>{recording ? 'Stop recording' : 'Start recording'}</PrimaryButton>
              {recordingUrl && <audio controls src={recordingUrl} aria-label="Your phoneme practice recording" />}
            </div>
          </div>

          {!quiz && <div className="mt-8 border-t border-[var(--shell-line)] pt-6">
            <h3 className="text-xl font-bold">Lesson quiz</h3>
            <div className="mt-4 space-y-5">
              {lesson.quiz.map((question, questionIndex) => <fieldset key={question.id + '-' + questionIndex}>
                <legend className="text-sm font-bold leading-6">{question.prompt}</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {question.options.map((option, optionIndex) => <label key={question.id + '-' + option + '-' + optionIndex} className={'cursor-pointer rounded-lg border px-3 py-2.5 text-sm ' + (answers[question.id] === option ? 'border-[var(--shell-action)] bg-[var(--shell-control)] font-bold' : 'border-[var(--shell-line)]')}>
                    <input className="mr-2" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}
                  </label>)}
                </div>
              </fieldset>)}
            </div>
            <PrimaryButton type="button" className="mt-6" onClick={() => void submitQuiz()}>Submit quiz</PrimaryButton>
          </div>}

          {quiz && <div className="mt-8 border-t border-[var(--shell-line)] pt-6">
            <h3 className="text-xl font-bold">{quiz.correct_answers}/{quiz.total_questions} correct · {quiz.accuracy_percent}%</h3>
            <div className="mt-4 space-y-3">
              {quiz.results.map((result, resultIndex) => <article key={result.question_id + '-' + resultIndex} className={'rounded-lg p-3 text-sm ' + (result.correct ? 'bg-emerald-50' : 'bg-rose-50')}><p className="font-bold">{result.correct ? 'Correct' : 'Review this answer'}</p><p className="mt-1 text-[var(--shell-muted)]">Correct answer: {result.correct_answer} · {result.explanation}</p></article>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={() => { setQuiz(null); setAnswers({}) }}>Retry quiz</SecondaryButton><PrimaryButton type="button" onClick={() => { setLesson(null); setQuiz(null) }}>Back to sounds</PrimaryButton></div>
          </div>}
        </Panel>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {visible.map((item) => <article key={item.id} className="phoneme-practice-card rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4">
          <p className="text-3xl font-bold text-[var(--shell-action)]">/{item.symbol}/</p>
          <p className="mt-1 text-xs font-semibold text-[var(--shell-muted)]">{item.category_label} · {progress[item.id]?.status ?? 'not started'}</p>
          <p className="mt-3 text-sm font-bold">{item.example_words.join(' · ')}</p>
          <PrimaryButton type="button" className="mt-4" onClick={() => void openLesson(item)}>{progress[item.id]?.status === 'in_progress' ? 'Continue lesson' : progress[item.id]?.status === 'completed' ? 'Review lesson' : 'Start lesson'}</PrimaryButton>
        </article>)}
      </div>
    </PageFrame>
  )
}

export default PhonemeAcademyRestoredPage
