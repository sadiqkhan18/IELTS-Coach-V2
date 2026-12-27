import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { AlignmentEvidencePanel } from '../components/AlignmentEvidencePanel'
import { evaluateSpeakingAudio, evaluateSpeakingText, getSpeakingHistory, getSpeakingRecording, getSpeakingParts, synthesizeSpeech } from '../services/api'
import type { AlignedWord, ForcedAlignmentEvidence, SpeakingExaminerResponse, SpeakingHistoryItem, SpeakingPart } from '../types/api'

type RecordingState = 'idle' | 'recording' | 'paused'
let activeSpeakingAlignment: { evidence: ForcedAlignmentEvidence; words: AlignedWord[]; audioSrc: string | null } | null = null

function Waveform({ analyser, active }: { analyser: AnalyserNode | null; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !analyser || !active) return
    const context = canvas.getContext('2d')
    if (!context) return
    const values = new Uint8Array(analyser.fftSize)
    let frame = 0
    const draw = () => {
      analyser.getByteTimeDomainData(values)
      canvas.width = canvas.clientWidth * 2
      canvas.height = 96
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.strokeStyle = '#2dd4bf'
      context.lineWidth = 3
      context.beginPath()
      values.forEach((value, index) => {
        const x = (index / values.length) * canvas.width
        const y = ((value - 128) / 128) * 32 + canvas.height / 2
        if (index === 0) context.moveTo(x, y)
        else context.lineTo(x, y)
      })
      context.stroke()
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [active, analyser])

  return <canvas ref={canvasRef} className="h-24 w-full rounded-2xl bg-white/5" aria-label="Live microphone waveform" />
}

function ResultCard({ title, children }: { title: string; children: ReactNode }) {
  return <section className="rounded-2xl border border-white/10 bg-white/10 p-5"><h3 className="text-sm font-bold uppercase tracking-wide text-teal-300">{title}</h3><div className="mt-3 text-sm leading-6 text-slate-200">{children}</div>{title === 'Pronunciation checking' && activeSpeakingAlignment && <AlignmentEvidencePanel alignment={activeSpeakingAlignment.evidence} transcriptWords={activeSpeakingAlignment.words} audioSrc={activeSpeakingAlignment.audioSrc} />}</section>
}

