import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getListeningModules, getListeningPlaybackText, gradeListening, playListeningAudio } from '../services/api'
import type { ListeningGrade, ListeningModule } from '../types/api'

export function ListeningExaminerPage() {
  const [modules, setModules] = useState<ListeningModule[]>([])
  const [active, setActive] = useState<ListeningModule | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [grade, setGrade] = useState<ListeningGrade | null>(null)
  const [error, setError] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackMode, setPlaybackMode] = useState('')

  useEffect(() => {
    getListeningModules().then((items) => { setModules(items); setActive(items[0] ?? null) }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load listening modules'))
  }, [])

  async function playAudio() {
    if (!active) return
    setError('')
    try {
      if (active.audio_available) {
        const audioBlob = await playListeningAudio(active.id)
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        audio.onended = () => { setIsPlaying(false); URL.revokeObjectURL(audioUrl) }
        setIsPlaying(true)
        setPlaybackMode('Piper local audio')
        await audio.play()
        return
      }
    } catch {
      // Fall through to the browser voice when Piper is unavailable.
    }
    try {
      const playback = await getListeningPlaybackText(active.id)
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(playback.text)
      utterance.rate = 0.85
      utterance.onend = () => setIsPlaying(false)
      setIsPlaying(true)
      setPlaybackMode('Browser voice fallback')
      window.speechSynthesis.speak(utterance)
    } catch (playbackError) {
      setError(playbackError instanceof Error ? playbackError.message : 'Unable to play listening passage')
    }
  }

  async function submitAnswers() {
    if (!active) return
    setError('')
    try {
      setGrade(await gradeListening(active.id, answers))
    } catch (gradeError) {
      setError(gradeError instanceof Error ? gradeError.message : 'Unable to grade listening answers')
    }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/practice" className="text-sm font-bold text-slate-500 hover:text-slate-950">Practice hub</Link></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-sky-600">Phase 8 · Listening examiner</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Listen for the detail.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">Play local Piper audio when configured, or use the browser voice fallback. Answer without reading a transcript, then receive an estimated listening score with explanations.</p>{modules.length > 1 && <div className="mt-8 flex flex-wrap gap-3">{modules.map((item) => <button key={item.id} onClick={() => { setActive(item); setGrade(null); setAnswers({}) }} className={`rounded-full px-4 py-2.5 text-sm font-bold ${active?.id === item.id ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{item.title}</button>)}</div>}{active && <div className="mt-8 grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-300">Audio passage</p><h2 className="mt-3 text-2xl font-bold">{active.title}</h2><p className="mt-2 text-sm text-slate-400">{active.accent} · approximately {active.duration_minutes} minutes</p><button onClick={playAudio} className="mt-8 rounded-xl bg-sky-400 px-5 py-3 text-sm font-bold text-slate-950">{isPlaying ? 'Playing…' : 'Play passage'}</button>{playbackMode && <p className="mt-3 text-xs font-bold text-sky-300">{playbackMode}</p>}<p className="mt-5 text-xs leading-5 text-slate-500">Dedicated Piper WAV audio is used when configured. Otherwise, the browser speaks the protected local practice script.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-600">Answer questions</p><div className="mt-5 space-y-7">{active.questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. {question.prompt}</legend><div className="mt-3 grid gap-2 sm:grid-cols-3">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-semibold ${answers[question.id] === option ? 'border-sky-500 bg-sky-50 text-sky-800' : 'border-slate-200 text-slate-500'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div></fieldset>)}</div><button onClick={submitAnswers} className="mt-8 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Submit answers</button>{grade && <div className="mt-7 rounded-2xl bg-sky-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-sky-700">Estimated listening band</p><p className="mt-2 text-4xl font-extrabold text-slate-950">{grade.estimated_band.toFixed(1)}</p><p className="mt-2 text-sm font-semibold text-slate-600">{grade.correct_answers}/{grade.total_questions} correct · {grade.percentage}%</p><ul className="mt-4 space-y-2 text-sm leading-6 text-slate-600">{grade.results.map((item) => <li key={item.question_id} className={item.correct ? 'text-emerald-700' : 'text-rose-700'}>{item.correct ? '✓' : '×'} {item.explanation}</li>)}</ul></div>}</section></div>}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
