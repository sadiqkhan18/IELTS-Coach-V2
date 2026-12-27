import { useEffect, useRef, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { analyzeSpeech } from '../services/api'
import { fileFromRecording, validateAudioFile } from '../services/audio'
import type { SpeechAnalysis } from '../types/api'

export function SpeechAnalyticsRedesignPage() {
  const [file, setFile] = useState<File | null>(null)
  const [referenceText, setReferenceText] = useState('')
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null)
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); streamRef.current?.getTracks().forEach((track) => track.stop()); if (recordingUrl) URL.revokeObjectURL(recordingUrl) }, [recordingUrl])

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Upload an audio file instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }); const nextFile = fileFromRecording(blob, 'speech-analytics-recording.webm'); if (!nextFile) { setError('No audio was captured. Please record again.'); setIsRecording(false); stream.getTracks().forEach((track) => track.stop()); return } setFile(nextFile); setRecordingUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(blob) }); stream.getTracks().forEach((track) => track.stop()) }
      recorder.onerror = () => { setError('The browser stopped recording unexpectedly. Please try again.'); setIsRecording(false); stream.getTracks().forEach((track) => track.stop()) }
      recorder.start(250); setRecordingSeconds(0); setIsRecording(true); timerRef.current = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000)
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function stopRecording() { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null; if (recorderRef.current?.state === 'recording') recorderRef.current.requestData(); if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop(); recorderRef.current = null; setIsRecording(false) }

  async function handleAnalyze() {
    if (!file || !referenceText.trim()) { setError('Add a reference answer and recording before analysis.'); return }
    const fileError = validateAudioFile(file)
    if (fileError) { setError(fileError); return }
    setError(''); setAnalysis(null); setIsWorking(true)
    try { setAnalysis(await analyzeSpeech(file, referenceText.trim())) } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Speaking analysis failed') } finally { setIsWorking(false) }
  }

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Speech analytics · timing evidence" title="See how your answer is landing." description="Compare a recording with reference text using transcript alignment, pace, pauses, strengths, and next improvements. These are coaching signals, not phoneme-level pronunciation scores." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/speech')}>Open Speech studio</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Prepare</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Record against a prompt</h2><label htmlFor="analytics-reference" className="mt-6 block text-sm font-bold text-[var(--shell-ink)]">Reference text</label><textarea id="analytics-reference" className="mt-2 min-h-40 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-3 text-sm leading-6 text-[var(--shell-ink)] outline-none placeholder:text-[var(--shell-muted)] focus:border-[var(--shell-action)]" value={referenceText} onChange={(event) => setReferenceText(event.target.value)} placeholder="Paste the answer or practice text you are responding to…" /><label htmlFor="analytics-audio" className="mt-5 block text-sm font-bold text-[var(--shell-ink)]">Audio recording</label><div className="mt-2 flex flex-wrap items-center gap-3"><PrimaryButton type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={isRecording ? 'bg-rose-600 text-white' : ''}>{isRecording ? `Stop recording · ${recordingSeconds}s` : 'Record from microphone'}</PrimaryButton>{recordingUrl && <audio controls src={recordingUrl} className="h-10 max-w-full" aria-label="Speech analytics recording playback" />}</div><input id="analytics-audio" className="mt-3 block w-full rounded-lg border border-dashed border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-4 text-sm text-[var(--shell-muted)]" type="file" accept="audio/*" onChange={(event) => { const next = event.target.files?.[0] ?? null; setFile(next); setRecordingUrl((current) => { if (current) URL.revokeObjectURL(current); return next ? URL.createObjectURL(next) : null }) }} /><PrimaryButton type="button" disabled={!file || !referenceText.trim() || isWorking} onClick={() => void handleAnalyze()} className="mt-5">{isWorking ? 'Analyzing…' : 'Analyze speaking'}</PrimaryButton><p className="mt-4 text-xs leading-5 text-[var(--shell-muted)]">Browser recordings are created locally with MediaRecorder. MFA resources are not required for this transcript/timing proxy.</p></Panel><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Review</p>{!analysis && <div className="mt-6"><EmptyState title="No response analyzed yet" description="Your transcript, timing signals, strengths, and next improvements will appear here after analysis." /></div>}{analysis && <div className="mt-6"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Overall signal', analysis.overall_score.toFixed(1)], ['Alignment', `${analysis.alignment_score}%`], ['Fluency', analysis.fluency_score.toFixed(1)], ['Pace', `${analysis.pace_wpm} WPM`]].map(([label, value]) => <div key={label} className="rounded-lg bg-[var(--shell-control)] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">{label}</p><p className="mt-2 text-xl font-extrabold text-[var(--shell-ink)]">{value}</p></div>)}</div><p className="mt-4 text-sm text-[var(--shell-muted)]">Long pauses detected: <span className="font-bold text-[var(--shell-ink)]">{analysis.pause_count}</span> · pronunciation method: {analysis.pronunciation.method}</p><h2 className="mt-7 text-lg font-bold text-[var(--shell-ink)]">Transcript</h2><p className="mt-2 rounded-lg bg-[var(--shell-control)] p-4 text-sm leading-6 text-[var(--shell-muted)]">{analysis.transcript || 'No speech was detected.'}</p><div className="mt-7 grid gap-6 sm:grid-cols-2"><div><h3 className="text-sm font-bold text-[var(--shell-action)]">Strengths</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--shell-muted)]">{analysis.strengths.length ? analysis.strengths.map((item) => <li key={item}>✓ {item}</li>) : <li>No strength signal returned.</li>}</ul></div><div><h3 className="text-sm font-bold text-amber-700">Next improvements</h3><ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--shell-muted)]">{analysis.improvements.length ? analysis.improvements.map((item) => <li key={item}>• {item}</li>) : <li>Repeat the exercise with a new prompt.</li>}</ul></div></div><p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">This analysis uses transcript/timing evidence. It is not a validated pronunciation score or official IELTS result.</p></div>}</Panel></div>
  </PageFrame>
}