export function SpeakingVoiceExaminerPage() {
  const [parts, setParts] = useState<SpeakingPart[]>([])
  const [selectedPart, setSelectedPart] = useState<1 | 2 | 3>(1)
  const [prompt, setPrompt] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [examinerUrl, setExaminerUrl] = useState<string | null>(null)
  const [recordingState, setRecordingState] = useState<RecordingState>('idle')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [preparationRemaining, setPreparationRemaining] = useState(0)
  const [manualTranscript, setManualTranscript] = useState('')
  const [showTextFallback, setShowTextFallback] = useState(false)
  const [result, setResult] = useState<SpeakingExaminerResponse | null>(null)
  const [turns, setTurns] = useState<SpeakingExaminerResponse[]>([])
  const [history, setHistory] = useState<SpeakingHistoryItem[]>([])
  const [historyAudioUrl, setHistoryAudioUrl] = useState<string | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)
  const preparationTimerRef = useRef<number | null>(null)

  useEffect(() => {
    getSpeakingParts().then((loadedParts) => {
      setParts(loadedParts)
      const first = loadedParts[0]
      setPrompt(first?.cue_cards[0] ?? first?.cue_card ?? first?.questions[0] ?? '')
    }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speaking topics'))
    getSpeakingHistory().then(setHistory).catch(() => undefined)
  }, [])

  const part = useMemo(() => parts.find((item) => item.part === selectedPart) ?? null, [parts, selectedPart])

  useEffect(() => {
    if (recordingState !== 'recording') return
    timerRef.current = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000)
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null }
  }, [recordingState])

  useEffect(() => {
    if (part && recordingState === 'recording' && recordingSeconds >= part.response_seconds) stopRecording()
  }, [recordingSeconds, recordingState, part])

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    void audioContextRef.current?.close()
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    if (examinerUrl) URL.revokeObjectURL(examinerUrl)
    if (historyAudioUrl) URL.revokeObjectURL(historyAudioUrl)
  }, [audioUrl, examinerUrl, historyAudioUrl])

  function setSelectedFile(nextFile: File | null) {
    setFile(nextFile)
    setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return nextFile ? URL.createObjectURL(nextFile) : null })
  }

  function choosePart(partNumber: 1 | 2 | 3) {
    const next = parts.find((item) => item.part === partNumber)
    setSelectedPart(partNumber)
    setPrompt(next?.cue_cards[0] ?? next?.cue_card ?? next?.questions[0] ?? '')
    setResult(null); setTurns([]); resetRecording(); setPreparationRemaining(0); setError('')
  }

  function chooseRandomTopic() {
    if (!part) return
    const options = part.part === 2 && part.cue_cards.length ? part.cue_cards : part.questions.length ? part.questions : [part.cue_card ?? '']
    setPrompt(options[Math.floor(Math.random() * options.length)])
    setResult(null); resetRecording()
  }

  function resetRecording() {
    if (recordingState !== 'idle') stopRecording()
    setSelectedFile(null); setRecordingSeconds(0); setManualTranscript('')
  }

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Use the optional transcript fallback.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      const audioContext = new AudioContext()
      const nextAnalyser = audioContext.createAnalyser()
      nextAnalyser.fftSize = 2048
      audioContext.createMediaStreamSource(stream).connect(nextAnalyser)
      chunksRef.current = []
      streamRef.current = stream; recorderRef.current = recorder; audioContextRef.current = audioContext; setAnalyser(nextAnalyser)
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        setSelectedFile(new File([blob], 'speaking-response.webm', { type: blob.type }))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start(250); setRecordingSeconds(0); setRecordingState('recording')
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function pauseRecording() { recorderRef.current?.pause(); setRecordingState('paused') }
  function resumeRecording() { recorderRef.current?.resume(); setRecordingState('recording') }
  function stopRecording() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    recorderRef.current = null; setRecordingState('idle'); setAnalyser(null)
  }

  function startPreparation() {
    if (!part || part.preparation_seconds <= 0) return
    if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current)
    setPreparationRemaining(part.preparation_seconds)
    preparationTimerRef.current = window.setInterval(() => setPreparationRemaining((remaining) => {
      if (remaining <= 1) { if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current); preparationTimerRef.current = null; return 0 }
      return remaining - 1
    }), 1000)
  }

  async function playPrompt() {
    if (!prompt) return
    try {
      const blob = await synthesizeSpeech(prompt)
      const url = URL.createObjectURL(blob)
      setExaminerUrl((current) => { if (current) URL.revokeObjectURL(current); return url })
      const audio = new Audio(url); await audio.play()
    } catch {
      if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(prompt))
    }
  }

  async function submit() {
    if (!prompt || (!file && !manualTranscript.trim())) return
    setError(''); setIsSubmitting(true)
    try {
      const response = file ? await evaluateSpeakingAudio(selectedPart, prompt, file) : await evaluateSpeakingText(selectedPart, prompt, manualTranscript.trim())
      activeSpeakingAlignment = response.forced_alignment ? { evidence: response.forced_alignment, words: response.speech_analysis.words, audioSrc: audioUrl } : null
      setResult(response); setTurns((current) => [...current, response]); setHistory((current) => [
        { session_id: response.session_id, part: selectedPart, prompt, transcript: response.transcript, score: response.feedback.overall_band, duration_seconds: Math.round(response.duration_seconds ?? 0), completed_at: new Date().toISOString(), recording_url: response.recording_url }, ...current,
      ])
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to analyze speaking') } finally { setIsSubmitting(false) }
  }

  function continueWithFollowUp() {
    const nextQuestion = result?.details.follow_up_questions[0]
    if (!nextQuestion) return
    setPrompt(nextQuestion); setResult(null); setSelectedFile(null); setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return null }); setManualTranscript(''); void playPrompt()
  }

  async function playHistory(sessionId: number) {
    try {
      const blob = await getSpeakingRecording(sessionId)
      setHistoryAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(blob) })
    } catch (historyError) { setError(historyError instanceof Error ? historyError.message : 'Unable to load previous recording') }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4 text-sm font-bold"><Link to="/pronunciation" className="text-slate-500 hover:text-slate-950">Pronunciation Lab</Link><Link to="/speech/analytics" className="text-slate-500 hover:text-slate-950">Speech analytics</Link></div></div></header><main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">AI Speaking Examiner</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Speak naturally. Review the evidence.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Use the microphone for IELTS Parts 1, 2, and 3. Faster-Whisper transcription and the configured local evaluator return coaching estimates with transcript and timing evidence.</p><div className="mt-8 flex flex-wrap gap-3">{([1, 2, 3] as const).map((item) => <button key={item} onClick={() => choosePart(item)} className={`rounded-full px-4 py-2.5 text-sm font-bold ${selectedPart === item ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>Part {item}</button>)}</div>{part && <div className="mt-8 grid gap-6 lg:grid-cols-[.82fr_1.18fr]"><section className="space-y-6"><div className="rounded-3xl border border-slate-200 bg-white p-7"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Part {part.part} · {part.title}</p><h2 className="mt-4 text-2xl font-bold text-slate-950">{prompt}</h2></div><button type="button" onClick={chooseRandomTopic} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Random topic</button></div>{part.bullet_points.length > 0 && <ul className="mt-5 space-y-2 text-sm leading-6 text-slate-500">{part.bullet_points.map((item) => <li key={item}>• {item}</li>)}</ul>}<div className="mt-6 flex flex-wrap items-center gap-3"><button type="button" onClick={() => void playPrompt()} className="rounded-xl bg-violet-100 px-4 py-3 text-sm font-bold text-violet-800">🔊 Hear examiner question</button>{part.preparation_seconds > 0 && <button type="button" onClick={startPreparation} className="rounded-xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-800">{preparationRemaining ? `Preparation ${preparationRemaining}s` : `Prepare (${part.preparation_seconds}s)`}</button>}</div>{examinerUrl && <audio controls className="mt-4 w-full" src={examinerUrl} aria-label="Examiner question playback" />}</div><div className="rounded-3xl border border-slate-200 bg-white p-7"><div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Speaking history</p><h2 className="mt-2 text-xl font-bold text-slate-950">Previous attempts</h2></div><span className="text-xs text-slate-400">{history.length} saved</span></div><div className="mt-4 space-y-3">{history.slice(0, 5).map((item) => <div key={item.session_id} className="rounded-xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-slate-800">Part {item.part ?? '—'} · Band {item.score?.toFixed(1) ?? '—'}</p>{item.recording_url && <button type="button" onClick={() => void playHistory(item.session_id)} className="text-xs font-bold text-teal-700">Play recording</button>}</div><p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{item.transcript}</p></div>)}{history.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Your saved speaking attempts will appear here.</p>}{historyAudioUrl && <audio controls className="w-full" src={historyAudioUrl} aria-label="Previous speaking recording playback" />}</div></div></section><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Voice response</p><p className="mt-2 text-sm text-slate-400">Suggested response time: {part.response_seconds}s</p><Waveform analyser={analyser} active={recordingState === 'recording'} /><div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={() => void startRecording()} disabled={recordingState !== 'idle'} className="rounded-xl bg-teal-400 px-4 py-3 text-sm font-bold text-slate-950 disabled:opacity-40">Start recording</button><button type="button" onClick={recordingState === 'paused' ? resumeRecording : pauseRecording} disabled={recordingState === 'idle'} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">{recordingState === 'paused' ? 'Resume' : 'Pause'}</button><button type="button" onClick={stopRecording} disabled={recordingState === 'idle'} className="rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-40">Stop</button><span className="self-center text-sm text-slate-400">{Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')} {recordingState === 'paused' ? 'paused' : ''}</span></div>{audioUrl && <audio controls className="mt-5 w-full" src={audioUrl} aria-label="Your speaking recording playback" />}<div className="mt-4 flex flex-wrap gap-3"><label className="cursor-pointer rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-slate-200">Upload recording<input className="sr-only" type="file" accept="audio/*" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} /></label><button type="button" onClick={resetRecording} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-slate-200">Retake</button></div><button type="button" disabled={(!file && !manualTranscript.trim()) || isSubmitting} onClick={() => void submit()} className="mt-5 w-full rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">{isSubmitting ? 'Transcribing and analyzing…' : 'Analyze My Speaking'}</button><button type="button" onClick={() => setShowTextFallback((shown) => !shown)} className="mt-5 text-xs font-bold text-slate-400 underline">{showTextFallback ? 'Hide' : 'Use'} optional transcript fallback</button>{showTextFallback && <textarea className="mt-3 min-h-28 w-full rounded-xl border border-white/10 bg-white/10 px-4 py-3 text-sm text-white outline-none focus:border-teal-400" value={manualTranscript} onChange={(event) => setManualTranscript(event.target.value)} placeholder="Use only when microphone/STT is unavailable…" />}{result && <div className="mt-8 space-y-4"><div className="rounded-2xl bg-teal-400/15 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-300">Estimated coaching band</p><p className="mt-2 text-5xl font-extrabold">{result.feedback.overall_band.toFixed(1)}</p><p className="mt-3 text-sm leading-6 text-slate-300">{result.feedback.summary}</p></div><ResultCard title="Speech transcript"><p>{result.transcript}</p></ResultCard><ResultCard title="Pronunciation checking"><p>{String(result.details.pronunciation.message ?? 'Pronunciation evidence unavailable.')}</p><p className="mt-2 text-xs text-amber-200">Phoneme correctness and accent scoring are not enabled.</p></ResultCard><ResultCard title="Grammar mistakes"><ul className="space-y-2">{result.details.grammar_findings.length ? result.details.grammar_findings.map((finding, index) => <li key={`${finding.evidence}-${index}`}><span className="font-bold text-amber-200">{finding.evidence}</span> — {finding.correction}</li>) : result.feedback.grammar_notes.map((note) => <li key={note}>{note}</li>)}</ul></ResultCard><ResultCard title="Fluency and coherence"><p>{String(result.details.fluency.status)} · alignment {result.speech_analysis.alignment_score}% · pauses {result.speech_analysis.pause_count}</p><p className="mt-2">{result.speech_analysis.strengths.join(' ')}</p></ResultCard><ResultCard title="Fillers and speaking speed"><p>{result.details.filler_words.length ? `Detected fillers: ${result.details.filler_words.join(', ')}` : 'No configured filler pattern was detected.'}</p><p className="mt-2">Speaking speed: {result.details.speaking_speed_wpm} WPM</p></ResultCard><ResultCard title="Vocabulary analysis"><p>{String(result.details.vocabulary.word_count)} words · unique-word ratio {String(result.details.vocabulary.unique_word_ratio)}</p><p className="mt-2">Notable terms: {((result.details.vocabulary.notable_terms as string[] | undefined) ?? []).join(', ') || 'Unavailable'}</p></ResultCard><ResultCard title="Illustrative sample answer">{result.details.sample_answer ? <p>{result.details.sample_answer}</p> : <p className="text-amber-200">Unavailable because Qwen3 was not available for this request.</p>}<p className="mt-2 text-xs text-amber-200">This is illustrative coaching material, not an official Band 9 answer.</p></ResultCard><ResultCard title="Follow-up question">{result.details.follow_up_questions.length ? <><p>{result.details.follow_up_questions[0]}</p><button type="button" onClick={continueWithFollowUp} className="mt-3 rounded-lg bg-teal-400 px-3 py-2 text-xs font-bold text-slate-950">Answer follow-up by voice</button></> : <p>Unavailable for this attempt.</p>}</ResultCard><ResultCard title="Assessment limitation"><p>{result.feedback.uncertainty ?? 'This result is a coaching estimate.'}</p></ResultCard></div>}</section></div>}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
