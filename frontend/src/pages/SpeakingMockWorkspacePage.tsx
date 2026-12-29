import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { completeSpeakingMock, evaluateSpeakingAudio, evaluateSpeakingText, getSpeakingParts, synthesizeSpeech } from '../services/api'
import type { SpeakingExaminerResponse, SpeakingPart } from '../types/api'
import { formatMetric } from '../utils/formatMetric'

type MockTurn = { id: string; part: 1 | 2 | 3; prompt: string; title: string; preparationSeconds: number; responseSeconds: number; bulletPoints: string[]; response: SpeakingExaminerResponse | null; transcriptDraft: string }
type RecordingState = 'idle' | 'recording' | 'paused'
const DRAFT_KEY = 'ielts_coach_speaking_mock_drafts:v1'

function draftKey(turn: Pick<MockTurn, 'part' | 'prompt'>) { return `${turn.part}:${turn.prompt}` }

function loadDrafts(): Record<string, string> {
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? '{}') as Record<string, string> } catch { return {} }
}

function makeTurns(parts: SpeakingPart[], savedDrafts: Record<string, string>): MockTurn[] {
  const part1 = parts.find((item) => item.part === 1)
  const part2 = parts.find((item) => item.part === 2)
  const part3 = parts.find((item) => item.part === 3)
  const definitions = [
    { part: 1 as const, partData: part1, prompt: part1?.questions[0], responseSeconds: 60 },
    { part: 1 as const, partData: part1, prompt: part1?.questions[1] ?? part1?.questions[0], responseSeconds: 60 },
    { part: 1 as const, partData: part1, prompt: part1?.questions[2] ?? part1?.questions[0], responseSeconds: 60 },
    { part: 1 as const, partData: part1, prompt: part1?.questions[3] ?? part1?.questions[0], responseSeconds: 60 },
    { part: 2 as const, partData: part2, prompt: part2?.cue_cards[0] ?? part2?.cue_card },
    { part: 3 as const, partData: part3, prompt: part3?.questions[0], responseSeconds: 90 },
    { part: 3 as const, partData: part3, prompt: part3?.questions[1] ?? part3?.questions[0], responseSeconds: 90 },
    { part: 3 as const, partData: part3, prompt: part3?.questions[2] ?? part3?.questions[0], responseSeconds: 90 },
    { part: 3 as const, partData: part3, prompt: part3?.questions[3] ?? part3?.questions[0], responseSeconds: 90 },
  ]
  return definitions.filter((item): item is typeof item & { partData: SpeakingPart; prompt: string } => Boolean(item.partData && item.prompt)).map((item, index) => ({
    id: `turn-${index + 1}-${item.part}-${item.prompt}`,
    part: item.part,
    prompt: item.prompt,
    title: item.partData.title,
    preparationSeconds: item.partData.preparation_seconds,
    responseSeconds: item.responseSeconds ?? item.partData.response_seconds,
    bulletPoints: item.partData.bullet_points,
    response: null,
    transcriptDraft: savedDrafts[draftKey({ part: item.part, prompt: item.prompt })] ?? '',
  }))
}

function FeedbackSummary({ response }: { response: SpeakingExaminerResponse }) {
  return <div className="mt-5 space-y-4"><div className="rounded-2xl bg-teal-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-teal-700">Coaching estimate</p><p className="mt-2 text-4xl font-extrabold text-slate-950">{formatMetric(response.feedback.overall_band)}</p><p className="mt-2 text-sm leading-6 text-slate-600">{response.feedback.summary}</p><p className="mt-2 text-xs font-semibold text-teal-800">Not an official IELTS score.</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Transcript</p><p className="mt-2 text-sm leading-6 text-slate-700">{response.transcript}</p></div><div className="grid gap-3 sm:grid-cols-2">{response.feedback.criteria.map((criterion) => <div key={criterion.name} className="rounded-xl border border-slate-200 bg-white p-3"><div className="flex justify-between gap-2"><p className="text-xs font-bold text-slate-800">{criterion.name}</p><span className="text-xs font-bold text-teal-700">{formatMetric(criterion.score)}</span></div><p className="mt-1 text-xs leading-5 text-slate-500">{criterion.comment}</p></div>)}</div><p className="rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-900">{response.feedback.uncertainty ?? 'This is a coaching estimate from transcript and timing evidence.'}</p></div>
}

