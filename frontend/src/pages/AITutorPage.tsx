import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { answerTutorQuiz, confirmTutorAction, createTutorConversation, createTutorQuiz, deleteTutorConversation, getTutorConversation, getTutorConversations, sendTutorMessage, transcribeAudio } from '../services/api'
import type { TutorConversation, TutorMessage, TutorQuizAnswerResult } from '../types/api'

export function AITutorPage() {
  const [conversations, setConversations] = useState<TutorConversation[]>([])
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [input, setInput] = useState('')
  const [personalization, setPersonalization] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [error, setError] = useState('')
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({})
  const [quizResult, setQuizResult] = useState<TutorQuizAnswerResult | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const sendInFlight = useRef(false)

  async function loadConversation(id: number) {
    const conversation = await getTutorConversation(id)
    setConversationId(id)
    setMessages(conversation.messages)
    setPersonalization(conversation.personalization_enabled)
    setError('')
  }

  async function newConversation() {
    setIsBusy(true)
    try {
      const conversation = await createTutorConversation({ personalization_enabled: personalization })
      setConversations((current) => [conversation, ...current])
      await loadConversation(conversation.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to start a tutor conversation')
    } finally { setIsBusy(false) }
  }

  useEffect(() => {
    void getTutorConversations().then(async (items) => {
      setConversations(items)
      if (items[0]) await loadConversation(items[0].id)
      else await newConversation()
    }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load tutor conversations'))
  }, [])

  async function send() {
    const content = input.trim()
    if (!content || !conversationId || isBusy || sendInFlight.current) return
    sendInFlight.current = true
    setIsBusy(true); setError(''); setInput(''); setQuizResult(null)
    const optimistic: TutorMessage = { id: Date.now(), role: 'user', content, tool_names: [], sources: [], actions: [], quiz: null, created_at: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    try {
      const response = await sendTutorMessage(conversationId, content, personalization)
      setMessages((current) => [...current, response])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tutor response failed')
    } finally { sendInFlight.current = false; setIsBusy(false) }
  }

  async function startRecording() {
    if (isRecording) { recorder.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const nextRecorder = new MediaRecorder(stream)
      chunks.current = []
      nextRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      nextRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        setIsRecording(false); setIsBusy(true)
        try {
          const file = new File(chunks.current, 'tutor-question.webm', { type: nextRecorder.mimeType || 'audio/webm' })
          const transcript = await transcribeAudio(file)
          setInput((current) => `${current}${current ? ' ' : ''}${transcript.text}`)
        } catch (cause) { setError(cause instanceof Error ? cause.message : 'Voice transcription failed') } finally { setIsBusy(false) }
      }
      recorder.current = nextRecorder; nextRecorder.start(); setIsRecording(true); setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Microphone permission was not granted') }
  }

  async function makeQuiz() {
    if (!conversationId || isBusy) return
    setIsBusy(true); setError(''); setQuizResult(null)
    try {
      const result = await createTutorQuiz(conversationId, 'grammar')
      setMessages((current) => [...current, { id: result.message_id, role: 'assistant', content: 'Interactive quiz ready.', tool_names: ['generate_grammar_quiz'], sources: [], actions: [], quiz: result.quiz, created_at: new Date().toISOString() }])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create a quiz') } finally { setIsBusy(false) }
  }

  async function submitQuiz(messageId: number) {
    try { setQuizResult(await answerTutorQuiz(messageId, quizAnswers)) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to grade the quiz') }
  }

  async function confirmAction(action: string, value?: number) {
    try { const result = await confirmTutorAction(action, true, value); setError(result.message) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to confirm the action') }
  }

  async function removeConversation() {
    if (!conversationId) return
    await deleteTutorConversation(conversationId)
    setConversations((current) => current.filter((item) => item.id !== conversationId))
    setConversationId(null); setMessages([]); await newConversation()
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><nav className="flex items-center gap-4 text-sm font-bold"><Link to="/dashboard" className="text-slate-500 hover:text-slate-950">Dashboard</Link><Link to="/practice" className="text-teal-700">Practice</Link></nav></div></header><main className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[260px_1fr]"><aside className="rounded-3xl border border-slate-200 bg-white p-4"><div className="flex items-center justify-between"><h1 className="text-lg font-extrabold">AI Tutor</h1><button onClick={() => void newConversation()} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">New</button></div><div className="mt-5 space-y-2">{conversations.map((item) => <button key={item.id} onClick={() => void loadConversation(item.id)} className={`w-full rounded-xl px-3 py-3 text-left text-sm font-semibold ${item.id === conversationId ? 'bg-teal-50 text-teal-800' : 'text-slate-500 hover:bg-slate-50'}`}>{item.title}</button>)}</div><button onClick={() => void removeConversation()} disabled={!conversationId} className="mt-6 text-xs font-bold text-rose-600 disabled:opacity-40">Delete conversation</button></aside><section className="flex min-h-[720px] flex-col rounded-3xl border border-slate-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-5"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Personal learning assistant</p><h2 className="mt-1 text-2xl font-extrabold">Ask, practise, improve.</h2></div><label className="flex items-center gap-2 text-xs font-semibold text-slate-500"><input type="checkbox" checked={personalization} onChange={(event) => setPersonalization(event.target.checked)} /> Use my learning history</label></div><div className="flex-1 space-y-4 overflow-y-auto p-6">{messages.length === 0 && <div className="rounded-2xl bg-slate-50 p-5 text-sm leading-6 text-slate-600">Ask about grammar, vocabulary, an IELTS skill, your stored mistakes, or your study plan. If data is missing, I will say so.</div>}{messages.map((message) => <article key={message.id} className={`max-w-3xl rounded-2xl p-4 ${message.role === 'user' ? 'ml-auto bg-slate-950 text-white' : 'bg-teal-50 text-slate-800'}`}><p className="whitespace-pre-wrap text-sm leading-7">{message.content}</p>{message.role === 'assistant' && <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void navigator.clipboard?.writeText(message.content)} className="text-xs font-bold text-teal-700">Copy</button><button onClick={() => { const utterance = new SpeechSynthesisUtterance(message.content); window.speechSynthesis.speak(utterance) }} className="text-xs font-bold text-teal-700">Read aloud</button></div>}{message.sources.length > 0 && <p className="mt-3 text-xs text-slate-500">Sources: {message.sources.map((source) => String(source.source ?? source.document_id ?? 'knowledge base')).join(', ')}</p>}{message.actions.map((action) => <button key={action.action} onClick={() => void confirmAction(action.action, action.value)} className="mt-3 rounded-lg bg-white px-3 py-2 text-xs font-bold text-teal-800 ring-1 ring-teal-200">Confirm: {action.label}</button>)}{message.quiz && <div className="mt-4 space-y-4 rounded-xl bg-white p-4 text-slate-700"><h3 className="font-bold">{message.quiz.title}</h3>{message.quiz.questions.map((question) => <fieldset key={question.id}><legend className="text-sm font-bold">{question.prompt}</legend><div className="mt-2 space-y-1">{question.options.map((option) => <label key={option} className="block text-sm"><input type="radio" name={`${message.id}-${question.id}`} checked={quizAnswers[question.id] === option} onChange={() => setQuizAnswers((current) => ({ ...current, [question.id]: option }))} className="mr-2" />{option}</label>)}</div></fieldset>)}<button onClick={() => void submitQuiz(message.id)} className="rounded-lg bg-slate-950 px-3 py-2 text-xs font-bold text-white">Check answers</button>{quizResult && <p className="text-sm font-bold text-teal-700">Score: {quizResult.score}/{quizResult.total}. Review each explanation above and try again.</p>}</div>}</article>)}</div><div className="border-t border-slate-100 p-5"><div className="flex flex-wrap gap-2"><button onClick={() => setInput('Explain my recurring grammar mistakes')} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Review my mistakes</button><button onClick={() => setInput('Quiz me on grammar')} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Quiz me</button><button onClick={() => setInput('Recommend my next study activity')} className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">Recommend an activity</button></div><div className="mt-3 flex gap-2"><textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} placeholder="Ask your AI tutor…" rows={3} className="min-h-20 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white" /><div className="flex flex-col gap-2"><button onClick={() => void startRecording()} disabled={isBusy} className={`rounded-xl px-3 py-2 text-xs font-bold ${isRecording ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'}`}>{isRecording ? 'Stop mic' : 'Mic'}</button><button onClick={() => void send()} disabled={isBusy || !input.trim()} className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">{isBusy ? 'Working…' : 'Send'}</button></div></div>{error && <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}</div></section></main></div>
}
