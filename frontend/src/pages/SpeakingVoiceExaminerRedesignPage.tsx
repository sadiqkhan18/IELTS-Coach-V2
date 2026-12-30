import { Component, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { AlignmentEvidencePanel } from '../components/AlignmentEvidencePanel'
import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { evaluateSpeakingAudio, evaluateSpeakingText, getAlignmentJob, getSpeakingCatalog, getSpeakingHistory, getSpeakingMistakes, getSpeakingParts, getSpeakingRecording, reanalyzeSpeakingSession, saveSpeakingDifficultWord, synthesizeSpeech } from '../services/api'
import { fileFromRecording, validateAudioFile } from '../services/audio'
import { speakSyntheticText } from '../services/speechPlayback'
import type { AlignedWord, SpeakingCatalog, SpeakingExaminerResponse, SpeakingHistoryItem, SpeakingMistake, SpeakingPart } from '../types/api'

type RecordingState = 'idle' | 'recording' | 'paused'

function formatMetric(value: number | null | undefined, digits = 1): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : 'Not available'
}

class SpeakingResultBoundary extends Component<{ children: ReactNode; onRetry: () => void }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900" role="alert"><p className="font-bold">Some speaking feedback could not be displayed.</p><p className="mt-1">Your recording and selected question are still available. Retry the result view or submit again if needed.</p><button type="button" className="mt-3 rounded-lg bg-[var(--shell-action)] px-3 py-2 text-xs font-bold text-white" onClick={() => { this.setState({ hasError: false }); this.props.onRetry() }}>Retry result view</button></div>
    }
    return this.props.children
  }
}

function formatSeconds(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function Waveform({ analyser, active }: { analyser: AnalyserNode | null; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !analyser || !active) return undefined
    const context = canvas.getContext('2d')
    if (!context) return undefined
    const values = new Uint8Array(analyser.fftSize)
    let frame = 0
    const draw = () => {
      analyser.getByteTimeDomainData(values)
      canvas.width = Math.max(1, canvas.clientWidth * 2)
      canvas.height = 96
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.strokeStyle = '#0f766e'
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

  return <canvas ref={canvasRef} className="h-24 w-full rounded-xl bg-[var(--shell-control)]" aria-label="Live microphone waveform" />
}

function EvidenceCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4">
      <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">{title}</h3>
      <div className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">{children}</div>
    </section>
  )
}