export function SpeakingMockWorkspacePage() {
  const [turns, setTurns] = useState<MockTurn[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [preparationRemaining, setPreparationRemaining] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)
  const [complete, setCompleteState] = useState(false)
  const [mockSummary, setMockSummary] = useState<{ summary: string; uncertainty: string; mean_coaching_band: number | null } | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const preparationTimerRef = useRef<number | null>(null)
  const turn = turns[activeIndex] ?? null
  const completedTurns = useMemo(() => turns.filter((item) => item.response), [turns])

  useEffect(() => {
    getSpeakingParts().then((loaded) => setTurns(makeTurns(loaded, loadDrafts()))).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load Speaking mock topics'))
  }, [])

  useEffect(() => {
    if (recordingState !== 'recording' || !turn) return undefined
    timerRef.current = window.setInterval(() => setRecordingSeconds((current) => { const next = current + 1; if (next >= turn.responseSeconds) stopRecording(); return next }), 1000)
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null }
  }, [recordingState, turn])

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current); streamRef.current?.getTracks().forEach((track) => track.stop()); if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  function clearRecording() {
    if (recordingState !== 'idle') stopRecording()
    setFile(null); setRecordingSeconds(0); setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return null })
  }

  function chooseTurn(index: number) { clearRecording(); setActiveIndex(index); setPreparationRemaining(0); setError('') }

  function startPreparation() {
    if (!turn || turn.preparationSeconds <= 0) return
    if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current)
    setPreparationRemaining(turn.preparationSeconds)
    preparationTimerRef.current = window.setInterval(() => setPreparationRemaining((current) => { if (current <= 1) { if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current); preparationTimerRef.current = null; return 0 } return current - 1 }), 1000)
  }

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Use the transcript fallback for this mock turn.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }); const nextFile = new File([blob], 'speaking-mock-turn.webm', { type: blob.type }); setFile(nextFile); setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(nextFile) }); stream.getTracks().forEach((track) => track.stop()) }
      recorder.start(250); setRecordingSeconds(0); setRecordingState('recording')
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function pauseRecording() { recorderRef.current?.pause(); setRecordingState('paused') }
  function resumeRecording() { recorderRef.current?.resume(); setRecordingState('recording') }
  function stopRecording() { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null; if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); recorderRef.current = null; setRecordingState('idle') }

  function updateTranscriptDraft(value: string) {
    if (!turn) return
    setTurns((current) => current.map((item, index) => index === activeIndex ? { ...item, transcriptDraft: value } : item))
    const saved = loadDrafts(); saved[draftKey(turn)] = value; localStorage.setItem(DRAFT_KEY, JSON.stringify(saved)); setError('')
  }

  async function analyzeTurn() {
    if (!turn || (!file && !turn.transcriptDraft.trim())) { setError('Record this turn or enter a transcript fallback before analyzing it.'); return }
    setWorking(true); setError('')
    try {
      const response = file ? await evaluateSpeakingAudio(turn.part, turn.prompt, file) : await evaluateSpeakingText(turn.part, turn.prompt, turn.transcriptDraft.trim())
      setTurns((current) => current.map((item, index) => index === activeIndex ? { ...item, response } : item))
      clearRecording()
    } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Unable to analyze this Speaking turn') } finally { setWorking(false) }
  }

  async function finishMock() {
    if (!allCompleted) return
    setWorking(true); setError('')
    try {
      const summary = await completeSpeakingMock({ turns: turns.map((item) => ({ part: item.part, prompt: item.prompt, transcript: item.response?.transcript ?? item.transcriptDraft, evidence_mode: item.response?.recording_url ? 'audio' : 'text', session_id: item.response?.session_id ?? null, score: item.response?.feedback.overall_band ?? null })), duration_seconds: turns.reduce((total, item) => total + item.responseSeconds, 0), attempt_id: `speaking-mock-${Date.now()}-${Math.random().toString(36).slice(2)}` })
      setMockSummary(summary); setCompleteState(true)
    } catch (completeError) { setError(completeError instanceof Error ? completeError.message : 'Unable to save the Speaking mock summary') } finally { setWorking(false) }
  }

  async function playExaminerPrompt() {
    if (!turn) return
    try {
      const blob = await synthesizeSpeech(turn.prompt)
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audio.onended = () => URL.revokeObjectURL(url)
      await audio.play()
    } catch { if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(turn.prompt)) }
  }

  function resetMock() {
    clearRecording(); setTurns((current) => current.map((item) => ({ ...item, response: null, transcriptDraft: '' }))); localStorage.removeItem(DRAFT_KEY); setActiveIndex(0); setCompleteState(false); setMockSummary(null); setError('')
  }

  const averageBand = mockSummary?.mean_coaching_band ?? (completedTurns.length ? completedTurns.reduce((sum, item) => sum + (item.response?.feedback.overall_band ?? 0), 0) / completedTurns.length : null)
  const allCompleted = turns.length > 0 && completedTurns.length === turns.length
  function setComplete(next: boolean) { if (next) void finishMock(); else setCompleteState(false) }
  if (complete && allCompleted) return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/speaking" className="text-sm font-bold text-teal-700">Single-turn examiner</Link></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><div className="rounded-3xl bg-teal-50 p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Speaking mock complete</p><h1 className="mt-3 text-4xl font-extrabold text-slate-950">Mean coaching band {formatMetric(averageBand)}</h1><p className="mt-3 text-sm leading-6 text-slate-700">This mean is calculated from the {completedTurns.length} completed turn estimates. It is a practice summary, not an official IELTS Speaking score.</p></div><div className="mt-7 space-y-5">{turns.map((item, index) => <section key={item.id} className="rounded-3xl border border-slate-200 bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Turn {index + 1} · Part {item.part}</p><h2 className="mt-2 text-xl font-bold text-slate-950">{item.prompt}</h2></div><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">Band {formatMetric(item.response?.feedback.overall_band)}</span></div>{item.response && <FeedbackSummary response={item.response} />}</section>)}</div><div className="mt-7 flex gap-3"><button onClick={resetMock} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Start new Speaking mock</button><Link to="/speaking" className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700">Open single-turn examiner</Link></div></main></div>

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">Turn {turns.length ? activeIndex + 1 : 0}/{turns.length}</span><Link to="/speaking" className="text-sm font-bold text-slate-500">Single-turn examiner</Link></div></div></header><main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Speaking mock · Parts 1–3</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Complete a structured Speaking mock.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Each turn uses the existing authenticated examiner. Audio is transcribed and saved by the backend; transcript fallback remains explicitly labelled and pronunciation scoring stays disabled.</p>{error && <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}{turn && <><div className="mt-7 flex flex-wrap gap-2">{turns.map((item, index) => <button key={item.id} onClick={() => chooseTurn(index)} className={`rounded-full px-4 py-2.5 text-xs font-bold ${activeIndex === index ? 'bg-slate-950 text-white' : item.response ? 'bg-emerald-100 text-emerald-800' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Turn {index + 1} · Part {item.part}{item.response ? ' ✓' : ''}</button>)}</div><div className="mt-7 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]"><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Part {turn.part} · {turn.title}</p><h2 className="mt-5 text-2xl font-bold leading-8">{turn.prompt}</h2>{turn.bulletPoints.length > 0 && <ul className="mt-5 space-y-2 text-sm leading-6 text-slate-300">{turn.bulletPoints.map((item) => <li key={item}>• {item}</li>)}</ul>}<div className="mt-7 rounded-xl bg-white/10 p-4 text-sm text-slate-300">Response time: {turn.responseSeconds} seconds.{turn.preparationSeconds ? ` Preparation: ${turn.preparationSeconds} seconds.` : ''}</div>{turn.preparationSeconds > 0 && <button onClick={startPreparation} className="mt-4 rounded-xl bg-amber-300 px-4 py-3 text-sm font-bold text-slate-950">{preparationRemaining ? `Preparation ${preparationRemaining}s` : `Start ${turn.preparationSeconds}s preparation`}</button>}</section><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Turn response</p><div className="mt-4 flex flex-wrap gap-3"><button onClick={() => void startRecording()} disabled={recordingState !== 'idle' || working} className="rounded-xl bg-teal-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-40">Start recording</button><button onClick={recordingState === 'paused' ? resumeRecording : pauseRecording} disabled={recordingState === 'idle'} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold disabled:opacity-40">{recordingState === 'paused' ? 'Resume' : 'Pause'}</button><button onClick={stopRecording} disabled={recordingState === 'idle'} className="rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold disabled:opacity-40">Stop</button><span className="self-center text-sm text-slate-400">{recordingSeconds}s / {turn.responseSeconds}s</span></div>{audioUrl && <audio controls className="mt-5 w-full" src={audioUrl} aria-label="Speaking mock recording" />}<div className="mt-5"><label className="text-xs font-bold uppercase tracking-wide text-slate-400" htmlFor="speaking-transcript">Optional transcript fallback</label><textarea id="speaking-transcript" value={turn.transcriptDraft} onChange={(event) => updateTranscriptDraft(event.target.value)} className="mt-2 min-h-32 w-full rounded-xl border border-white/10 bg-white/10 px-4 py-3 text-sm leading-6 text-white outline-none focus:border-teal-400" placeholder="Use only if microphone/STT is unavailable..." /></div><button onClick={() => void analyzeTurn()} disabled={working || (!file && !turn.transcriptDraft.trim())} className="mt-5 w-full rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-50">{working ? 'Transcribing and analyzing...' : 'Analyze this turn'}</button>{turn.response && <FeedbackSummary response={turn.response} />}</section></div><div className="mt-6 flex flex-wrap justify-between gap-3"><button onClick={() => chooseTurn(Math.max(activeIndex - 1, 0))} disabled={activeIndex === 0} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-600 disabled:opacity-40">Previous turn</button>{allCompleted ? <button onClick={() => setComplete(true)} className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white">Finish mock</button> : <button onClick={() => chooseTurn(Math.min(activeIndex + 1, turns.length - 1))} disabled={activeIndex === turns.length - 1} className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:opacity-40">Next turn</button>}</div></>}</main></div>
}
