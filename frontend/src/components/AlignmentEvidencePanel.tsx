import { useEffect, useRef, useState } from 'react'

import { analyzePronunciation, synthesizeSpeech } from '../services/api'
import type { AlignedWord, ForcedAlignmentEvidence, PronunciationAssessment } from '../types/api'

type Props = {
  alignment: ForcedAlignmentEvidence
  transcriptWords: AlignedWord[]
  audioSrc?: string | null
  referenceVariant?: 'british' | 'american'
}

export function AlignmentEvidencePanel({ alignment, transcriptWords, audioSrc, referenceVariant = 'british' }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const stopTimerRef = useRef<number | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const [selectedWord, setSelectedWord] = useState<number | null>(null)
  const [isReferenceLoading, setIsReferenceLoading] = useState<number | null>(null)
  const [isRecordingWord, setIsRecordingWord] = useState(false)
  const [practiceAssessment, setPracticeAssessment] = useState<PronunciationAssessment | null>(null)
  const [error, setError] = useState('')

  useEffect(() => () => {
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current)
    if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop()
    recorderRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  function playSegment(start: number, end: number) {
    const audio = audioRef.current
    if (!audio || !audioSrc) return
    audio.currentTime = start
    void audio.play().catch(() => setError('The browser could not play this recording segment.'))
    if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current)
    stopTimerRef.current = window.setTimeout(() => { audio.pause() }, Math.max(0, (end - start) * 1000))
  }

  async function playReference(label: string, index: number) {
    setError(''); setIsReferenceLoading(index)
    try {
      const blob = await synthesizeSpeech(label)
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audio.onended = () => URL.revokeObjectURL(url)
      await audio.play()
    } catch (referenceError) {
      setError(referenceError instanceof Error ? referenceError.message : 'Reference pronunciation audio is unavailable.')
    } finally { setIsReferenceLoading(null) }
  }

  function startWordRecording(label: string) {
    setError(''); setPracticeAssessment(null)
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone recording.'); return }
    void navigator.mediaDevices.getUserMedia({ audio: true }).then((stream) => {
      const preferredType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, preferredType ? { mimeType: preferredType } : undefined)
      chunksRef.current = []; streamRef.current = stream; recorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunksRef.current.push(event.data) }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const file = new File([blob], 'word-practice.webm', { type: blob.type })
        stream.getTracks().forEach((track) => track.stop())
        if (streamRef.current === stream) streamRef.current = null
        recorderRef.current = null
        chunksRef.current = []
        setIsRecordingWord(false)
        void analyzePronunciation(file, label, referenceVariant).then(setPracticeAssessment).catch((practiceError: unknown) => setError(practiceError instanceof Error ? practiceError.message : 'Unable to analyze the word practice recording'))
      }
      recorder.start(150); setIsRecordingWord(true)
    }).catch((recordingError: unknown) => setError(recordingError instanceof Error ? recordingError.message : 'Microphone permission was not granted'))
  }

  function stopWordRecording() { if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop(); streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; recorderRef.current = null }

  const categories = ['skipped', 'repeated', 'substituted'] as const
  return <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5" aria-label="MFA alignment evidence">
    {audioSrc && <audio ref={audioRef} src={audioSrc} preload="metadata" className="hidden" />}
    <p className="text-xs font-bold uppercase tracking-wide text-teal-700">Timestamped alignment evidence</p>
    <p className="mt-2 text-sm leading-6 text-slate-600">{alignment.message} Click a word to play its recorded segment. Reference audio is generated only when the configured TTS service is available.</p>
    <div className="mt-4 flex flex-wrap gap-2">{alignment.words.map((word, index) => <div key={`${word.label}-${index}`} className="flex items-center gap-1"><button type="button" disabled={!audioSrc} onClick={() => { setSelectedWord(index); playSegment(word.start, word.end) }} className={`rounded-lg px-3 py-2 text-sm font-bold ${selectedWord === index ? 'bg-teal-700 text-white' : 'bg-white text-slate-800 ring-1 ring-slate-200'} disabled:cursor-not-allowed disabled:opacity-60`} title={`${word.start.toFixed(2)}s–${word.end.toFixed(2)}s`}>{word.label}<span className="ml-1 text-[10px] font-normal">{word.start.toFixed(2)}–{word.end.toFixed(2)}s</span></button><button type="button" onClick={() => void playReference(word.label, index)} className="rounded-lg bg-white px-2 py-2 text-xs font-bold text-violet-700 ring-1 ring-slate-200" aria-label={`Play reference pronunciation for ${word.label}`}>{isReferenceLoading === index ? '…' : 'Ref'}</button></div>)}</div>
    {selectedWord !== null && alignment.words[selectedWord] && <div className="mt-4 rounded-xl bg-white p-4"><p className="text-sm font-bold text-slate-800">Practice “{alignment.words[selectedWord].label}”</p><p className="mt-1 text-xs text-slate-500">Record this word again for feedback-only alignment. No word or phoneme score is assigned.</p><button type="button" onClick={() => isRecordingWord ? stopWordRecording() : startWordRecording(alignment.words[selectedWord].label)} className={`mt-3 rounded-lg px-3 py-2 text-sm font-bold ${isRecordingWord ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'}`}>{isRecordingWord ? 'Stop word recording' : 'Record this word again'}</button>{practiceAssessment && <p className="mt-3 text-xs leading-5 text-amber-800">{practiceAssessment.limitation}</p>}</div>}
    <div className="mt-5 grid gap-3 sm:grid-cols-3">{categories.map((category) => { const items = transcriptWords.filter((item) => item.classification === category); return <div key={category} className="rounded-xl bg-white p-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">{category}</p><p className="mt-2 text-sm text-slate-700">{items.length ? items.map((item, index) => <span key={`${category}-${index}`} className="mr-2">{item.reference ?? item.actual}</span>) : 'None observed'}</p></div> })}</div>
    <div className="mt-5 overflow-x-auto rounded-xl bg-white"><table className="w-full text-left text-xs"><caption className="p-3 text-left font-bold text-slate-600">Phoneme boundaries — timing evidence only</caption><thead className="border-t border-slate-100 text-slate-400"><tr><th className="px-3 py-2">Phoneme</th><th className="px-3 py-2">Start</th><th className="px-3 py-2">End</th></tr></thead><tbody>{alignment.phonemes.map((phone, index) => <tr key={`${phone.label}-${index}`} className="border-t border-slate-100"><td className="px-3 py-2 font-bold">{phone.label}</td><td className="px-3 py-2">{phone.start.toFixed(3)}s</td><td className="px-3 py-2">{phone.end.toFixed(3)}s</td></tr>)}</tbody></table></div>
    <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">Uncertain evidence: transcription, alignment, accent, and recording quality can affect these boundaries. They do not indicate pronunciation correctness.</p>
    {error && <p className="mt-3 text-sm font-medium text-rose-700" role="alert">{error}</p>}
  </section>
}
