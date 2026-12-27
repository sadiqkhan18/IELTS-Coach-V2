import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { analyzeSpeech } from '../services/api'
import type { SpeechAnalysis } from '../types/api'

export function SpeechAnalyticsPage() {
  const [file, setFile] = useState<File | null>(null)
  const [referenceText, setReferenceText] = useState('')
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null)
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [recordingUrl, setRecordingUrl] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    if (recordingUrl) URL.revokeObjectURL(recordingUrl)
  }, [recordingUrl])

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('This browser does not support microphone recording. Please upload an audio file instead.')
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
        const extension = blob.type.includes('mp4') ? 'mp4' : 'webm'
        setFile(new File([blob], `browser-recording.${extension}`, { type: blob.type }))
        setRecordingUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start(250)
      setRecordingSeconds(0)
      setIsRecording(true)
      timerRef.current = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000)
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

  async function handleAnalyze() {
    if (!file || !referenceText.trim()) return
    setError('')
    setAnalysis(null)
    setIsWorking(true)
    try {
      setAnalysis(await analyzeSpeech(file, referenceText.trim()))
    } catch (analysisError) {
      setError(analysisError instanceof Error ? analysisError.message : 'Speaking analysis failed')
    } finally {
      setIsWorking(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/dashboard"><LogoMark /></Link>
          <div className="flex items-center gap-4 text-sm font-bold">
            <Link to="/speech" className="text-slate-500 hover:text-slate-950">Speech studio</Link>
            <Link to="/dashboard" className="text-slate-500 hover:text-slate-950">Dashboard</Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Phase 7 · Speaking analytics</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">See how your answer is landing.</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">Upload a response and compare its transcript with a reference answer. IELTS-Coach reports content alignment, pace, and pauses using your local Whisper timings.</p>
        <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">1 · Prepare</p>
            <h2 className="mt-3 text-2xl font-bold text-slate-950">Record against a prompt</h2>
            <label className="mt-6 block text-sm font-bold text-slate-700">Reference text</label>
            <textarea className="mt-2 min-h-40 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 outline-none focus:border-teal-500 focus:bg-white" value={referenceText} onChange={(event) => setReferenceText(event.target.value)} placeholder="Paste the IELTS answer or practice prompt you are responding to…" />
            <label className="mt-5 block text-sm font-bold text-slate-700">Audio recording</label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" onClick={isRecording ? stopRecording : startRecording} className={`rounded-xl px-4 py-2.5 text-sm font-bold ${isRecording ? 'bg-rose-600 text-white' : 'bg-teal-500 text-slate-950'}`}>{isRecording ? `Stop recording (${recordingSeconds}s)` : 'Record from microphone'}</button>
              {recordingUrl && <audio controls src={recordingUrl} className="h-10 max-w-full" />}
            </div>
            <input className="mt-2 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <button disabled={!file || !referenceText.trim() || isWorking} onClick={handleAnalyze} className="mt-5 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isWorking ? 'Analyzing locally…' : 'Analyze speaking'}</button>
            <p className="mt-4 text-xs leading-5 text-slate-400">Browser recordings are created locally with MediaRecorder. The current fallback is a transcript/timing proxy; phoneme-level analysis requires configured MFA resources.</p>
          </section>
          <section className="rounded-3xl bg-slate-950 p-7 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">2 · Review</p>
            {!analysis && <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-6 text-sm leading-6 text-slate-400">Your score, transcript, strengths, and next improvements will appear here after analysis.</div>}
            {analysis && <>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[["Overall", analysis.overall_score], ["Alignment", analysis.alignment_score], ["Fluency", analysis.fluency_score], ["Pace", `${analysis.pace_wpm} wpm`]].map(([label, value]) => <div key={String(label)} className="rounded-2xl bg-white/10 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p><p className="mt-2 text-2xl font-extrabold text-teal-300">{value}{typeof value === 'number' ? '%' : ''}</p></div>)}
              </div>
              <p className="mt-4 text-sm text-slate-400">Long pauses detected: <span className="font-bold text-white">{analysis.pause_count}</span></p>
              <p className="mt-2 text-xs text-slate-500">Pronunciation method: {analysis.pronunciation.method}</p>
              <h2 className="mt-7 text-lg font-bold">Transcript</h2>
              <p className="mt-2 rounded-xl bg-white/10 p-4 text-sm leading-6 text-slate-200">{analysis.transcript || 'No speech was detected.'}</p>
              <div className="mt-7 grid gap-6 sm:grid-cols-2">
                <div><h3 className="text-sm font-bold text-teal-300">Strengths</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">{analysis.strengths.map((item) => <li key={item}>✓ {item}</li>)}</ul></div>
                <div><h3 className="text-sm font-bold text-amber-300">Next improvements</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">{analysis.improvements.length ? analysis.improvements.map((item) => <li key={item}>• {item}</li>) : <li>Keep repeating the exercise with a new prompt.</li>}</ul></div>
              </div>
            </>}
          </section>
        </div>
        {error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
      </main>
    </div>
  )
}
