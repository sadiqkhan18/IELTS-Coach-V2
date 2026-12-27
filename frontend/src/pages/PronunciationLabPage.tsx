import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { analyzePronunciation, getPronunciationStatus } from '../services/api'
import type { PronunciationAssessment, PronunciationStatus } from '../types/api'

export function PronunciationLabPage() {
  const [status, setStatus] = useState<PronunciationStatus | null>(null)
  const [referenceText, setReferenceText] = useState('')
  const [variant, setVariant] = useState<'british' | 'american'>('british')
  const [file, setFile] = useState<File | null>(null)
  const [assessment, setAssessment] = useState<PronunciationAssessment | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isWorking, setIsWorking] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => { getPronunciationStatus().then(setStatus).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load pronunciation capability')) }, [])
  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); streamRef.current?.getTracks().forEach((track) => track.stop()) }, [])

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Upload an audio file instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }); setFile(new File([blob], 'pronunciation-recording.webm', { type: blob.type })); stream.getTracks().forEach((track) => track.stop()) }
      recorder.start(250); setRecordingSeconds(0); setIsRecording(true); timerRef.current = window.setInterval(() => setRecordingSeconds((current) => current + 1), 1000)
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function stopRecording() { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null; recorderRef.current?.stop(); recorderRef.current = null; setIsRecording(false) }
  async function submit() { if (!file || !referenceText.trim()) return; setError(''); setIsWorking(true); try { setAssessment(await analyzePronunciation(file, referenceText.trim(), variant)) } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Unable to analyze pronunciation') } finally { setIsWorking(false) } }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/speaking" className="text-sm font-bold text-slate-500 hover:text-slate-950">Speaking examiner</Link></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-violet-600">Phase 09 · Pronunciation Lab</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Practise clear, intelligible speech.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Record known text and review word alignment, pace, and pauses. The current capability is deliberately proxy-only; it does not judge accent quality or assign a phoneme score.</p>{status && <div className="mt-7 rounded-2xl bg-amber-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Capability: {status.capability}</p><p className="mt-2 text-sm leading-6 text-amber-900">{status.message}</p></div>}<div className="mt-8 grid gap-6 lg:grid-cols-[.9fr_1.1fr]"><section className="rounded-3xl border border-slate-200 bg-white p-7"><label className="text-sm font-bold text-slate-700">Reference text</label><textarea className="mt-2 min-h-48 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-7 outline-none focus:border-violet-500 focus:bg-white" value={referenceText} onChange={(event) => setReferenceText(event.target.value)} placeholder="Paste a short sentence or paragraph to practise aloud…" /><label className="mt-5 block text-sm font-bold text-slate-700">Reference variety</label><select className="mt-2 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm" value={variant} onChange={(event) => setVariant(event.target.value as 'british' | 'american')}><option value="british">British English</option><option value="american">American English</option></select><div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={`rounded-xl px-4 py-3 text-sm font-bold ${isRecording ? 'bg-rose-600 text-white' : 'bg-violet-600 text-white'}`}>{isRecording ? `Stop recording (${recordingSeconds}s)` : 'Record from microphone'}</button><span className="text-xs text-slate-400">or upload audio</span></div><input className="mt-3 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><button disabled={!file || !referenceText.trim() || isWorking} onClick={() => void submit()} className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isWorking ? 'Analyzing locally…' : 'Analyze pronunciation practice'}</button></section><section className="rounded-3xl bg-slate-950 p-7 text-white">{!assessment && <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm leading-6 text-slate-400">Your transcript alignment and timing feedback will appear here. No phoneme-level score will be shown.</div>}{assessment && <><p className="text-xs font-bold uppercase tracking-wide text-violet-300">Feedback-only result</p><div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Alignment", assessment.analysis.alignment_score], ["Fluency", assessment.analysis.fluency_score], ["Pace", `${assessment.analysis.pace_wpm} wpm`], ["Pauses", assessment.analysis.pause_count]].map(([label, value]) => <div key={String(label)} className="rounded-2xl bg-white/10 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-2 text-2xl font-extrabold text-violet-300">{value}{typeof value === 'number' && label !== 'Pauses' ? '%' : ''}</p></div>)}</div><h2 className="mt-7 text-lg font-bold">Transcript</h2><p className="mt-2 rounded-xl bg-white/10 p-4 text-sm leading-6 text-slate-200">{assessment.analysis.transcript || 'No speech was detected.'}</p><p className="mt-5 rounded-xl bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">{assessment.limitation}</p><div className="mt-6 grid gap-5 sm:grid-cols-2"><div><h3 className="text-sm font-bold text-violet-300">Strengths</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">{assessment.analysis.strengths.map((item) => <li key={item}>✓ {item}</li>)}</ul></div><div><h3 className="text-sm font-bold text-amber-300">Next practice</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">{assessment.analysis.improvements.map((item) => <li key={item}>→ {item}</li>)}</ul></div></div></>}</section></div>{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