function SpeakingResult({ result, audioUrl, onFollowUp, onSaveWord }: { result: SpeakingExaminerResponse; audioUrl: string | null; onFollowUp: () => void; onSaveWord: (word: string) => void }) {
  const transcriptWords: AlignedWord[] = result.speech_analysis.words ?? []
  return (
    <div className="space-y-4" aria-label="Speaking assessment results">
      <div className="rounded-xl border border-teal-200 bg-teal-50 p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-700">Estimated coaching band</p>
            <p className="mt-2 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">{formatMetric(result.feedback.overall_band)}</p>
          </div>
          <p className="max-w-md text-sm leading-6 text-teal-900">{result.feedback.summary}</p>
        </div>
        <p className="mt-4 text-xs leading-5 text-teal-800">This is a coaching estimate, not an official IELTS result. Audio analysis status: {result.feedback.assessment_status ?? 'estimated'}.</p>
        {result.feedback.score_unavailable_reason && <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{result.feedback.score_unavailable_reason}</p>}
      </div>

      <EvidenceCard title="Transcript">
        <p className="whitespace-pre-wrap text-[var(--shell-ink)]">{result.transcript || 'No transcript was returned.'}</p>
        <p className="mt-3 text-xs">Recorded duration: {formatMetric(result.duration_seconds)} seconds</p>
      </EvidenceCard>

      <EvidenceCard title="Criterion signals">
        <div className="grid gap-3 sm:grid-cols-2">
          {result.feedback.criteria.map((criterion) => (
            <div key={criterion.name} className="rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] p-3">
              <div className="flex items-center justify-between gap-3"><span className="font-semibold text-[var(--shell-ink)]">{criterion.name}</span><span className="font-bold text-[var(--shell-action)]">{formatMetric(criterion.score)}</span></div>
              <p className="mt-1 text-xs leading-5">{criterion.comment}</p>
            </div>
          ))}
        </div>
      </EvidenceCard>

      <EvidenceCard title="Fluency and vocabulary evidence">
        <p>{String(result.details.fluency.status)} · {result.speech_analysis.alignment_score}% transcript alignment · {result.speech_analysis.pause_count} pauses</p>
        <p className="mt-2">Speaking speed: {result.details.speaking_speed_wpm} WPM · {String(result.details.vocabulary.word_count)} words · unique-word ratio {String(result.details.vocabulary.unique_word_ratio)}</p>
        {result.speech_analysis.strengths.length > 0 && <p className="mt-2">Strengths: {result.speech_analysis.strengths.join(' ')}</p>}
        {result.speech_analysis.improvements.length > 0 && <p className="mt-2">Next focus: {result.speech_analysis.improvements.join(' ')}</p>}
      </EvidenceCard>

      <EvidenceCard title="Grammar findings">
        {result.details.grammar_findings.length > 0 ? <ul className="space-y-3">{result.details.grammar_findings.map((finding, index) => <li key={`${finding.evidence}-${index}`} className="rounded-lg border border-amber-200 bg-amber-50 p-3"><p><span className="font-semibold text-[var(--shell-ink)]">{finding.evidence}</span> → {finding.correction}</p><p className="mt-1 text-xs">Evidence offset: {finding.character_start ?? 'unavailable'}–{finding.character_end ?? 'unavailable'} · transcript-supported rule-based correction.</p><button type="button" className="mt-2 text-xs font-bold text-[var(--shell-action)] underline" onClick={() => onSaveWord(String(finding.evidence))}>Save difficult phrase</button></li>)}</ul> : <p>No configured grammar finding was returned for this response.</p>}
      </EvidenceCard>

      <EvidenceCard title="Pronunciation evidence">
        <p>{String(result.details.pronunciation.message ?? 'Pronunciation evidence is unavailable.')}</p>
        <p className="mt-2 text-xs text-amber-700">MFA boundaries and transcript alignment are evidence only. Word-level and phoneme-level pronunciation correctness scores remain disabled.</p>
        {result.forced_alignment && <AlignmentEvidencePanel alignment={result.forced_alignment} transcriptWords={transcriptWords} audioSrc={audioUrl} />}
      </EvidenceCard>

      <EvidenceCard title="Coaching feedback">
        {result.feedback.improvements.length > 0 && <ul className="list-disc space-y-1 pl-5">{result.feedback.improvements.map((item) => <li key={item}>{item}</li>)}</ul>}
        {result.feedback.vocabulary_notes.length > 0 && <p className="mt-3">Vocabulary: {result.feedback.vocabulary_notes.join(' ')}</p>}
        {result.feedback.grammar_notes.length > 0 && <p className="mt-3">Grammar: {result.feedback.grammar_notes.join(' ')}</p>}
      </EvidenceCard>

      <EvidenceCard title="Follow-up question">
        {result.details.follow_up_questions.length > 0 ? <><p className="text-[var(--shell-ink)]">{result.details.follow_up_questions[0]}</p><PrimaryButton type="button" className="mt-3" onClick={onFollowUp}>Answer follow-up by voice</PrimaryButton></> : <p>No follow-up question was returned for this attempt.</p>}
      </EvidenceCard>

      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{result.feedback.uncertainty ?? 'Keep this result as practice feedback. It should not be used as an official IELTS score.'}</p>
    </div>
  )
}

