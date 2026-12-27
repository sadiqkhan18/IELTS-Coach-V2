import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getSpeechStatus, synthesizeSpeech, transcribeAudio } from '../services/api'
import type { SpeechStatus } from '../types/api'

export function SpeechStudioPage() {
  const [status, setStatus] = useState<SpeechStatus | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [transcript, setTranscript] = useState('')
  const [synthesisText, setSynthesisText] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isWorking, setIsWorking] = useState(false)

  useEffect(() => {
    getSpeechStatus().then(setStatus).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load speech status'))
  }, [])

  async function handleTranscribe() {
    if (!file) return
    setError('')
    setMessage('')
    setIsWorking(true)
    try {
      const result = await transcribeAudio(file)
      setTranscript(result.text)
      setMessage(`Transcribed in ${result.language}.`)
    } catch (transcriptionError) {
      setError(transcriptionError instanceof Error ? transcriptionError.message : 'Transcription failed')
    } finally {
      setIsWorking(false)
    }
  }

  async function handleSynthesize() {
    if (!synthesisText.trim()) return
    setError('')
    setMessage('')
    setIsWorking(true)
    try {
      const audio = await synthesizeSpeech(synthesisText)
      const url = URL.createObjectURL(audio)
      const link = document.createElement('a')
      link.href = url
      link.download = 'ielts-coach-speech.wav'
      link.click()
      URL.revokeObjectURL(url)
      setMessage('Audio generated and downloaded.')
    } catch (synthesisError) {
      setError(synthesisError instanceof Error ? synthesisError.message : 'Speech synthesis failed')
    } finally {
      setIsWorking(false)
    }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/dashboard" className="text-sm font-bold text-slate-500 hover:text-slate-950">← Dashboard</Link></div></header><main className="mx-auto max-w-6xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Speech studio</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Listen, speak, improve.</h1><p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">Upload a recording for local Whisper transcription or turn practice text into audio with Piper. Models and voice files must be configured locally; IELTS-Coach never downloads them automatically.</p>{status && <div className="mt-7 grid gap-3 sm:grid-cols-2"><div className={`rounded-2xl border p-4 ${status.whisper.configured && status.whisper.dependency_available ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Whisper STT</p><p className="mt-2 text-sm font-bold">{status.whisper.configured && status.whisper.dependency_available ? 'Ready' : 'Needs local model setup'}</p><p className="mt-1 text-xs text-slate-500">CPU · {status.whisper.compute_type}</p></div><div className={`rounded-2xl border p-4 ${status.piper.configured && status.piper.executable_available ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Piper TTS</p><p className="mt-2 text-sm font-bold">{status.piper.configured && status.piper.executable_available ? 'Ready' : 'Needs local voice setup'}</p><p className="mt-1 text-xs text-slate-500">Offline voice synthesis</p></div></div>}{error && <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}{message && <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{message}</p>}<div className="mt-8 grid gap-6 lg:grid-cols-2"><section className="rounded-3xl border border-slate-200 bg-white p-7"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Speech to text</p><h2 className="mt-3 text-2xl font-bold text-slate-950">Transcribe a recording</h2><p className="mt-2 text-sm leading-6 text-slate-500">Choose an audio file and Whisper will return a transcript you can use in a speaking practice response.</p><input className="mt-6 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-sm text-slate-500" type="file" accept="audio/*" onChange={(event) => setFile(event.target.files?.[0] ?? null)} /><button disabled={!file || isWorking} onClick={handleTranscribe} className="mt-4 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{isWorking ? 'Processing…' : 'Transcribe with Whisper'}</button><textarea className="mt-5 min-h-36 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 outline-none focus:border-teal-500 focus:bg-white" value={transcript} onChange={(event) => setTranscript(event.target.value)} placeholder="Your transcript will appear here…" /></section><section className="rounded-3xl bg-slate-950 p-7 text-white"><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-300">Text to speech</p><h2 className="mt-3 text-2xl font-bold">Hear a practice answer</h2><p className="mt-2 text-sm leading-6 text-slate-400">Generate a WAV file using your configured local Piper voice.</p><textarea className="mt-6 min-h-36 w-full rounded-xl border border-white/10 bg-white/10 px-4 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500 focus:border-teal-400" value={synthesisText} onChange={(event) => setSynthesisText(event.target.value)} placeholder="Type text to synthesize…" /><button disabled={!synthesisText.trim() || isWorking} onClick={handleSynthesize} className="mt-4 rounded-xl bg-teal-500 px-5 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">{isWorking ? 'Generating…' : 'Generate Piper audio'}</button></section></div></main></div>
}
