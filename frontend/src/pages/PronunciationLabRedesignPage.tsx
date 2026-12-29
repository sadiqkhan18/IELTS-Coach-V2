import { useEffect, useRef, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { analyzePronunciation, getAlignmentJob, getPronunciationPracticeCatalogue, getPronunciationStatus, inferPronunciationResearch } from '../services/api'
import { fileFromRecording, validateAudioFile } from '../services/audio'
import type { AlignmentInterval, PronunciationAssessment, PronunciationEvidence, PronunciationPracticeEntry, PronunciationStatus, ResearchInferenceResponse } from '../types/api'

function AlignmentTable({ title, intervals }: { title: string; intervals: AlignmentInterval[] }) {
  return <div className="mt-5"><h3 className="text-sm font-bold text-[var(--shell-ink)]">{title}</h3>{intervals.length ? <div className="mt-2 overflow-x-auto rounded-lg border border-[var(--shell-line)]"><table className="w-full text-left text-sm"><thead className="bg-[var(--shell-control)] text-xs uppercase tracking-wide text-[var(--shell-muted)]"><tr><th className="px-3 py-2">Label</th><th className="px-3 py-2">Start</th><th className="px-3 py-2">End</th></tr></thead><tbody>{intervals.map((item, index) => <tr key={`${item.label}-${index}`} className="border-t border-[var(--shell-line)]"><td className="px-3 py-2 font-semibold text-[var(--shell-ink)]">{item.label}</td><td className="px-3 py-2 text-[var(--shell-muted)]">{item.start.toFixed(2)}s</td><td className="px-3 py-2 text-[var(--shell-muted)]">{item.end.toFixed(2)}s</td></tr>)}</tbody></table></div> : <p className="mt-2 text-sm text-[var(--shell-muted)]">No {title.toLowerCase()} were returned.</p>}</div>
}

export function PronunciationLabRedesignPage() {
  const [status, setStatus] = useState<PronunciationStatus | null>(null)
  const [referenceText, setReferenceText] = useState('')
  const [variant, setVariant] = useState<'british' | 'american'>('british')
  const [file, setFile] = useState<File | null>(null)
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null)
  const [assessment, setAssessment] = useState<PronunciationAssessment | null>(null)
  const [isRecording, setIsRecording] = useState(false)
  const [isWorking, setIsWorking] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [error, setError] = useState('')
  const [catalogue, setCatalogue] = useState<PronunciationEvidence | null>(null)
  const [selectedSound, setSelectedSound] = useState<PronunciationPracticeEntry | null>(null)
  const [researchEmbedding, setResearchEmbedding] = useState('')
  const [researchPhoneme, setResearchPhoneme] = useState('')
  const [researchDuration, setResearchDuration] = useState('1')
  const [researchResult, setResearchResult] = useState<ResearchInferenceResponse | null>(null)
  const [researchBusy, setResearchBusy] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => { getPronunciationStatus().then(setStatus).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load pronunciation capability')); getPronunciationPracticeCatalogue().then((next) => { setCatalogue(next); setSelectedSound(next.general_practice[0] ?? null) }).catch(() => undefined) }, [])
  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current); streamRef.current?.getTracks().forEach((track) => track.stop()); if (recordingUrl) URL.revokeObjectURL(recordingUrl) }, [recordingUrl])
  useEffect(() => {
    const jobId = assessment?.alignment_job_id
    if (!jobId || assessment.forced_alignment) return undefined
    let stopped = false
    let timer: number | null = null
    const poll = async () => {
      try {
        const job = await getAlignmentJob(jobId)
        if (stopped) return
        if (job.status === 'completed' && job.result) {
          setAssessment((current) => current && current.alignment_job_id === jobId ? { ...current, assessment_status: 'alignment_only', capability: 'phoneme_boundaries_only', forced_alignment: job.result } : current)
          return
        }
        if (!['failed', 'timeout', 'cancelled', 'interrupted'].includes(job.status)) timer = window.setTimeout(() => void poll(), 1000)
      } catch {
        if (!stopped) setError('Detailed alignment status is unavailable; transcript feedback remains available.')
      }
    }
    void poll()
    return () => { stopped = true; if (timer) window.clearTimeout(timer) }
  }, [assessment?.alignment_job_id, assessment?.forced_alignment])

  function selectAudio(nextFile: File | null) {
    const fileError = validateAudioFile(nextFile)
    if (fileError) { setFile(null); setError(fileError); setRecordingUrl((current) => { if (current) URL.revokeObjectURL(current); return null }); return }
    setFile(nextFile); setRecordingUrl((current) => { if (current) URL.revokeObjectURL(current); return nextFile ? URL.createObjectURL(nextFile) : null })
  }

  async function startRecording() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording. Upload an audio file instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => { const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' }); selectAudio(fileFromRecording(blob, 'pronunciation-recording.webm')); stream.getTracks().forEach((track) => track.stop()) }
      recorder.onerror = () => { setError('The browser stopped recording unexpectedly. Please try again.'); setIsRecording(false); stream.getTracks().forEach((track) => track.stop()) }
      recorder.start(250); setRecordingSeconds(0); setIsRecording(true); timerRef.current = window.setInterval(() => setRecordingSeconds((current) => current + 1), 1000)
    } catch (recordingError) { setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted') }
  }

  function stopRecording() { if (timerRef.current) window.clearInterval(timerRef.current); timerRef.current = null; if (recorderRef.current?.state === 'recording') recorderRef.current.requestData(); if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop(); recorderRef.current = null; setIsRecording(false) }

  async function submit() {
    if (!file || !referenceText.trim()) { setError('Add reference text and a recording before analysis.'); return }
    const fileError = validateAudioFile(file)
    if (fileError) { setError(fileError); return }
    setError(''); setIsWorking(true)
    try { setAssessment(await analyzePronunciation(file, referenceText.trim(), variant)) } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : 'Unable to analyze pronunciation') } finally { setIsWorking(false) }
  }

  function practiseSound(sound: PronunciationPracticeEntry) {
    setSelectedSound(sound)
    setReferenceText(sound.practice_sentence)
    setError('')
  }

  function playReference(sound: PronunciationPracticeEntry) {
    if (!('speechSynthesis' in window)) { setError('Reference playback is not supported in this browser.'); return }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(sound.practice_sentence)
    utterance.lang = variant === 'british' ? 'en-GB' : 'en-US'
    window.speechSynthesis.speak(utterance)
  }

  async function runResearchInference() {
    const embedding = researchEmbedding.split(/[\s,]+/).filter(Boolean).map(Number)
    if (embedding.length !== 768 || embedding.some((value) => !Number.isFinite(value))) { setError('Paste exactly 768 finite values from a genuine Wav2Vec2 feature extraction. The site will not generate or infer an embedding from transcript text.'); return }
    if (!researchPhoneme.trim()) { setError('Enter the aligned base phoneme used for this feature vector.'); return }
    setResearchBusy(true); setError(''); setResearchResult(null)
    try { setResearchResult(await inferPronunciationResearch(embedding, researchPhoneme.trim(), Number(researchDuration) || 0)) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Pronunciation research inference was unavailable') } finally { setResearchBusy(false) }
  }

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Pronunciation lab · alignment evidence" title="Weakest-phoneme practice" description="Record known text and review transcript timing. MFA word and phoneme boundaries are alignment evidence only; this lab does not assign pronunciation correctness scores." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/speaking')}>Back to Speaking examiner</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {status && <div className="mt-6"><StatusMessage tone="info">Capability: {status.capability}. {status.message}</StatusMessage></div>}
    <details className="mt-6 rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-5" aria-label="ML Pronunciation Research">
      <summary className="cursor-pointer text-sm font-bold text-[var(--shell-ink)]">ML Pronunciation Research <span className="ml-2 text-xs font-semibold text-[var(--shell-muted)]">Research only · Wav2Vec2 + Random Forest</span></summary>
      <div className="mt-4 rounded-xl bg-[var(--shell-control)] p-4 text-sm leading-6 text-[var(--shell-muted)]">The verified estimator requires a genuine 768-value mean-pooled `facebook/wav2vec2-base-960h` layer-6 vector at 16 kHz, aligned to a phoneme. The current browser workflow does not perform that acoustic extraction, so this section accepts only a precomputed authorized vector. It never treats transcript text as pronunciation evidence.</div>
      <label className="mt-4 block text-xs font-bold text-[var(--shell-muted)]">Base phoneme<input value={researchPhoneme} onChange={(event) => setResearchPhoneme(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 text-sm text-[var(--shell-ink)]" placeholder="e.g. AA" /></label>
      <label className="mt-3 block text-xs font-bold text-[var(--shell-muted)]">Duration in seconds<input type="number" min="0" max="120" step="0.01" value={researchDuration} onChange={(event) => setResearchDuration(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 text-sm text-[var(--shell-ink)]" /></label>
      <label className="mt-3 block text-xs font-bold text-[var(--shell-muted)]">768-value Wav2Vec2 feature vector<textarea value={researchEmbedding} onChange={(event) => setResearchEmbedding(event.target.value)} className="mt-1 min-h-28 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-3 py-2 font-mono text-xs text-[var(--shell-ink)]" placeholder="Paste 768 values separated by spaces or commas" /></label>
      <div className="mt-3 flex flex-wrap items-center gap-3"><PrimaryButton type="button" disabled={researchBusy} onClick={() => void runResearchInference()}>{researchBusy ? 'Running model…' : 'Run research inference'}</PrimaryButton><span className="text-xs text-[var(--shell-muted)]">Personal score gate remains NOT_ENOUGH_EVIDENCE.</span></div>
      {researchResult && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-bold">Raw research estimate: {researchResult.native_prediction_0_to_2?.toFixed(4)} / 2 · {researchResult.evidence_status}</p><p className="mt-2">{researchResult.interpretation}</p><p className="mt-2 text-xs">{researchResult.model_version} · {researchResult.inference_latency_ms} ms · {researchResult.limitations?.join(' ')}</p><p className="mt-2 font-mono text-[11px] text-amber-800">Execution {researchResult.execution_id} · artifact {researchResult.artifact_sha256?.slice(0, 12)}…</p></div>}
    </details>
    {catalogue && <Panel className="mt-6 p-5"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Personal evidence</p><h2 className="mt-2 text-xl font-bold">Weakest phoneme evidence</h2></div><span className="text-xs font-semibold text-[var(--shell-muted)]">Score range: 0–2</span></div><div className="mt-4 overflow-x-auto rounded-lg border border-[var(--shell-line)]"><table className="w-full text-left text-sm"><thead className="bg-[var(--shell-control)] text-xs uppercase tracking-wide text-[var(--shell-muted)]"><tr><th className="px-3 py-2">Sound</th><th className="px-3 py-2">Attempts</th><th className="px-3 py-2">Score range</th><th className="px-3 py-2">Practice words</th></tr></thead><tbody>{catalogue.weakest_phonemes.length ? catalogue.weakest_phonemes.map((sound) => <tr key={sound} className="border-t border-[var(--shell-line)]"><td className="px-3 py-3 font-bold">/{sound}/</td><td className="px-3 py-3 text-[var(--shell-muted)]">Not reported</td><td className="px-3 py-3 text-[var(--shell-muted)]">Not reported</td><td className="px-3 py-3 text-[var(--shell-muted)]">See practice catalogue</td></tr>) : <tr><td colSpan={4} className="px-3 py-5 text-center font-semibold text-[var(--shell-muted)]">Not enough evidence</td></tr>}</tbody></table></div><p className="mt-3 text-xs leading-5 text-[var(--shell-muted)]">Personal rankings are withheld unless the existing evidence and calibration gates permit them. General prompts below are not measured weaknesses.</p></Panel>}
    {catalogue && <Panel className="mt-6 p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">General practice catalogue</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Choose a sound to practise</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--shell-muted)]">{catalogue.explanation}</p></div><span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">{catalogue.assessment_status.replace(/_/g, ' ')}</span></div><div className="mt-5 grid gap-4 lg:grid-cols-[.8fr_1.2fr]"><div className="max-h-72 overflow-y-auto rounded-xl border border-[var(--shell-line)] p-2">{catalogue.general_practice.map((sound) => <button key={sound.id} type="button" onClick={() => practiseSound(sound)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm ${selectedSound?.id === sound.id ? 'bg-[var(--shell-ink)] text-white' : 'text-[var(--shell-ink)] hover:bg-[var(--shell-control)]'}`}><span><span className="font-bold">{sound.symbol}</span><span className="ml-2 opacity-80">{sound.ipa}</span></span><span className="text-xs opacity-70">Practise</span></button>)}</div>{selectedSound && <div className="rounded-xl bg-[var(--shell-control)] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-3xl font-extrabold text-[var(--shell-ink)]">{selectedSound.symbol} <span className="text-xl font-semibold text-[var(--shell-muted)]">{selectedSound.ipa}</span></p><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{selectedSound.instruction}</p></div><div className="flex gap-2"><SecondaryButton type="button" onClick={() => playReference(selectedSound)}>Play reference</SecondaryButton><PrimaryButton type="button" onClick={() => practiseSound(selectedSound)}>Use sentence</PrimaryButton></div></div><p className="mt-4 text-sm text-[var(--shell-ink)]"><span className="font-bold">Words:</span> {selectedSound.practice_words.join(' · ')}</p><p className="mt-2 text-sm leading-6 text-[var(--shell-ink)]"><span className="font-bold">Sentence:</span> {selectedSound.practice_sentence}</p><p className="mt-3 text-xs leading-5 text-[var(--shell-muted)]">Contrasts: {selectedSound.contrasting_sounds.join(', ') || 'not listed'} · {selectedSound.reference_audio_note}</p></div>}</div><p className="mt-4 text-xs leading-5 text-[var(--shell-muted)]">This catalogue is not a measured personal weakness list. The lab can return transcript and timing evidence after you record; it does not assign phoneme correctness or convert this research to an IELTS band.</p></Panel>}
    {catalogue && <section className="mt-8" aria-labelledby="practice-cards-heading"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Practice cards</p><h2 id="practice-cards-heading" className="mt-2 text-xl font-bold">General sound practice</h2></div><span className="text-xs text-[var(--shell-muted)]">No correctness score assigned</span></div><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{catalogue.general_practice.map((sound) => <article key={sound.id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><p className="text-2xl font-bold text-[var(--shell-action)]">/{sound.symbol}/ <span className="text-sm font-semibold text-[var(--shell-muted)]">{sound.ipa}</span></p><p className="mt-3 text-sm font-bold">{sound.practice_words.join(' · ')}</p><p className="mt-2 text-xs leading-5 text-[var(--shell-muted)]">{sound.instruction}</p><div className="mt-3 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={() => playReference(sound)}>Play reference</SecondaryButton><PrimaryButton type="button" onClick={() => practiseSound(sound)}>Use sentence</PrimaryButton></div></article>)}</div></section>}
    <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Prepare recording</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Known text practice</h2><label htmlFor="pronunciation-reference" className="mt-6 block text-sm font-bold text-[var(--shell-ink)]">Reference text</label><textarea id="pronunciation-reference" className="mt-2 min-h-40 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-3 text-sm leading-7 text-[var(--shell-ink)] outline-none placeholder:text-[var(--shell-muted)] focus:border-[var(--shell-action)]" value={referenceText} onChange={(event) => setReferenceText(event.target.value)} placeholder="Paste a short sentence or paragraph to practise aloud…" /><label htmlFor="pronunciation-variant" className="mt-5 block text-sm font-bold text-[var(--shell-ink)]">Reference variety</label><select id="pronunciation-variant" className="mt-2 min-h-11 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-2.5 text-sm text-[var(--shell-ink)]" value={variant} onChange={(event) => setVariant(event.target.value as 'british' | 'american')}><option value="british">British English</option><option value="american">American English</option></select><div className="mt-5 flex flex-wrap items-center gap-3"><PrimaryButton type="button" onClick={isRecording ? stopRecording : () => void startRecording()} className={isRecording ? 'bg-rose-600 text-white' : ''}>{isRecording ? `Stop recording · ${recordingSeconds}s` : 'Record from microphone'}</PrimaryButton><span className="text-xs text-[var(--shell-muted)]">or upload audio</span></div><input className="mt-3 block w-full rounded-lg border border-dashed border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-4 text-sm text-[var(--shell-muted)]" type="file" accept="audio/*" onChange={(event) => selectAudio(event.target.files?.[0] ?? null)} />{recordingUrl && <audio className="mt-4 w-full" controls src={recordingUrl} aria-label="Pronunciation recording playback" />}<PrimaryButton type="button" disabled={!file || !referenceText.trim() || isWorking} onClick={() => void submit()} className="mt-5">{isWorking ? 'Analyzing…' : 'Analyze alignment evidence'}</PrimaryButton></Panel><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Review evidence</p>{!assessment && <div className="mt-6"><EmptyState title="No recording analyzed yet" description="Your transcript timing and alignment evidence will appear here. No phoneme correctness score will be shown." /></div>}{assessment && <div className="mt-6"><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Alignment', `${assessment.analysis.alignment_score}%`], ['Fluency proxy', assessment.analysis.fluency_score.toFixed(1)], ['Pace', `${assessment.analysis.pace_wpm} WPM`], ['Pauses', String(assessment.analysis.pause_count)]].map(([label, value]) => <div key={label} className="rounded-lg bg-[var(--shell-control)] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">{label}</p><p className="mt-2 text-xl font-extrabold text-[var(--shell-ink)]">{value}</p></div>)}</div><h2 className="mt-7 text-lg font-bold text-[var(--shell-ink)]">Transcript</h2><p className="mt-2 rounded-lg bg-[var(--shell-control)] p-4 text-sm leading-6 text-[var(--shell-muted)]">{assessment.analysis.transcript || 'No speech was detected.'}</p>{assessment.forced_alignment ? <div className="mt-6"><p className="text-sm leading-6 text-[var(--shell-muted)]">{assessment.forced_alignment.message}</p><AlignmentTable title="Words" intervals={assessment.forced_alignment.words} /><AlignmentTable title="Phoneme boundaries" intervals={assessment.forced_alignment.phonemes} /></div> : <p className="mt-5 text-sm text-[var(--shell-muted)]">MFA alignment was not returned for this recording.</p>}<p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{assessment.limitation} Correctness and accent scoring remain disabled pending validated human-labelled assessment.</p></div>}</Panel></div>
    <Panel className="mt-8 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Speech analytics</p><h2 className="mt-2 text-xl font-bold">Timing evidence after a recording</h2><p className="mt-2 text-sm text-[var(--shell-muted)]">Review pace, pauses, and transcript alignment without turning proxy evidence into a phoneme score.</p></div><a href="/speech/analytics" className="inline-flex min-h-10 items-center rounded-lg border border-[var(--shell-line)] px-3 py-2 text-sm font-bold">Open Speech Analytics</a></div></Panel>
  </PageFrame>
}
