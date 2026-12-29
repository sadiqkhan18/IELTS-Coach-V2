import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { createTutorConversation, deleteTutorConversation, getTutorConversation, getTutorConversations, sendTutorMessage, transcribeAudio } from '../services/api'
import { fileFromRecording } from '../services/audio'
import type { TutorConversation, TutorMessage } from '../types/api'
import { TutorBird, TutorBirdAvatar } from './TutorBird'

function optimisticMessage(content: string): TutorMessage {
  return { id: -Date.now(), role: 'user', content, tool_names: [], sources: [], actions: [], quiz: null, corrections: [], mode: 'Free English Conversation', provider: 'browser', uncertainty: null, created_at: new Date().toISOString() }
}

function shortTitle(title: string) {
  return title.length > 34 ? `${title.slice(0, 34).trimEnd()}...` : title
}

export function TutorDrawerOptimized() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [conversations, setConversations] = useState<TutorConversation[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [input, setInput] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [error, setError] = useState('')
  const [lastFailedContent, setLastFailedContent] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const requestController = useRef<AbortController | null>(null)
  const turn = useRef(0)
  const sendInFlight = useRef(false)
  const strictMock = /\/(writing|speaking)\/mock$|\/mock-exam$/.test(location.pathname)

  function invalidateTurn() {
    turn.current += 1
    requestController.current?.abort()
    requestController.current = null
    sendInFlight.current = false
    setIsBusy(false)
  }

  function resetDraft() {
    invalidateTurn()
    setConversationId(null)
    setMessages([])
    setInput('')
    setError('')
    setLastFailedContent('')
  }

  function openTutor() {
    if (open) return
    resetDraft()
    setHistoryOpen(false)
    setOpen(true)
  }

  function closeTutor() {
    invalidateTurn()
    setOpen(false)
  }

  async function loadHistory() {
    setHistoryOpen(true)
    if (historyLoading) return
    setHistoryLoading(true)
    try { setConversations(await getTutorConversations()) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load tutor history.') } finally { setHistoryLoading(false) }
  }

  async function loadConversation(id: number) {
    invalidateTurn()
    const requestTurn = turn.current
    try {
      const conversation = await getTutorConversation(id)
      if (!open || requestTurn !== turn.current) return
      setConversationId(id)
      setMessages(conversation.messages)
      setInput('')
      setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load this conversation.') }
  }

  async function send(content = input.trim()) {
    if (!content || isBusy || sendInFlight.current) return
    const requestTurn = turn.current
    sendInFlight.current = true
    setInput('')
    setError('')
    setLastFailedContent('')
    setIsBusy(true)
    const optimistic = optimisticMessage(content)
    setMessages((current) => [...current, optimistic])
    let targetId = conversationId
    let createdConversation: TutorConversation | null = null
    try {
      if (!targetId) {
        createdConversation = await createTutorConversation({ personalization_enabled: true })
        if (requestTurn !== turn.current) {
          void deleteTutorConversation(createdConversation.id).catch(() => undefined)
          return
        }
        targetId = createdConversation.id
        setConversationId(targetId)
        setConversations((current) => [createdConversation as TutorConversation, ...current])
      }
      const controller = new AbortController()
      requestController.current = controller
      const response = await sendTutorMessage(targetId, content, true, 'gentle', controller.signal)
      if (requestTurn !== turn.current) return
      const renderMark = `tutor-render-${Date.now()}`
      performance.mark(`${renderMark}-response`)
      setMessages((current) => [...current.filter((item) => item.id !== optimistic.id), response])
      requestAnimationFrame(() => { performance.mark(`${renderMark}-paint`); performance.measure(renderMark, `${renderMark}-response`, `${renderMark}-paint`) })
      setConversations((current) => current.map((item) => item.id === targetId ? { ...item, title: item.title === 'New tutor conversation' ? shortTitle(content) : item.title, updated_at: new Date().toISOString() } : item))
    } catch (cause) {
      if (requestTurn !== turn.current || (cause instanceof DOMException && cause.name === 'AbortError')) return
      setMessages((current) => current.filter((item) => item.id !== optimistic.id))
      setLastFailedContent(content)
      setError(cause instanceof Error ? cause.message : 'Tutor response failed.')
    } finally {
      if (requestTurn === turn.current) {
        requestController.current = null
        sendInFlight.current = false
        setIsBusy(false)
      }
      void createdConversation
    }
  }

  async function deleteChat(id: number) {
    if (!window.confirm('Delete this conversation?')) return
    const deletingCurrent = id === conversationId
    if (deletingCurrent) resetDraft()
    try {
      await deleteTutorConversation(id)
      setConversations((current) => current.filter((item) => item.id !== id))
      if (deletingCurrent) setHistoryOpen(true)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete this conversation.') }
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

  useEffect(() => () => { invalidateTurn(); if (recorder.current?.state !== 'inactive') recorder.current?.stop(); recorder.current = null }, [])

  if (strictMock) return null
  const romanUrduRequested = messages.some((message) => message.role === 'user' && /\b(roman\s+urdu|urdu)\b/i.test(message.content))
  const currentConversation = conversations.find((item) => item.id === conversationId)

  return <>
    <TutorBird onOpen={openTutor} />
    {open && <div className="fixed bottom-5 right-5 z-50 h-[min(36rem,calc(100vh-7rem))] w-[min(27rem,calc(100vw-2rem))] sm:bottom-6 sm:right-6" role="dialog" aria-modal="false" aria-label="AI Tutor">
      <aside className="tutor-drawer flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] shadow-[0_18px_60px_rgba(20,33,28,0.22)]">
        <header className="flex items-center gap-3 border-b border-[var(--shell-line)] px-5 py-3"><TutorBirdAvatar /><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-gold)]">Personal learning</p><h2 className="mt-1 truncate text-xl font-bold">Ask your AI Tutor</h2></div><button type="button" aria-label="Close AI Tutor" onClick={closeTutor} className="min-h-10 min-w-10 rounded-lg border border-[var(--shell-line)] text-xl text-[var(--shell-muted)]">x</button></header>
        <div className="border-b border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2"><div className="flex items-center justify-between gap-2"><button type="button" onClick={() => void loadHistory()} aria-expanded={historyOpen} className="text-xs font-bold text-[var(--shell-action)]">{historyOpen ? 'Hide chats' : 'Chats / History'}</button><button type="button" onClick={resetDraft} className="rounded-lg border border-[var(--shell-line)] px-3 py-1.5 text-xs font-bold text-[var(--shell-muted)]">New Chat</button></div>{historyOpen && <div className="mt-2 max-h-32 space-y-1 overflow-y-auto" aria-label="Chat history">{historyLoading && <p className="px-2 py-1 text-xs text-[var(--shell-muted)]">Loading chats...</p>}{!historyLoading && conversations.length === 0 && <p className="px-2 py-1 text-xs text-[var(--shell-muted)]">Saved chats will appear here after your first message.</p>}{conversations.map((item) => <div key={item.id} className={`flex items-center gap-1 rounded-lg px-2 py-1 ${item.id === conversationId ? 'bg-teal-50 text-teal-900' : 'text-[var(--shell-muted)]'}`}><button type="button" aria-current={item.id === conversationId ? 'true' : undefined} onClick={() => void loadConversation(item.id)} className="min-w-0 flex-1 !border-0 !bg-transparent !p-1 text-left text-xs font-semibold"><span className="block truncate">{shortTitle(item.title)}</span><span className="text-[10px] font-normal opacity-75">{new Date(item.updated_at).toLocaleDateString()}</span></button><button type="button" aria-label={`Delete ${shortTitle(item.title)}`} onClick={() => void deleteChat(item.id)} className="!border-0 !bg-transparent !p-1 text-xs text-rose-700">x</button></div>)}</div>}</div>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--shell-background)] p-4">{messages.length === 0 && !isBusy && <p className="rounded-xl border border-dashed border-[var(--shell-line)] bg-[var(--shell-surface)] p-4 text-sm leading-6 text-[var(--shell-muted)]">Start a fresh chat about grammar, vocabulary, mistakes, or your next IELTS practice.</p>}{messages.map((message) => <div key={message.id} className={`rounded-xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'ml-8 border border-[var(--shell-action)] bg-[var(--shell-control)] text-[var(--shell-ink)]' : 'mr-4 border border-[var(--shell-line)] bg-[var(--shell-surface)] text-[var(--shell-ink)]'}`}><p className="mb-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">{message.role === 'user' ? 'You' : message.provider === 'provider_unavailable' ? 'AI provider unavailable' : message.provider === 'rule_based_grammar' ? 'English teacher  -  supported correction' : 'AI tutor'}</p><p className="whitespace-pre-wrap">{message.content}</p>{message.role === 'assistant' && (message.corrections ?? []).map((correction) => <div key={correction.issue_id} className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950"><p className="font-bold">Incorrect: {correction.original}</p><p className="mt-1 font-bold">Correct: {correction.suggestion}</p>{correction.explanation && <p className="mt-1 leading-5">{correction.explanation}</p>}{romanUrduRequested && <p className="mt-1 leading-5">{correction.roman_urdu_explanation ?? 'Is jumlay mein yeh istemal zyada fitri aur durust hai.'}</p>}</div>)}</div>)}{isBusy && <p className="text-xs font-semibold text-[var(--shell-muted)]" role="status">Tutor is thinking...</p>}{error && <div className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800" role="alert"><p>{error}</p>{lastFailedContent && <button type="button" onClick={() => void send(lastFailedContent)} disabled={isBusy} className="mt-2 underline disabled:opacity-50">Retry request</button>}</div>}</div>
        <div className="border-t border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><textarea aria-label="Tutor message" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} rows={3} placeholder="Ask a focused question..." className="w-full resize-none rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-3 text-sm outline-none focus:border-[var(--shell-action)]" /><div className="mt-2 flex items-center justify-between gap-2"><button type="button" onClick={() => void toggleRecording()} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">{isRecording ? 'Stop mic' : 'Voice'}</button><div className="flex items-center gap-3"><Link to={conversationId ? `/tutor?conversation=${conversationId}` : '/tutor'} onClick={closeTutor} className="text-xs font-bold text-[var(--shell-action)]">Full Tutor{currentConversation ? `  -  ${shortTitle(currentConversation.title)}` : ''}</Link><button type="button" onClick={() => void send()} disabled={!input.trim() || isBusy} className="rounded-lg bg-[var(--shell-action)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Send</button></div></div></div>
      </aside>
    </div>}
  </>
}


