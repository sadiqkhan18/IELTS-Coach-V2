import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { AlignmentEvidencePanel } from '../components/AlignmentEvidencePanel'
import { analyzeReadAloud, getAlignmentJob, getReadingPassages, gradeReading } from '../services/api'
import { fileFromRecording, validateAudioFile } from '../services/audio'
import type { AlignedWord, ForcedAlignmentEvidence, ReadingGrade, ReadingPassage, ReadingReadAloudResponse } from '../types/api'

let activeReadingAlignment: { evidence: ForcedAlignmentEvidence; words: AlignedWord[]; audioSrc: string | null } | null = null

export function ReadingPage() {
  const [passages, setPassages] = useState<ReadingPassage[]>([])
  const [active, setActive] = useState<ReadingPassage | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [elapsed, setElapsed] = useState(0)
  const [grade, setGrade] = useState<ReadingGrade | null>(null)
  const [readAloud, setReadAloud] = useState<ReadingReadAloudResponse | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)
  const [mode, setMode] = useState<'practice' | 'mock'>('practice')
  const [topicFilter, setTopicFilter] = useState('all')
  const [difficultyFilter, setDifficultyFilter] = useState('all')

  useEffect(() => {
    getReadingPassages().then((items) => { setPassages(items); setActive(items[0] ?? null) }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load Reading passages'))
  }, [])

  useEffect(() => {
    if (grade) return
    const timer = window.setInterval(() => setElapsed((current) => current + 1), 1000)
    return () => window.clearInterval(timer)
  }, [grade])

  useEffect(() => {
    const jobId = readAloud?.alignment_job_id
    if (!jobId || readAloud.forced_alignment) return undefined
    let stopped = false
    let timer: number | null = null
    const poll = async () => {
      try {
        const job = await getAlignmentJob(jobId)
        if (stopped) return
        if (job.status === 'completed' && job.result) {
          setReadAloud((current) => current && current.alignment_job_id === jobId ? { ...current, assessment_status: 'alignment_only', forced_alignment: job.result } : current)
          activeReadingAlignment = { evidence: job.result, words: readAloud.analysis.words, audioSrc: null }
          return
        }
        if (!['failed', 'timeout', 'cancelled', 'interrupted'].includes(job.status)) timer = window.setTimeout(() => void poll(), 1000)
      } catch {
        if (!stopped) setError('Detailed alignment status is unavailable; transcript feedback remains available.')
      }
    }
    void poll()
    return () => { stopped = true; if (timer) window.clearTimeout(timer) }
  }, [readAloud?.alignment_job_id, readAloud?.forced_alignment])

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
    if (activeReadingAlignment?.audioSrc) URL.revokeObjectURL(activeReadingAlignment.audioSrc)
  }, [])

  const answered = useMemo(() => Object.values(answers).filter(Boolean).length, [answers])
  const visiblePassages = useMemo(() => passages.filter((passage) => (topicFilter === 'all' || passage.topic === topicFilter) && (difficultyFilter === 'all' || passage.difficulty === difficultyFilter)), [passages, topicFilter, difficultyFilter])
  const topics = useMemo(() => [...new Set(passages.map((passage) => passage.topic))], [passages])
  const difficulties = useMemo(() => [...new Set(passages.map((passage) => passage.difficulty))], [passages])
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const seconds = String(elapsed % 60).padStart(2, '0')

  function choosePassage(passage: ReadingPassage) {
    setActive(passage)
    setAnswers({})
    setGrade(null)
    setReadAloud(null)
    setFile(null)
    setElapsed(0)
    setError('')
  }

  async function submitReading() {
    if (!active) return
    setError('')
    setIsWorking(true)
    try { setGrade(await gradeReading(active.id, answers, elapsed, mode)) } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to grade Reading answers') } finally { setIsWorking(false) }
  }

  async function submitReadAloud() {
    if (!active || !file) return
    const fileError = validateAudioFile(file)
    if (fileError) { setError(fileError); return }
    setError('')
    setIsWorking(true)
    try { const response = await analyzeReadAloud(active.id, file); if (activeReadingAlignment?.audioSrc) URL.revokeObjectURL(activeReadingAlignment.audioSrc); activeReadingAlignment = response.forced_alignment ? { evidence: response.forced_alignment, words: response.analysis.words, audioSrc: URL.createObjectURL(file) } : null; setReadAloud(response) } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Unable to analyze the read-aloud recording') } finally { setIsWorking(false) }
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
        const extension = blob.type.includes('mp4') ? 'mp4' : 'webm'
        const nextFile = fileFromRecording(blob, `reading-aloud.${extension}`)
        if (!nextFile) { setError('No audio was captured. Please record again.'); setIsRecording(false); stream.getTracks().forEach((track) => track.stop()); return }
        setFile(nextFile)
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.onerror = () => { setError('The browser stopped recording unexpectedly. Please try again.'); setIsRecording(false); stream.getTracks().forEach((track) => track.stop()) }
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
    if (recorderRef.current?.state === 'recording') recorderRef.current.requestData()
    if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
    recorderRef.current = null
    setIsRecording(false)
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-4"><span className="rounded-full bg-slate-950 px-4 py-2 font-mono text-sm font-bold text-white">{minutes}:{seconds}</span><Link to="/practice" className="text-sm font-bold text-slate-500 hover:text-slate-950">Practice hub</Link></div></div></header><main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-amber-600">Phase 06 · Reading + read-aloud</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Read for evidence, then read aloud.</h1><p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">Work through a reviewed local passage with deterministic answer-key grading. Read-aloud feedback is a separate transcript and timing prototype; it does not create a pronunciation band.</p>{passages.length > 1 && <div className="mt-8 flex flex-wrap gap-3">{passages.map((passage) => <button key={passage.id} onClick={() => choosePassage(passage)} className={`rounded-full px-4 py-2.5 text-sm font-bold ${active?.id === passage.id ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>{passage.title}</button>)}</div>}{active && <div className="mt-8 grid gap-6 lg:grid-cols-[.9fr_1.1fr]"><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">{active.topic} · {active.difficulty}</p><h2 className="mt-4 text-2xl font-bold">{active.title}</h2><p className="mt-5 text-base leading-8 text-slate-200">{active.passage}</p><p className="mt-6 rounded-xl bg-white/10 p-4 text-sm text-slate-300">Suggested time: {active.duration_minutes} minutes. Answer from the passage, not from outside knowledge.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-7"><div className="flex items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">Comprehension</p><p className="mt-2 text-sm font-bold text-slate-500">{answered} / {active.questions.length} answered</p></div><span className="text-xs font-semibold text-slate-400">{grade ? 'Submitted' : 'Practice mode'}</span></div><div className="mt-6 space-y-7">{active.questions.map((question, index) => <fieldset key={question.id}><legend className="text-sm font-bold leading-6 text-slate-800">{index + 1}. {question.prompt}</legend>{question.options.length ? <div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`cursor-pointer rounded-xl border px-3 py-3 text-sm font-semibold ${answers[question.id] === option ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-500'}`}><input className="sr-only" type="radio" name={question.id} value={option} checked={answers[question.id] === option} onChange={() => setAnswers((current) => ({ ...current, [question.id]: option }))} />{option}</label>)}</div> : <input className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none focus:border-amber-500 focus:bg-white" value={answers[question.id] ?? ''} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} placeholder={question.word_limit ? `Up to ${question.word_limit} words` : 'Your answer'} />}</fieldset>)}</div><button disabled={isWorking || Boolean(grade)} onClick={() => void submitReading()} className="mt-8 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isWorking && !file ? 'Grading…' : 'Submit Reading answers'}</button>{grade && <div className="mt-7 rounded-2xl bg-amber-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Estimated practice band</p><p className="mt-2 text-4xl font-extrabold text-slate-950">{grade.estimated_band.toFixed(1)}</p><p className="mt-2 text-sm font-semibold text-slate-600">{grade.correct_answers}/{grade.total_questions} correct · {grade.percentage}%</p><ul className="mt-4 space-y-3 text-sm leading-6 text-slate-600">{grade.results.map((item) => <li key={item.question_id} className={item.correct ? 'text-emerald-700' : 'text-rose-700'}>{item.correct ? '✓' : '×'} {item.explanation} <span className="block pl-5 text-xs text-slate-500">Evidence: {item.evidence}</span></li>)}</ul></div>}</section></div>}{active && <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Read-aloud prototype</p><h2 className="mt-3 text-2xl font-bold text-slate-950">Record or upload this passage</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">This analyzes the known passage against a local transcript and timing signals. It keeps speech feedback separate from Reading comprehension.</p><div className="mt-5 flex flex-wrap items-center gap-3"><button type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={`rounded-xl px-4 py-3 text-sm font-bold ${isRecording ? 'bg-rose-600 text-white' : 'bg-teal-100 text-teal-800'}`}>{isRecording ? `Stop recording (${recordingSeconds}s)` : 'Record from microphone'}</button><span className="text-xs text-slate-400">or upload an existing recording</span></div><input className="mt-3 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><button disabled={!file || isWorking} onClick={() => void submitReadAloud()} className="mt-4 rounded-xl bg-teal-600 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isWorking && file ? 'Analyzing recording…' : 'Analyze read-aloud'}</button>{readAloud && <div className="mt-6 grid gap-4 md:grid-cols-2"><div className="rounded-2xl bg-slate-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-700">Transcript / timing proxy</p><p className="mt-3 text-sm leading-6 text-slate-600">{readAloud.analysis.transcript || 'No speech was detected.'}</p><p className="mt-3 text-xs text-slate-500">Alignment {readAloud.analysis.alignment_score}% · pace {readAloud.analysis.pace_wpm} wpm · pauses {readAloud.analysis.pause_count}</p></div><div className="rounded-2xl bg-amber-50 p-5"><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Limitation</p><p className="mt-3 text-sm leading-6 text-amber-900">{readAloud.limitation}</p><p className="mt-3 text-sm text-amber-900">{readAloud.analysis.pronunciation.message}</p></div></div>}</section>}{readAloud?.forced_alignment && activeReadingAlignment && <AlignmentEvidencePanel alignment={activeReadingAlignment.evidence} transcriptWords={activeReadingAlignment.words} audioSrc={activeReadingAlignment.audioSrc} />}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}</main></div>
}
