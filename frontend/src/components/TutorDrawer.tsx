import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { createTutorConversation, getTutorConversation, getTutorConversations, sendTutorMessage, transcribeAudio } from '../services/api'
import { fileFromRecording } from '../services/audio'
import type { TutorMessage } from '../types/api'

function optimisticMessage(content: string): TutorMessage {
  return { id: Date.now(), role: 'user', content, tool_names: [], sources: [], actions: [], quiz: null, corrections: [], mode: 'Free English Conversation', provider: 'browser', uncertainty: null, created_at: new Date().toISOString() }
}

export function TutorDrawer() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [input, setInput] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [error, setError] = useState('')
  const [lastFailedContent, setLastFailedContent] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const sendInFlight = useRef(false)
  const strictMock = /\/(writing|speaking)\/mock$|\/mock-exam$/.test(location.pathname)

  useEffect(() => {
    if (!open || conversationId) return
    let cancelled = false
    setIsBusy(true)
    getTutorConversations().then(async (items) => {
      const conversation = items[0] ?? await createTutorConversation({ personalization_enabled: true })
      if (cancelled) return
      setConversationId(conversation.id)
      const detail = await getTutorConversation(conversation.id)
      if (!cancelled) setMessages(detail.messages)
    }).catch((cause: unknown) => { if (!cancelled) setError(cause instanceof Error ? cause.message : 'Tutor is unavailable right now.') }).finally(() => { if (!cancelled) setIsBusy(false) })
    return () => { cancelled = true }
  }, [open])

  useEffect(() => () => { if (recorder.current?.state !== 'inactive') recorder.current?.stop(); recorder.current = null }, [])

  async function send(content = input.trim()) {
    if (!content || !conversationId || isBusy || sendInFlight.current) return
    sendInFlight.current = true
    setInput(''); setError(''); setIsBusy(true)
    const optimistic = optimisticMessage(content)
    setMessages((current) => [...current, optimistic])
    try {
      const response = await sendTutorMessage(conversationId, content, true, 'gentle')
      setLastFailedContent('')
      setMessages((current) => [...current.filter((item) => item.id !== optimistic.id), response])
    } catch (cause) {
      setMessages((current) => current.filter((item) => item.id !== optimistic.id))
      setLastFailedContent(content)
      setError(cause instanceof Error ? cause.message : 'Tutor response failed.')
    } finally { sendInFlight.current = false; setIsBusy(false) }
  }

  async function toggleRecording() {
    if (isRecording) { recorder.current?.stop(); return }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('Voice input is not supported in this browser.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const nextRecorder = new MediaRecorder(stream)
      chunks.current = []
      nextRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      nextRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop()); recorder.current = null; setIsRecording(false)
        try {
          const file = fileFromRecording(new Blob(chunks.current, { type: nextRecorder.mimeType || 'audio/webm' }), 'tutor-question.webm')
          if (!file) throw new Error('No audio was captured. Please try again.')
          const transcript = await transcribeAudio(file)
          if (!transcript.text.trim()) throw new Error('No speech was detected. Please try again.')
          setInput(transcript.text.trim())
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Voice transcription failed.') }
        chunks.current = []
      }
      recorder.current = nextRecorder; nextRecorder.start(); setIsRecording(true); setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Microphone permission was not granted.') }
  }

  if (strictMock) return null

  const romanUrduRequested = messages.some((message) => message.role === 'user' && /\b(roman\s+urdu|urdu)\b/i.test(message.content))

  return <>
    <button type="button" aria-label="Open AI Tutor" onClick={() => setOpen(true)} className="tutor-launcher fixed bottom-5 right-5 z-30 inline-flex items-center gap-3 rounded-full border-2 border-[var(--shell-gold)] bg-[var(--shell-ink)] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5 sm:bottom-6 sm:right-6">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--shell-gold)] text-[var(--shell-ink)]">AI</span><span>Ask Tutor</span>
    </button>
    {open && <div className="fixed bottom-5 right-5 z-50 w-[min(26rem,calc(100vw-2rem))] h-[min(34rem,calc(100vh-7rem))] sm:bottom-6 sm:right-6" role="dialog" aria-modal="false" aria-label="AI Tutor">
      <aside className="tutor-drawer flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] shadow-[0_18px_60px_rgba(20,33,28,0.22)]">
        <header className="flex items-center justify-between border-b border-[var(--shell-line)] px-5 py-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-gold)]">Personal learning</p><h2 className="mt-1 text-xl font-bold">Ask your AI Tutor</h2></div><button type="button" aria-label="Close AI Tutor" onClick={() => setOpen(false)} className="min-h-10 min-w-10 rounded-lg border border-[var(--shell-line)] text-xl text-[var(--shell-muted)]">×</button></header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--shell-background)] p-4">{messages.length === 0 && !isBusy && <p className="rounded-xl border border-dashed border-[var(--shell-line)] bg-[var(--shell-surface)] p-4 text-sm leading-6 text-[var(--shell-muted)]">Ask about grammar, vocabulary, mistakes, or your next IELTS practice.</p>}{messages.map((message) => <div key={message.id} className={`rounded-xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'ml-8 border border-[var(--shell-action)] bg-[var(--shell-control)] text-[var(--shell-ink)]' : 'mr-4 border border-[var(--shell-line)] bg-[var(--shell-surface)] text-[var(--shell-ink)]'}`}><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">{message.role === 'user' ? 'You' : message.provider === 'provider_unavailable' ? 'AI provider unavailable' : message.provider === 'rule_based_grammar' ? 'English teacher · supported correction' : 'AI tutor'}</p><p className="whitespace-pre-wrap">{message.content}</p>{message.role === 'assistant' && (message.corrections ?? []).map((correction) => <div key={correction.issue_id} className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><p className="font-bold">{correction.original} → {correction.suggestion}</p><p className="mt-1 leading-5">{correction.explanation}</p>{romanUrduRequested && <p className="mt-1 leading-5">{correction.roman_urdu_explanation ?? 'Is jumlay mein yeh istemal zyada fitri aur durust hai.'}</p>}</div>)}</div>)}{isBusy && <p className="text-xs font-semibold text-[var(--shell-muted)]" role="status">Tutor is preparing a grounded response…</p>}{error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert"><p>{error}</p>{lastFailedContent && <button type="button" onClick={() => void send(lastFailedContent)} disabled={isBusy} className="mt-2 underline disabled:opacity-50">Retry request</button>}</div>}</div>
        <div className="border-t border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><textarea aria-label="Tutor message" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} rows={3} placeholder="Ask a focused question…" className="w-full resize-none rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm outline-none focus:border-[var(--shell-action)]" /><div className="mt-2 flex items-center justify-between gap-2"><button type="button" onClick={() => void toggleRecording()} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">{isRecording ? 'Stop mic' : 'Voice'}</button><div className="flex items-center gap-3"><Link to="/tutor" onClick={() => setOpen(false)} className="text-xs font-bold text-[var(--shell-action)]">Full Tutor</Link><button type="button" onClick={() => void send()} disabled={!input.trim() || isBusy} className="rounded-lg bg-[var(--shell-action)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Send</button></div></div></div>
      </aside>
    </div>}
  </>
}
