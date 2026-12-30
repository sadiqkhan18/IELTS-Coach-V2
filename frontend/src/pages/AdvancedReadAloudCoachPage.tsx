import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { getAlignmentJob, getReadingPassages, analyzeReadAloud, cancelAlignmentJob, retryReadingWord } from '../services/api'
import { fileFromRecording, validateAudioFile } from '../services/audio'
import { PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import type { AlignedWord, ReadingPassage, ReadingReadAloudResponse, ReadingWordRetryResponse } from '../types/api'

type Filter = 'all' | 'mismatches' | 'omitted' | 'repeated' | 'uncertain'

const categoryClass: Record<string, string> = { matched: 'bg-emerald-200 text-emerald-950', substituted: 'bg-rose-200 text-rose-950', out_of_order: 'bg-rose-200 text-rose-950', skipped: 'bg-amber-200 text-amber-950', repeated: 'bg-sky-200 text-sky-950', unexpected: 'bg-rose-200 text-rose-950', unattempted: 'bg-amber-200 text-amber-950', uncertain: 'bg-yellow-200 text-yellow-950' }

function categoryLabel(word: AlignedWord) {
  if (word.classification === 'skipped') return 'omitted'
  if (word.classification === 'unattempted') return 'omitted'
  if (word.classification === 'substituted' || word.classification === 'out_of_order' || word.classification === 'unexpected') return 'mismatches'
  if (word.classification === 'repeated') return 'repeated'
  if (word.uncertainty || word.timestamp_available === false && word.actual) return 'uncertain'
  return 'matched'
}

function normalizeAlignmentLabel(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function mergeForcedWordBoundaries(response: ReadingReadAloudResponse, forced: NonNullable<ReadingReadAloudResponse['forced_alignment']>): ReadingReadAloudResponse {
  const intervals = forced.words.filter((interval) => interval.label.trim())
  let cursor = 0
  const words = response.analysis.words.map((word) => {
    if (!word.reference || !word.actual || word.timestamp_available) return word
    const expected = normalizeAlignmentLabel(word.reference)
    while (cursor < intervals.length && normalizeAlignmentLabel(intervals[cursor].label) !== expected) cursor += 1
    const interval = intervals[cursor]
    if (!interval || normalizeAlignmentLabel(interval.label) !== expected) return word
    cursor += 1
    return { ...word, actual_start: interval.start, actual_end: interval.end, timestamp_available: true, evidence_source: 'mfa_word_boundary' }
  })
  return { ...response, analysis: { ...response.analysis, words }, forced_alignment: forced, assessment_status: 'alignment_only' }
}

function renderFeedbackPassage(text: string, words: AlignedWord[], selected: number | null, onSelect: (index: number) => void) {
  const positioned = words.map((word, index) => ({ word, index })).filter(({ word }) => word.reference_start != null && word.reference_end != null).sort((a, b) => (a.word.reference_start ?? 0) - (b.word.reference_start ?? 0))
  if (!positioned.length) return <p className="whitespace-pre-line leading-8 text-[var(--shell-muted)]">{text}</p>
  const output: ReactNode[] = []
  let cursor = 0
  positioned.forEach(({ word, index }) => {
    const start = word.reference_start ?? cursor
    const end = word.reference_end ?? start
    if (start < cursor || end <= start) return
    if (start > cursor) output.push(<span key={`gap-${index}`}>{text.slice(cursor, start)}</span>)
    output.push(<button key={word.id ?? `word-${index}`} type="button" onClick={() => onSelect(index)} aria-label={`Expected ${word.reference ?? text.slice(start, end)}; recognized ${word.actual ?? 'not detected'}; ${categoryLabel(word)}`} className={`rounded px-0.5 text-left underline decoration-2 underline-offset-4 ${categoryClass[categoryLabel(word)] ?? categoryClass.unattempted} ${selected === index ? 'ring-2 ring-slate-900' : ''}`} title={`${word.reference ?? ''}: ${word.actual ?? 'not detected'}`}>{text.slice(start, end)}</button>)
    cursor = end
  })
  if (cursor < text.length) output.push(<span key="tail">{text.slice(cursor)}</span>)
  return <p className="whitespace-pre-line leading-8">{output}</p>
}

export function AdvancedReadAloudCoachPage() {
  const [passages, setPassages] = useState<ReadingPassage[]>([])
  const [active, setActive] = useState<ReadingPassage | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [response, setResponse] = useState<ReadingReadAloudResponse | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [retry, setRetry] = useState<ReadingWordRetryResponse | null>(null)
  const [isRetryRecording, setIsRetryRecording] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [isWorking, setIsWorking] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [alignmentJobStatus, setAlignmentJobStatus] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const retryRecorderRef = useRef<MediaRecorder | null>(null)
  const retryStreamRef = useRef<MediaStream | null>(null)
  const retryChunksRef = useRef<Blob[]>([])
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => { getReadingPassages().then((items) => { setPassages(items); setActive(items[0] ?? null) }).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load Read-Aloud passages')) }, [])
  useEffect(() => () => {
    if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
    if (retryRecorderRef.current?.state !== 'inactive') retryRecorderRef.current?.stop()
    recorderRef.current = null
    retryRecorderRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    retryStreamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    retryStreamRef.current = null
    if (audioUrl) URL.revokeObjectURL(audioUrl)
  }, [audioUrl])
  useEffect(() => { if (!isRecording || isPaused) return undefined; const timer = window.setInterval(() => setRecordingSeconds((current) => current + 1), 1000); return () => window.clearInterval(timer) }, [isRecording, isPaused])
  useEffect(() => {
    const jobId = response?.alignment_job_id
    if (!jobId || response?.forced_alignment) return undefined
    let stopped = false; let timer: number | null = null
    const poll = async () => {
      try {
        const job = await getAlignmentJob(jobId)
        if (stopped) return
        setAlignmentJobStatus(job.status)
        if (job.status === 'completed' && job.result) { setResponse((current) => current ? mergeForcedWordBoundaries(current, job.result!) : current); return }
        if (!['failed', 'timeout', 'cancelled', 'interrupted'].includes(job.status)) timer = window.setTimeout(() => void poll(), 1000)
      } catch { if (!stopped) setError('Detailed alignment status is unavailable; transcript feedback remains available.') }
    }
    void poll()
    return () => { stopped = true; if (timer) window.clearTimeout(timer) }
  }, [response?.alignment_job_id, response?.forced_alignment])

  const words = response?.analysis.words ?? []
  const visibleWords = useMemo(() => words.map((word, index) => ({ word, index })).filter(({ word }) => filter === 'all' || categoryLabel(word) === filter), [words, filter])
  const selectedWord = selectedIndex == null ? null : words[selectedIndex] ?? null
  const mismatchCount = words.filter((word) => categoryLabel(word) === 'mismatches').length
  const matchedCount = words.filter((word) => categoryLabel(word) === 'matched').length
  const omittedCount = words.filter((word) => categoryLabel(word) === 'omitted').length

  function choosePassage(passage: ReadingPassage) { setActive(passage); setResponse(null); setFile(null); setRetry(null); setSelectedIndex(null); setError(''); setStatus('') }
  function stopStreams() { streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; recorderRef.current = null }
  async function startRecording() {
    setError(''); setStatus('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Upload an audio file instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type)); const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }); const next = fileFromRecording(blob, `reading-aloud.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`); stopStreams(); setIsRecording(false); setIsPaused(false); if (next) { setFile(next); setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return URL.createObjectURL(next) }); setStatus(`Recording ready · ${recordingSeconds}s`) } else setError('No audio was captured. Please record again.'); chunksRef.current = [] }
      recorder.start(250); setRecordingSeconds(0); setIsRecording(true); setFile(null)
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }
  function pauseRecording() { if (recorderRef.current?.state === 'recording') { recorderRef.current.pause(); setIsPaused(true) } }
  function resumeRecording() { if (recorderRef.current?.state === 'paused') { recorderRef.current.resume(); setIsPaused(false) } }
  function stopRecording() { if (recorderRef.current?.state && recorderRef.current.state !== 'inactive') recorderRef.current.stop(); stopStreams() }
  async function analyze() {
    if (!active || !file) return
    const fileError = validateAudioFile(file); if (fileError) { setError(fileError); return }
    setIsWorking(true); setError(''); setStatus('Transcribing with the configured cloud/local provider… This attempt has a 45-second limit and remains available for retry.')
    try { if (audioUrl) URL.revokeObjectURL(audioUrl); setAudioUrl(URL.createObjectURL(file)); const next = await analyzeReadAloud(active.id, file); setResponse(next); setStatus('Initial transcript feedback is ready. Optional alignment can continue below.') } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Unable to analyze the recording') } finally { setIsWorking(false) }
  }
  function playSegment(word: AlignedWord) { if (!audioRef.current || word.actual_start == null || word.actual_end == null) return; audioRef.current.currentTime = word.actual_start; void audioRef.current.play().catch(() => setError('The recording segment could not be played.')); window.setTimeout(() => audioRef.current?.pause(), Math.max(0, (word.actual_end - word.actual_start) * 1000)) }
  function playReference(word: string) { if (!('speechSynthesis' in window)) { setError('Reference speech is not available in this browser.'); return }; window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(word)) }
  function startRetryRecording(expected: string) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !active) { setError('Short word recording is not supported in this browser.'); return }
    void navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      const recorder = new MediaRecorder(stream); retryChunksRef.current = []; retryStreamRef.current = stream; retryRecorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size) retryChunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(retryChunksRef.current, { type: recorder.mimeType || 'audio/webm' }); const wordFile = new File([blob], 'reading-word-retry.webm', { type: blob.type }); stream.getTracks().forEach((track) => track.stop()); retryStreamRef.current = null; retryRecorderRef.current = null; setIsRetryRecording(false); setIsWorking(true); void retryReadingWord(active.id, expected, wordFile).then(setRetry).catch((retryError: unknown) => setError(retryError instanceof Error ? retryError.message : 'Word retry analysis failed')).finally(() => setIsWorking(false)) }
      recorder.start(150); setIsRetryRecording(true)
    }).catch((recordingError: unknown) => setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted'))
  }
  function stopRetryRecording() { if (retryRecorderRef.current?.state !== 'inactive') retryRecorderRef.current?.stop() }

  return <PageFrame maxWidth="max-w-[1600px]"><PageHeader eyebrow="Reading · read-aloud coach" title="Read it. Hear the evidence." description="Transcript feedback arrives first. Word timing and optional MFA boundaries are evidence only; they do not assign pronunciation scores." actions={<Link to="/reading" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Back to comprehension</Link>} />
    {error && <div className="mt-6"><StatusMessage tone="error"><span>{error}</span>{/cloud audio consent|WHISPER_MODEL_PATH|speech transcription needs/i.test(error) && <Link className="ml-3 font-bold underline" to="/profile/preferences">Open Profile Preferences</Link>}</StatusMessage></div>}{status && <div className="mt-6"><StatusMessage tone="info">{status}</StatusMessage></div>}
    <CollapsibleOptionPanel title="Read-aloud passage" summary={active?.title ?? 'Choose a passage'} className="mt-6"><div className="max-h-40 overflow-y-auto pr-1" aria-label="Read-aloud passage selection">{passages.map((passage) => <button key={passage.id} type="button" onClick={() => choosePassage(passage)} className={`mr-2 mb-2 rounded-lg px-3 py-2 text-xs font-bold ${active?.id === passage.id ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{passage.title}</button>)}</div></CollapsibleOptionPanel>
    {active && <div className="mt-6 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]"><Panel className="p-6 sm:p-8"><p className="text-sm font-semibold text-[var(--shell-action)]">{active.category} · {active.difficulty}</p><h2 className="mt-2 text-2xl font-extrabold text-[var(--shell-ink)]">{active.title}</h2><p className="mt-2 text-xs text-[var(--shell-muted)]">Select this passage independently of comprehension questions.</p><div className="mt-6 rounded-2xl bg-[var(--shell-control)] p-5 text-[var(--shell-ink)]">{response ? renderFeedbackPassage(active.passage, words, selectedIndex, setSelectedIndex) : <p className="whitespace-pre-line leading-8">{active.passage}</p>}</div>{selectedWord && <div className="mt-5 rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-5"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-action)]">Word feedback</p><h3 className="mt-2 text-xl font-extrabold">{selectedWord.reference ?? selectedWord.actual ?? 'Unavailable'}</h3><p className="mt-2 text-sm text-[var(--shell-muted)]">Recognized: <strong>{selectedWord.actual ?? 'not detected'}</strong> · Category: <strong>{categoryLabel(selectedWord)}</strong></p><p className="mt-2 text-xs leading-5 text-[var(--shell-muted)]">This is transcript comparison evidence, not a scientifically verified pronunciation error. {selectedWord.uncertainty ?? ''}</p><div className="mt-3 grid gap-1 text-xs text-[var(--shell-muted)]"><span>English meaning: unavailable</span><span>Urdu meaning: unavailable</span><span>IPA: unavailable from a configured reliable source</span><span>Reference variety: not asserted by this proxy</span></div><div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={() => playReference(selectedWord.reference ?? selectedWord.actual ?? '')}>Play reference</SecondaryButton><SecondaryButton type="button" disabled={selectedWord.actual_start == null} onClick={() => playSegment(selectedWord)}>Play my segment</SecondaryButton><PrimaryButton type="button" onClick={() => isRetryRecording ? stopRetryRecording() : startRetryRecording(selectedWord.reference ?? selectedWord.actual ?? '')}>{isRetryRecording ? 'Stop word retry' : 'Record this word again'}</PrimaryButton></div>{retry && <p className="mt-3 text-sm font-semibold text-[var(--shell-action)]">Retry recognized “{retry.recognized_word ?? 'nothing'}” · {retry.matched ? 'token matched' : 'token differs'}.</p>}</div>}</Panel>
      <Panel className="p-6 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Recording studio</p><h2 className="mt-2 text-2xl font-extrabold text-[var(--shell-ink)]">Record naturally</h2></div><span className="rounded-full bg-[var(--shell-control)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">{recordingSeconds}s captured</span></div><div className="mt-5 flex flex-wrap gap-2"><PrimaryButton type="button" onClick={isRecording ? stopRecording : () => void startRecording()}>{isRecording ? 'Stop' : 'Start microphone'}</PrimaryButton><SecondaryButton type="button" disabled={!isRecording || isPaused} onClick={pauseRecording}>Pause</SecondaryButton><SecondaryButton type="button" disabled={!isRecording || !isPaused} onClick={resumeRecording}>Resume</SecondaryButton><label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Upload recording<input className="sr-only" type="file" accept="audio/*" onChange={(event) => { const next = event.target.files?.[0] ?? null; setFile(next); setResponse(null); setStatus(next ? `Upload ready · ${Math.round(next.size / 1024)} KB` : '') }} /></label><SecondaryButton type="button" disabled={!file || isWorking} onClick={() => { setFile(null); setResponse(null); setRetry(null); setStatus('') }}>Retake</SecondaryButton></div><div className="mt-4 rounded-xl border border-dashed border-[var(--shell-line)] p-4 text-sm text-[var(--shell-muted)]">{file ? `Ready: ${file.name}` : 'No recording selected. Use the microphone or upload an existing file.'}</div><PrimaryButton type="button" className="mt-4 w-full" disabled={!file || isWorking} onClick={() => void analyze()}>{isWorking ? 'Analyzing…' : 'Analyze read-aloud'}</PrimaryButton>{audioUrl && <audio ref={audioRef} src={audioUrl} controls className="mt-4 w-full" />} {response && <div className="mt-6 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-bold uppercase text-emerald-700">Matched</p><p className="mt-2 text-2xl font-extrabold text-emerald-950">{matchedCount}</p></div><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs font-bold uppercase text-rose-700">Mismatches</p><p className="mt-2 text-2xl font-extrabold text-rose-950">{mismatchCount}</p></div><div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-bold uppercase text-amber-700">Omitted</p><p className="mt-2 text-2xl font-extrabold text-amber-950">{omittedCount}</p></div></div>}</Panel></div>}
    {response && <Panel className="mt-6 p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm font-semibold text-[var(--shell-action)]">Transcript feedback</p><h2 className="mt-2 text-2xl font-extrabold text-[var(--shell-ink)]">Review the words you attempted</h2></div><span className="text-xs font-bold text-[var(--shell-muted)]">{response.assessment_status === 'alignment_only' ? 'MFA boundaries available' : 'Initial feedback ready'}{alignmentJobStatus ? ` · ${alignmentJobStatus}` : ''}</span></div><p className="mt-4 whitespace-pre-wrap text-base leading-7 text-[var(--shell-ink)]">{response.analysis.transcript || 'No speech was detected.'}</p><p className="mt-3 text-sm text-[var(--shell-muted)]">Duration {response.analysis.duration_seconds ?? 'unavailable'}s · {response.analysis.pace_wpm} words/min · {response.analysis.pause_count} pauses · transcript match {response.analysis.alignment_score}% (not pronunciation accuracy).</p><div className="mt-6 flex flex-wrap gap-2">{(['all', 'mismatches', 'omitted', 'repeated', 'uncertain'] as Filter[]).map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`rounded-full px-3 py-2 text-xs font-bold ${filter === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div><div className="mt-5 grid gap-2 sm:grid-cols-2">{visibleWords.length ? visibleWords.map(({ word, index }) => <button key={`${index}-${word.reference}-${word.actual}`} type="button" onClick={() => setSelectedIndex(index)} className={`rounded-xl p-3 text-left text-sm ${categoryClass[word.classification ?? 'unattempted'] ?? categoryClass.unattempted}`}><span className="font-bold">{word.reference ?? word.actual}</span><span className="ml-2">→ {word.actual ?? 'not detected'}</span><span className="mt-1 block text-xs">{categoryLabel(word)}{word.timestamp_available ? ` · ${word.actual_start?.toFixed(2)}–${word.actual_end?.toFixed(2)}s` : ' · timing unavailable'}</span></button>) : <p className="text-sm text-[var(--shell-muted)]">No words match this filter.</p>}</div>{response.alignment_job_id && !response.forced_alignment && <SecondaryButton type="button" className="mt-5" onClick={() => void cancelAlignmentJob(response.alignment_job_id ?? '')}>Cancel detailed alignment</SecondaryButton>}<p className="mt-5 rounded-xl bg-amber-50 p-4 text-xs leading-5 text-amber-900">{response.limitation}</p></Panel>}
  </PageFrame>
}