export function SpeakingVoiceExaminerRedesignPage() {
  const [parts, setParts] = useState<SpeakingPart[]>([])
  const [catalog, setCatalog] = useState<SpeakingCatalog | null>(null)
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
  const [history, setHistory] = useState<SpeakingHistoryItem[]>([])
  const [mistakes, setMistakes] = useState<SpeakingMistake[]>([])
  const [historyAudioUrl, setHistoryAudioUrl] = useState<string | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [reanalyzingSessionId, setReanalyzingSessionId] = useState<number | null>(null)
  const [analysisStage, setAnalysisStage] = useState<'idle' | 'uploading' | 'transcribing' | 'feedback' | 'alignment' | 'completed' | 'failed'>('idle')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const audioContextRef = useRef<AudioContext | null>(null)
  const timerRef = useRef<number | null>(null)
  const preparationTimerRef = useRef<number | null>(null)

  useEffect(() => {
    Promise.all([getSpeakingParts(), getSpeakingHistory(), getSpeakingMistakes().catch(() => []), getSpeakingCatalog().catch(() => null)]).then(([loadedParts, loadedHistory, loadedMistakes, loadedCatalog]) => {
      setCatalog(loadedCatalog)
      const expandedParts = loadedCatalog ? loadedParts.map((item) => item.part === 1 ? { ...item, questions: loadedCatalog.part_1.map((entry) => entry.prompt) } : item.part === 2 ? { ...item, cue_card: loadedCatalog.part_2[0]?.prompt ?? item.cue_card, cue_cards: loadedCatalog.part_2.map((entry) => entry.prompt), bullet_points: loadedCatalog.part_2[0]?.bullet_points ?? item.bullet_points } : { ...item, questions: loadedCatalog.part_3.map((entry) => entry.prompt) }) : loadedParts
      setParts(expandedParts)
      setHistory(loadedHistory)
      setMistakes(loadedMistakes)
      const first = loadedParts[0]
      setPrompt(first?.cue_cards[0] ?? first?.cue_card ?? first?.questions[0] ?? '')
    }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speaking topics')).finally(() => setIsLoading(false))
  }, [])

  const part = useMemo(() => parts.find((item) => item.part === selectedPart) ?? null, [parts, selectedPart])
  const topicOptions = useMemo(() => part ? (part.part === 2 && part.cue_cards.length ? part.cue_cards : part.questions) : [], [part])

  useEffect(() => {
    if (recordingState !== 'recording') return undefined
    timerRef.current = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000)
    return () => { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null }
  }, [recordingState])

  useEffect(() => {
    if (recordingState === 'recording' && part && recordingSeconds >= part.response_seconds) stopRecording()
  }, [recordingSeconds, recordingState, part])

  function closeAudioContext() {
    const context = audioContextRef.current
    audioContextRef.current = null
    if (!context || context.state === 'closed') return
    void context.close().catch(() => undefined)
  }

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    if (preparationTimerRef.current) window.clearInterval(preparationTimerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    closeAudioContext()
    if (audioUrl) URL.revokeObjectURL(audioUrl)
    if (examinerUrl) URL.revokeObjectURL(examinerUrl)
    if (historyAudioUrl) URL.revokeObjectURL(historyAudioUrl)
  }, [audioUrl, examinerUrl, historyAudioUrl])

  useEffect(() => {
    const jobId = result?.alignment_job_id
    if (!jobId || result.forced_alignment) return undefined
    let stopped = false
    let timer: number | null = null
    const poll = async () => {
      try {
        const job = await getAlignmentJob(jobId)
        if (stopped) return
        if (job.status === 'completed' && job.result) {
          setResult((current) => current && current.alignment_job_id === jobId ? { ...current, forced_alignment: job.result } : current)
          return
        }
        if (!['failed', 'timeout', 'cancelled', 'interrupted'].includes(job.status)) timer = window.setTimeout(() => void poll(), 1000)
      } catch (pollError) {
        if (!stopped) setError(pollError instanceof Error ? pollError.message : 'Detailed alignment status is unavailable')
      }
    }
    void poll()
    return () => { stopped = true; if (timer) window.clearTimeout(timer) }
  }, [result?.alignment_job_id, result?.forced_alignment])

  function setSelectedFile(nextFile: File | null) {
    if (nextFile) {
      const fileError = validateAudioFile(nextFile)
      if (fileError) { setFile(null); setError(fileError); return }
    }
    setFile(nextFile)
    setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return nextFile ? URL.createObjectURL(nextFile) : null })
  }

  function resetRecording() {
    if (recordingState !== 'idle') stopRecording()
    setSelectedFile(null)
    setRecordingSeconds(0)
    setManualTranscript('')
  }

  function choosePart(partNumber: 1 | 2 | 3) {
    const next = parts.find((item) => item.part === partNumber)
    setSelectedPart(partNumber)
    setPrompt(next?.cue_cards[0] ?? next?.cue_card ?? next?.questions[0] ?? '')
    setResult(null); resetRecording(); setPreparationRemaining(0); setError('')
  }

  function chooseRandomTopic() {
    if (!part) return
    const options = part.part === 2 && part.cue_cards.length ? part.cue_cards : part.questions.length ? part.questions : [part.cue_card ?? '']
    setPrompt(options[Math.floor(Math.random() * options.length)])
    setResult(null); resetRecording()
  }

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Use the optional transcript fallback.'); return }
    try {
      closeAudioContext()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      const audioContext = new AudioContext()
      const nextAnalyser = audioContext.createAnalyser()
      nextAnalyser.fftSize = 2048
      audioContext.createMediaStreamSource(stream).connect(nextAnalyser)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder; audioContextRef.current = audioContext; setAnalyser(nextAnalyser)
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: mimeType })
        const extension = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm'
        const nextFile = fileFromRecording(blob, `speaking-response.${extension}`)
        if (!nextFile) { setError('No audio was captured. Please record again.'); setRecordingState('idle'); stream.getTracks().forEach((track) => track.stop()); if (streamRef.current === stream) streamRef.current = null; return }
        setSelectedFile(nextFile)
        stream.getTracks().forEach((track) => track.stop())
        if (streamRef.current === stream) streamRef.current = null
      }
      recorder.onerror = () => { setError('The browser stopped recording unexpectedly. Please try again.'); setRecordingState('idle'); stream.getTracks().forEach((track) => track.stop()); if (streamRef.current === stream) streamRef.current = null; closeAudioContext() }
      recorder.start(250); setRecordingSeconds(0); setRecordingState('recording')
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function pauseRecording() { recorderRef.current?.pause(); setRecordingState('paused') }
  function resumeRecording() { recorderRef.current?.resume(); setRecordingState('recording') }
  function stopRecording() {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    if (recorderRef.current?.state === 'recording') recorderRef.current.requestData()
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
    recorderRef.current = null; setRecordingState('idle'); setAnalyser(null); closeAudioContext()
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
    } catch (cause) {
      try {
        await speakSyntheticText(prompt, { rate: 0.9 }).promise
      } catch (fallbackError) {
        setError(fallbackError instanceof Error ? fallbackError.message : cause instanceof Error ? cause.message : 'Unable to play the examiner prompt')
      }
    }
  }

  async function submit() {
    if (!prompt || (!file && !manualTranscript.trim())) { setError('Add a recording or enter a transcript before submitting.'); return }
    const fileError = validateAudioFile(file)
    if (file && fileError) { setError(fileError); return }
    setError(''); setIsSubmitting(true); setAnalysisStage(file ? 'uploading' : 'transcribing')
    try {
      if (file) setAnalysisStage('transcribing')
      const response = file ? await evaluateSpeakingAudio(selectedPart, prompt, file) : await evaluateSpeakingText(selectedPart, prompt, manualTranscript.trim())
      setAnalysisStage(response.alignment_job_id ? 'alignment' : 'feedback')
      setResult(response)
      setHistory((current) => [{ session_id: response.session_id, part: selectedPart, prompt, transcript: response.transcript, score: response.feedback.overall_band, duration_seconds: Math.round(response.duration_seconds ?? 0), completed_at: new Date().toISOString(), recording_url: response.recording_url }, ...current])
      getSpeakingMistakes().then(setMistakes).catch(() => undefined)
      setAnalysisStage('completed')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to analyze speaking')
      // Keep the captured File and its preview so the learner can retry or use
      // the optional transcript fallback. Never replace an unavailable STT
      // result with a fabricated transcript or score.
      setAnalysisStage('failed')
    } finally { setIsSubmitting(false) }
  }

  async function saveDifficultWord(word: string) {
    if (!result) return
    try {
      const saved = await saveSpeakingDifficultWord(result.session_id, word, result.transcript)
      setMistakes((current) => [saved, ...current])
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Unable to save this difficult phrase') }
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

  async function reanalyzeHistory(sessionId: number) {
    setError('')
    setReanalyzingSessionId(sessionId)
    try {
      const response = await reanalyzeSpeakingSession(sessionId)
      setResult(response)
      setHistory((current) => current.map((item) => item.session_id === sessionId ? {
        ...item,
        transcript: response.transcript,
        score: response.feedback.overall_band,
        duration_seconds: Math.round(response.duration_seconds ?? 0),
        score_unavailable_reason: response.feedback.score_unavailable_reason ?? null,
      } : item))
      getSpeakingMistakes().then(setMistakes).catch(() => undefined)
    } catch (reanalyzeError) {
      setError(reanalyzeError instanceof Error ? reanalyzeError.message : 'Unable to reanalyze the saved recording')
    } finally { setReanalyzingSessionId(null) }
  }

  return (
    <PageFrame className="speaking-restored-page">
      <PageHeader
        eyebrow="Speaking examiner · voice workflow"
        title="Speaking: cue card"
        description="Practice Parts 1, 2, and 3, record your response, and review transcript-supported coaching evidence."
        actions={<><SecondaryButton type="button" onClick={() => void playPrompt()} disabled={!prompt}>Hear examiner question</SecondaryButton><SecondaryButton type="button" onClick={() => window.location.assign('/speech/analytics')}>Speech analytics</SecondaryButton></>}
      />

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
      {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading speaking topics and saved attempts…</StatusMessage></div>}
      {!isLoading && !part && <div className="mt-8"><EmptyState title="Speaking topics are unavailable" description="The speaking topic service did not return a Part 1, 2, or 3 prompt. Try again when the backend is available." /></div>}

      {part && <div className="speaking-restored-layout mt-5 flex flex-col gap-4">
        <div className="speaking-topic-block space-y-4">
          <Panel className="speaking-topic-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Speaking parts">
              {([1, 2, 3] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={selectedPart === item} onClick={() => choosePart(item)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${selectedPart === item ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)]' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>Part {item}</button>)}
              <SecondaryButton type="button" className="ml-auto" onClick={chooseRandomTopic}>Random topic</SecondaryButton>
            </div>
            {catalog && <p className="mt-3 text-xs font-semibold text-[var(--shell-muted)]">Question bank: {catalog.part_1_count} Part 1 questions · {catalog.part_2_count} cue cards · {catalog.part_3_count} Part 3 questions.</p>}
            <CollapsibleOptionPanel title="Topic selector" summary={`${topicOptions.length} available prompts`} className="mt-4"><div className="max-h-44 space-y-2 overflow-y-auto pr-1">{topicOptions.map((option) => <button key={option} type="button" onClick={() => { setPrompt(option); setResult(null); resetRecording() }} className={`w-full rounded-lg px-3 py-2 text-left text-xs font-semibold ${prompt === option ? 'bg-teal-50 text-teal-900 ring-1 ring-teal-200' : 'bg-[var(--shell-control)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{option}</button>)}</div></CollapsibleOptionPanel>
            <div className="mt-6 border-t border-[var(--shell-line)] pt-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Part {part.part} · {part.title}</p>
              <h2 className="mt-3 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">{prompt}</h2>
              {part.bullet_points.length > 0 && <ul className="mt-5 space-y-2 text-sm leading-6 text-[var(--shell-muted)]">{part.bullet_points.map((item) => <li key={item} className="flex gap-2"><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--shell-action)]" />{item}</li>)}</ul>}
              <div className="mt-6 flex flex-wrap items-center gap-3"><SecondaryButton type="button" onClick={() => void playPrompt()}>Hear question</SecondaryButton>{part.preparation_seconds > 0 && <SecondaryButton type="button" onClick={startPreparation}>{preparationRemaining ? `Preparation ${preparationRemaining}s` : `Prepare · ${part.preparation_seconds}s`}</SecondaryButton>}</div>
              {examinerUrl && <audio controls className="mt-4 w-full" src={examinerUrl} aria-label="Examiner question playback" />}
            </div>
          </Panel>
          <Panel className="p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Mistake memory</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Difficult words and corrections</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">{mistakes.length} saved</span></div><div className="mt-4 space-y-3">{mistakes.slice(0, 5).map((mistake) => <div key={mistake.id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-3 text-sm"><p className="font-semibold text-[var(--shell-ink)]">{mistake.evidence}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{mistake.category} · {mistake.correction}</p></div>)}{mistakes.length === 0 && <p className="text-sm text-[var(--shell-muted)]">Save a difficult phrase from an assessment report to build a private practice list.</p>}</div></Panel>

          <Panel className="speaking-history-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Saved attempts</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Speaking history</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">{history.length} saved</span></div>
            <div className="mt-4 space-y-3">{history.slice(0, 5).map((item) => <div key={item.session_id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-bold text-[var(--shell-ink)]">Part {item.part ?? '—'} · {formatMetric(item.score) === 'Not available' ? 'Feedback only' : `Band ${formatMetric(item.score)}`}</p><div className="flex flex-wrap items-center justify-end gap-3">{item.recording_url && <><button type="button" onClick={() => void playHistory(item.session_id)} className="text-xs font-bold text-[var(--shell-action)] underline">Play recording</button><button type="button" disabled={reanalyzingSessionId === item.session_id} onClick={() => void reanalyzeHistory(item.session_id)} className="text-xs font-bold text-[var(--shell-action)] underline disabled:opacity-50">{reanalyzingSessionId === item.session_id ? 'Reanalyzing…' : 'Reanalyze'}</button></>}</div></div><p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--shell-muted)]">{item.transcript}</p>{item.score === null && item.score_unavailable_reason && <p className="mt-2 text-xs leading-5 text-amber-800">{item.score_unavailable_reason}</p>}</div>)}{history.length === 0 && <p className="rounded-xl border border-dashed border-[var(--shell-line)] p-4 text-sm text-[var(--shell-muted)]">Your saved speaking attempts will appear here after the first submission.</p>}{historyAudioUrl && <audio controls className="w-full" src={historyAudioUrl} aria-label="Previous speaking recording playback" />}</div>
          </Panel>
        </div>

        <Panel className="speaking-workspace-card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Voice response</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Record your answer</h2></div><div className="rounded-lg bg-[var(--shell-control)] px-3 py-2 text-right"><p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--shell-muted)]">Suggested limit</p><p className="mt-1 text-sm font-bold text-[var(--shell-ink)]">{formatSeconds(part.response_seconds)}</p></div></div>
          <div className="mt-5"><Waveform analyser={analyser} active={recordingState === 'recording'} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-3"><PrimaryButton type="button" onClick={() => void startRecording()} disabled={recordingState !== 'idle'}>{recordingState === 'recording' ? 'Recording…' : 'Start recording'}</PrimaryButton><SecondaryButton type="button" onClick={recordingState === 'paused' ? resumeRecording : pauseRecording} disabled={recordingState === 'idle'}>{recordingState === 'paused' ? 'Resume' : 'Pause'}</SecondaryButton><SecondaryButton type="button" onClick={stopRecording} disabled={recordingState === 'idle'}>Stop</SecondaryButton><span className="text-sm font-semibold text-[var(--shell-muted)]">{formatSeconds(recordingSeconds)} {recordingState === 'paused' ? '· paused' : ''}</span></div>
          {audioUrl && <audio controls className="mt-5 w-full" src={audioUrl} aria-label="Your speaking recording playback" />}
          <div className="mt-5 flex flex-wrap gap-3"><label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] hover:bg-[var(--shell-hover)]">Upload recording<input className="sr-only" type="file" accept="audio/*" onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)} /></label><SecondaryButton type="button" onClick={resetRecording}>Retake</SecondaryButton></div>
          <div className="mt-5 border-t border-[var(--shell-line)] pt-5"><PrimaryButton type="button" className="w-full" disabled={(!file && !manualTranscript.trim()) || isSubmitting} onClick={() => void submit()}>{isSubmitting ? 'Transcribing and analyzing…' : analysisStage === 'failed' ? 'Retry speaking analysis' : 'Analyze my speaking'}</PrimaryButton>{analysisStage !== 'idle' && <p className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${analysisStage === 'failed' ? 'border border-amber-200 bg-amber-50 text-amber-900' : 'bg-[var(--shell-control)] text-[var(--shell-muted)]'}`} role="status">Analysis: {analysisStage === 'uploading' ? 'Uploading audio' : analysisStage === 'transcribing' ? 'Transcribing response' : analysisStage === 'feedback' ? 'Generating coaching feedback' : analysisStage === 'alignment' ? 'Optional alignment running' : analysisStage === 'failed' ? 'Unavailable — recording preserved for retry' : 'Completed'}</p>}{analysisStage === 'failed' && file && <p className="mt-2 text-xs leading-5 text-[var(--shell-muted)]">The audio was captured, but no configured speech-to-text provider returned a transcript. Retry after configuring Whisper or use the optional transcript fallback; no score was invented.</p>}<button type="button" onClick={() => setShowTextFallback((shown) => !shown)} className="mt-4 text-xs font-bold text-[var(--shell-action)] underline">{showTextFallback ? 'Hide' : 'Use'} optional transcript fallback</button>{showTextFallback && <textarea className="mt-3 min-h-28 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-3 text-sm text-[var(--shell-ink)] outline-none placeholder:text-[var(--shell-muted)] focus:border-[var(--shell-action)]" value={manualTranscript} onChange={(event) => setManualTranscript(event.target.value)} placeholder="Use only when microphone or speech-to-text is unavailable…" aria-label="Optional speaking transcript fallback" />}</div>
          {result && <div className="mt-8 border-t border-[var(--shell-line)] pt-8"><div className="mb-5 flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Assessment report</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">What the response shows</h2></div><span className="rounded-full bg-[var(--shell-control)] px-3 py-1.5 text-xs font-bold text-[var(--shell-muted)]">Session {result.session_id}</span></div><SpeakingResultBoundary onRetry={() => setResult((current) => current)}><SpeakingResult result={result} audioUrl={audioUrl} onFollowUp={continueWithFollowUp} onSaveWord={(word) => void saveDifficultWord(word)} /></SpeakingResultBoundary></div>}
        </Panel>
      </div>}
    </PageFrame>
  )
}
