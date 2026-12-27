import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { evaluateSpeakingAudio, getSpeakingParts } from '../services/api'
import type { SpeakingExaminerResponse, SpeakingPart } from '../types/api'

export function SpeakingAudioExaminerPage() {
  const [parts, setParts] = useState<SpeakingPart[]>([])
  const [selectedPart, setSelectedPart] = useState(1)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<SpeakingExaminerResponse | null>(null)
  const [error, setError] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    getSpeakingParts().then(setParts).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speaking parts'))
  }, [])

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const part = useMemo(() => parts.find((item) => item.part === selectedPart) ?? null, [parts, selectedPart])
  const prompt = part?.cue_card ?? part?.questions[questionIndex] ?? ''

  function choosePart(partNumber: number) {
    setSelectedPart(partNumber)
    setQuestionIndex(0)
    setFile(null)
    setResult(null)
    setError('')
  }

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('This browser does not support microphone recording. Upload an audio file instead.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []
      streamRef.current = stream
      recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        setFile(new File([blob], 'speaking-response.webm', { type: blob.type }))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start(250)
      setRecordingSeconds(0)
      setIsRecording(true)
      timerRef.current = window.setInterval(() => setRecordingSeconds((current) => current + 1), 1000)
    } catch (recordingError) {
      setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted')
    }
  }

  function stopRecording() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    recorderRef.current?.stop()
    recorderRef.current = null
    setIsRecording(false)
  }

  async function submit() {
    if (!part || !file) return
    setError('')
    setIsSubmitting(true)
    try {
      setResult(await evaluateSpeakingAudio(part.part, prompt, file))
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to evaluate the speaking recording')
    } finally {
      setIsSubmitting(false)
    }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4 text-sm font-bold"><Link to="/speaking/text" className="text-slate-500 hover:text-slate-950">Text practice</Link><Link to="/speech/analytics" className="text-slate-500 hover:text-slate-950">Speech analytics</Link></div></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Phase 07 · Speaking examiner</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Speak to the examiner.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Record Parts 1, 2, or 3 and receive transcript, timing, and structured coaching feedback. Pronunciation remains a conservative transcript/timing proxy until a validated phoneme model is configured.</p><div className="mt-8 flex flex-wrap gap-3">{parts.map((item) => <button key={item.part} onClick={() => choosePart(item.part)} className={`rounded-full px-4 py-2.5 text-sm font-bold ${selectedPart === item.part ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Part {item.part}</button>)}</div>{part && <div className="mt-8 grid gap-6 lg:grid-cols-[.85fr_1.15fr]"><section className="rounded-3xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Part {part.part} · {part.title}</p><h2 className="mt-5 text-2xl font-bold text-slate-950">{prompt}</h2>{part.bullet_points.length > 0 && <ul className="mt-5 space-y-2 text-sm leading-6 text-slate-500">{part.bullet_points.map((item) => <li key={item}>• {item}</li>)}</ul>}{part.questions.length > 1 && <div className="mt-7 flex flex-wrap gap-2">{part.questions.map((_, index) => <button key={index} onClick={() => { setQuestionIndex(index); setResult(null) }} className={`rounded-lg px-3 py-2 text-xs font-bold ${questionIndex === index ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-500'}`}>Question {index + 1}</button>)}</div>}<p className="mt-7 text-xs font-bold uppercase tracking-wide text-slate-400">Suggested response time: {part.response_seconds} seconds</p></section><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Your recording</p><div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={`rounded-xl px-4 py-3 text-sm font-bold ${isRecording ? 'bg-rose-600 text-white' : 'bg-teal-400 text-slate-950'}`}>{isRecording ? `Stop recording (${recordingSeconds}s)` : 'Record response'}</button><span className="text-xs text-slate-400">or upload audio</span></div><input className="mt-4 block w-full rounded-xl border border-dashed border-white/20 bg-white/10 px-4 py-4 text-sm text-slate-300" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><button disabled={!file || isSubmitting} onClick={() => void submit()} className="mt-5 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Evaluating locally…' : 'Submit to Speaking Examiner'}</button>{result && <div className="mt-7 rounded-2xl bg-white/10 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-300">Coaching estimate</p><p className="mt-2 text-4xl font-extrabold">{result.feedback.overall_band.toFixed(1)}</p><p className="mt-3 text-sm leading-6 text-slate-300">{result.feedback.summary}</p><p className="mt-3 text-xs text-slate-400">Alignment {result.speech_analysis.alignment_score}% · pace {result.speech_analysis.pace_wpm} wpm · pauses {result.speech_analysis.pause_count}</p><p className="mt-3 text-xs text-amber-200">{result.feedback.uncertainty ?? result.speech_analysis.pronunciation.message}</p>{result.feedback.criteria.map((criterion) => <div key={criterion.name} className="mt-4 border-t border-white/10 pt-3"><div className="flex justify-between text-sm font-bold"><span>{criterion.name}</span><span>{criterion.score.toFixed(1)}</span></div><p className="mt-1 text-xs leading-5 text-slate-400">{criterion.comment}</p></div>)}</div>}</section></div>}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
