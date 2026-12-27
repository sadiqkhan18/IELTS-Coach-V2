import { useEffect, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getSpeechStatus, synthesizeSpeech, transcribeAudio } from '../services/api'
import type { SpeechStatus } from '../types/api'

export function SpeechStudioRedesignPage() {
  const [status, setStatus] = useState<SpeechStatus | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [transcript, setTranscript] = useState('')
  const [synthesisText, setSynthesisText] = useState('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)

  useEffect(() => { getSpeechStatus().then(setStatus).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speech status')) }, [])
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl) }, [audioUrl])

  async function handleTranscribe() {
    if (!file) { setError('Choose an audio file before transcription.'); return }
    setError(''); setMessage(''); setIsWorking(true)
    try { const result = await transcribeAudio(file); setTranscript(result.text); setMessage(`Transcribed in ${result.language}.`); } catch (transcriptionError) { setError(transcriptionError instanceof Error ? transcriptionError.message : 'Transcription failed') } finally { setIsWorking(false) }
  }

  async function handleSynthesize() {
    if (!synthesisText.trim()) { setError('Enter text before generating audio.'); return }
    setError(''); setMessage(''); setIsWorking(true)
    try { const audio = await synthesizeSpeech(synthesisText); const url = URL.createObjectURL(audio); setAudioUrl((current) => { if (current) URL.revokeObjectURL(current); return url }); const link = document.createElement('a'); link.href = url; link.download = 'ielts-coach-speech.wav'; link.click(); setMessage('Audio generated. Preview it here or use the downloaded WAV file.') } catch (synthesisError) { setError(synthesisError instanceof Error ? synthesisError.message : 'Speech synthesis failed') } finally { setIsWorking(false) }
  }

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Speech studio · local tools" title="Listen, speak, improve." description="Transcribe a recording with the configured local Whisper model or turn practice text into audio. Speech models and voice files are optional and are never downloaded automatically." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/speaking')}>Open Speaking examiner</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {message && <div className="mt-6"><StatusMessage tone="success">{message}</StatusMessage></div>}
    {status && <div className="mt-6 grid gap-3 sm:grid-cols-2"><div className={`rounded-xl border p-4 ${status.whisper.configured && status.whisper.dependency_available ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Whisper STT</p><p className="mt-2 text-sm font-bold text-[var(--shell-ink)]">{status.whisper.configured && status.whisper.dependency_available ? 'Ready' : 'Needs local model setup'}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{status.whisper.device} · {status.whisper.compute_type}</p></div><div className={`rounded-xl border p-4 ${status.piper.configured && status.piper.executable_available ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Piper TTS</p><p className="mt-2 text-sm font-bold text-[var(--shell-ink)]">{status.piper.configured && status.piper.executable_available ? 'Ready' : 'Needs local voice setup'}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">Offline voice synthesis</p></div></div>}
    <div className="mt-8 grid gap-6 lg:grid-cols-2"><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Speech to text</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Transcribe a recording</h2><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">Choose an audio file and the configured local model will return a transcript. The model must already be installed.</p><input aria-label="Audio recording for transcription" className="mt-6 block w-full rounded-lg border border-dashed border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-4 text-sm text-[var(--shell-muted)]" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><PrimaryButton type="button" disabled={!file || isWorking} onClick={() => void handleTranscribe()} className="mt-4">{isWorking ? 'Processing…' : 'Transcribe with Whisper'}</PrimaryButton><label htmlFor="speech-transcript" className="mt-5 block text-sm font-bold text-[var(--shell-ink)]">Transcript</label><textarea id="speech-transcript" className="mt-2 min-h-36 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-3 text-sm leading-6 text-[var(--shell-ink)] outline-none placeholder:text-[var(--shell-muted)] focus:border-[var(--shell-action)]" value={transcript} onChange={(event) => setTranscript(event.target.value)} placeholder="Your transcript will appear here…" /></Panel><Panel className="bg-[var(--shell-ink)] p-6 text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-300">Text to speech</p><h2 className="mt-2 text-xl font-bold">Hear a practice answer</h2><p className="mt-2 text-sm leading-6 text-slate-300">Generate a WAV using the configured local voice service. This does not claim an IELTS pronunciation score.</p><label htmlFor="speech-synthesis-text" className="mt-6 block text-sm font-bold text-slate-200">Text to synthesize</label><textarea id="speech-synthesis-text" className="mt-2 min-h-36 w-full rounded-lg border border-white/10 bg-white/10 px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-400 focus:border-teal-300" value={synthesisText} onChange={(event) => setSynthesisText(event.target.value)} placeholder="Type text to synthesize…" /><PrimaryButton type="button" disabled={!synthesisText.trim() || isWorking} onClick={() => void handleSynthesize()} className="mt-4 bg-teal-400 text-slate-950">{isWorking ? 'Generating…' : 'Generate Piper audio'}</PrimaryButton>{audioUrl ? <audio controls className="mt-5 w-full" src={audioUrl} aria-label="Generated speech preview" /> : <div className="mt-5"><EmptyState title="No generated audio yet" description="A preview will appear after the configured TTS service returns audio." /></div>}</Panel></div>
  </PageFrame>
}
