import { useEffect, useRef, useState } from 'react'

import { useSearchParams } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { answerTutorQuiz, confirmTutorAction, createTutorConversation, createTutorQuiz, deleteTutorConversation, getSpeechStatus, getTutorConversation, getTutorConversations, getTutorDailySummary, getTutorWeeklySummary, sendTutorMessage, synthesizeTutorSpeech, transcribeAudio } from '../services/api'
import { fileFromRecording } from '../services/audio'
import { cancelSyntheticSpeech, speakSyntheticText } from '../services/speechPlayback'
import type { TutorConversation, TutorLearningSummary, TutorMessage, TutorQuizAnswerResult } from '../types/api'

function CorrectionCard({ correction }: { correction: NonNullable<TutorMessage['corrections']>[number] }) {
  return <article className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-800">{correction.category.replace('_', ' ')}</p><span className="text-xs text-amber-800">{correction.confidence} confidence</span></div><p className="mt-3 text-sm font-semibold">{correction.original} → {correction.suggestion}</p><p className="mt-2 text-sm leading-6">{correction.explanation}</p>{correction.natural_alternative && correction.natural_alternative !== correction.suggestion && <p className="mt-2 text-sm"><span className="font-semibold">Natural alternative:</span> {correction.natural_alternative}</p>}<details className="mt-2 text-xs"><summary className="cursor-pointer font-bold">Explain in Urdu / Roman Urdu</summary><p className="mt-2 leading-5">{correction.explanation_urdu}</p><p className="mt-2 leading-5">{correction.roman_urdu_explanation ?? 'Is jumlay mein yeh istemal zyada fitri aur durust hai.'}</p></details><p className="mt-3 text-xs text-amber-800">Text evidence: characters {correction.start}–{correction.end}. Review before accepting.</p></article>
}

function MessageCard({ message, quizAnswers, quizResult, onQuizAnswer, onSubmitQuiz, onConfirmAction, onSpeak }: { message: TutorMessage; quizAnswers: Record<string, string>; quizResult: TutorQuizAnswerResult | null; onQuizAnswer: (questionId: string, answer: string) => void; onSubmitQuiz: (messageId: number) => void; onConfirmAction: (action: string, value?: number) => void; onSpeak?: (content: string) => void }) {
  const speak = (content: string) => onSpeak ? onSpeak(content) : ('speechSynthesis' in window ? window.speechSynthesis.speak(new SpeechSynthesisUtterance(content)) : undefined)
  return <article className={`rounded-2xl border p-4 sm:p-5 ${message.role === 'user' ? 'ml-auto max-w-2xl border-[var(--shell-action)] bg-[var(--shell-control)] text-[var(--shell-ink)]' : 'max-w-3xl border-[var(--shell-line)] bg-[var(--shell-surface)] text-[var(--shell-ink)]'}`}>
    <div className="flex items-center justify-between gap-3"><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">{message.role === 'user' ? 'You' : message.provider === 'rule_based_grammar' ? 'English teacher · supported correction' : 'AI tutor'}</p><time className="text-[11px] text-[var(--shell-muted)]" dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div>
    <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{message.content}</p>
    {message.role === 'assistant' && <div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={() => void navigator.clipboard?.writeText(message.content)} className="text-xs font-bold text-[var(--shell-action)] underline">Copy</button><button type="button" onClick={() => speak(message.content)} className="text-xs font-bold text-[var(--shell-action)] underline">Speak reply</button></div>}
    {message.role === 'assistant' && (message.corrections ?? []).map((correction) => <CorrectionCard key={correction.issue_id} correction={correction} />)}
    {message.actions.length > 0 && <div className="mt-4 space-y-2"><p className="text-xs font-bold uppercase tracking-[0.1em] text-[var(--shell-action)]">Confirmation required</p>{message.actions.map((action) => <PrimaryButton key={action.action} type="button" className="mr-2 min-h-10 bg-teal-600 text-white" onClick={() => onConfirmAction(action.action, action.value)}>Confirm: {action.label}</PrimaryButton>)}</div>}
    {message.quiz && <div className="mt-5 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-control)] p-4"><h3 className="font-bold text-[var(--shell-ink)]">{message.quiz.title}</h3><p className="mt-1 text-xs text-[var(--shell-muted)]">{message.quiz.topic} · choose one answer per question</p><div className="mt-4 space-y-4">{message.quiz.questions.map((question) => <fieldset key={question.id}><legend className="text-sm font-bold text-[var(--shell-ink)]">{question.prompt}</legend><div className="mt-2 space-y-2">{question.options.map((option) => <label key={option} className="flex cursor-pointer items-center gap-2 text-sm text-[var(--shell-muted)]"><input type="radio" name={`${message.id}-${question.id}`} checked={quizAnswers[question.id] === option} onChange={() => onQuizAnswer(question.id, option)} />{option}</label>)}</div></fieldset>)}</div><PrimaryButton type="button" className="mt-5" onClick={() => onSubmitQuiz(message.id)}>Check answers</PrimaryButton>{quizResult && <p className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-sm font-bold text-teal-800">Score: {quizResult.score}/{quizResult.total}. Review the explanations returned by the tutor.</p>}</div>}
  </article>
}

export function AITutorRedesignPage() {
  const [searchParams] = useSearchParams()
  const [conversations, setConversations] = useState<TutorConversation[]>([])
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [messages, setMessages] = useState<TutorMessage[]>([])
  const [input, setInput] = useState('')
  const [personalization, setPersonalization] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastFailedContent, setLastFailedContent] = useState('')
  const [notice, setNotice] = useState('')
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({})
  const [quizResult, setQuizResult] = useState<TutorQuizAnswerResult | null>(null)
  const [correctionPreference, setCorrectionPreference] = useState<'immediate' | 'gentle' | 'end_of_session' | 'conversation_only'>(() => (localStorage.getItem('ielts_coach_tutor_correction_preference') as 'immediate' | 'gentle' | 'end_of_session' | 'conversation_only') || 'gentle')
  const [voiceEnabled, setVoiceEnabled] = useState(() => localStorage.getItem('ielts_coach_tutor_voice') !== 'off')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [dailySummary, setDailySummary] = useState<TutorLearningSummary | null>(null)
  const [weeklySummary, setWeeklySummary] = useState<TutorLearningSummary | null>(null)
  const [piperAvailable, setPiperAvailable] = useState(false)
  const [activeMode, setActiveMode] = useState('Free English Conversation')
  const [historyOpen, setHistoryOpen] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  const audio = useRef<HTMLAudioElement | null>(null)
  const audioUrl = useRef<string | null>(null)
  const sendInFlight = useRef(false)
  const requestController = useRef<AbortController | null>(null)
  const turn = useRef(0)

  useEffect(() => {
    const prompt = searchParams.get('prompt')
    if (prompt) setInput(prompt)
  }, [searchParams])

  async function loadConversation(id: number) {
    requestController.current?.abort()
    try {
      const conversation = await getTutorConversation(id)
      setConversationId(id); setMessages(conversation.messages); setPersonalization(conversation.personalization_enabled); setError(''); setNotice('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load this tutor conversation')
    }
  }

  async function newConversation() {
    turn.current += 1
    requestController.current?.abort()
    sendInFlight.current = false
    setIsBusy(false); setError(''); setNotice(''); setLastFailedContent(''); setConversationId(null); setMessages([]); setInput(''); setQuizResult(null)
  }

  useEffect(() => {
    getTutorConversations().then(async (items) => { setConversations(items); const requested = Number(searchParams.get('conversation')); const selected = requested && items.some((item) => item.id === requested) ? requested : items[0]?.id; if (selected) await loadConversation(selected) }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load tutor conversations')).finally(() => setIsLoading(false))
    void getTutorDailySummary().then(setDailySummary).catch(() => setDailySummary(null))
    void getTutorWeeklySummary().then(setWeeklySummary).catch(() => setWeeklySummary(null))
    void getSpeechStatus().then((status) => setPiperAvailable(Boolean(status.piper.configured && status.piper.executable_available))).catch(() => setPiperAvailable(false))
    return () => { turn.current += 1; requestController.current?.abort(); if (recorder.current?.state !== 'inactive') recorder.current?.stop(); recorder.current = null; audio.current?.pause(); if (audioUrl.current) URL.revokeObjectURL(audioUrl.current); audioUrl.current = null }
  }, [])

  async function speakReply(content: string) {
    if (!voiceEnabled) return
    audio.current?.pause()
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current)
    if (!piperAvailable) {
      try {
        setIsSpeaking(true)
        const playback = speakSyntheticText(content, { rate: 0.95 })
        await playback.promise
      } catch {
        // Voice is optional; keep the text response available when a browser
        // has no speech voice or a local Piper service is unavailable.
      } finally { setIsSpeaking(false) }
      return
    }
    try {
      setIsSpeaking(true)
      const blob = await synthesizeTutorSpeech(content)
      audioUrl.current = URL.createObjectURL(blob)
      const nextAudio = new Audio(audioUrl.current)
      audio.current = nextAudio
      nextAudio.onended = () => setIsSpeaking(false)
      nextAudio.onerror = () => { setIsSpeaking(false); if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(content)) }
      await nextAudio.play()
    } catch {
      setIsSpeaking(false)
      try {
        setIsSpeaking(true)
        await speakSyntheticText(content, { rate: 0.95 }).promise
      } catch { /* Optional voice failure does not invalidate the tutor text. */ }
      setIsSpeaking(false)
    }
  }

  function stopSpeaking() { audio.current?.pause(); audio.current = null; cancelSyntheticSpeech(); setIsSpeaking(false) }

  async function sendContent(content: string) {
    if (!content || isBusy || sendInFlight.current) return
    const requestTurn = turn.current
    sendInFlight.current = true
    setIsBusy(true); setError(''); setNotice(''); setInput(''); setQuizResult(null)
    const optimistic: TutorMessage = { id: Date.now(), role: 'user', content, tool_names: [], sources: [], actions: [], quiz: null, corrections: [], mode: activeMode, provider: 'browser', uncertainty: null, created_at: new Date().toISOString() }
    setMessages((current) => [...current, optimistic])
    let targetId = conversationId
    try {
      if (!targetId) {
        const conversation = await createTutorConversation({ personalization_enabled: personalization })
        if (requestTurn !== turn.current) { void deleteTutorConversation(conversation.id).catch(() => undefined); return }
        targetId = conversation.id
        setConversationId(targetId)
        setConversations((current) => [conversation, ...current])
      }
      const controller = new AbortController()
      requestController.current = controller
      const response = await sendTutorMessage(targetId, content, personalization, correctionPreference, controller.signal)
      if (requestTurn !== turn.current) return
      setLastFailedContent(''); setMessages((current) => [...current, response]); setConversations((current) => current.map((item) => item.id === targetId ? { ...item, title: item.title === 'New tutor conversation' ? content.slice(0, 72).trim() : item.title, updated_at: new Date().toISOString() } : item)); void speakReply(response.content)
    } catch (cause) {
      if (requestTurn !== turn.current || (cause instanceof DOMException && cause.name === 'AbortError')) return
      setMessages((current) => current.filter((message) => message.id !== optimistic.id)); setLastFailedContent(content); setError(cause instanceof Error ? cause.message : 'Tutor response failed')
    } finally { if (requestTurn === turn.current) { requestController.current = null; sendInFlight.current = false; setIsBusy(false) } }
  }

  async function send() { await sendContent(input.trim()) }

  async function startRecording() {
    if (isRecording) { if (recorder.current?.state === 'recording') recorder.current.requestData(); recorder.current?.stop(); return }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setError('This browser does not support microphone input. Type your question instead.'); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const nextRecorder = new MediaRecorder(stream)
      chunks.current = []
      nextRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      nextRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop()); recorder.current = null; setIsRecording(false)
        try { const file = fileFromRecording(new Blob(chunks.current, { type: nextRecorder.mimeType || 'audio/webm' }), 'tutor-question.webm'); if (!file) { setError('No audio was captured. Please record again.'); return } const transcript = await transcribeAudio(file); if (!transcript.text.trim()) { setError('No speech was detected. Please try again.'); return } await sendContent(transcript.text.trim()) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Voice transcription failed') }
      }
      nextRecorder.onerror = () => { setError('The browser stopped recording unexpectedly. Please try again.'); recorder.current = null; setIsRecording(false); stream.getTracks().forEach((track) => track.stop()) }
      recorder.current = nextRecorder; nextRecorder.start(); setIsRecording(true); setError('')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Microphone permission was not granted') }
  }

  async function makeQuiz() {
    if (!conversationId || isBusy) return
    setIsBusy(true); setError(''); setNotice(''); setQuizResult(null)
    try { const result = await createTutorQuiz(conversationId, 'grammar'); setMessages((current) => [...current, { id: result.message_id, role: 'assistant', content: 'Interactive quiz ready.', tool_names: ['generate_grammar_quiz'], sources: [], actions: [], quiz: result.quiz, corrections: [], mode: 'personalized_quiz', provider: 'server', uncertainty: null, created_at: new Date().toISOString() }]) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to create a quiz') } finally { setIsBusy(false) }
  }

  async function submitQuiz(messageId: number) {
    try { setQuizResult(await answerTutorQuiz(messageId, quizAnswers)); setNotice('Quiz graded by the backend.'); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to grade the quiz') }
  }

  async function confirmAction(action: string, value?: number) {
    try { const result = await confirmTutorAction(action, true, value); setNotice(result.message); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to confirm the action') }
  }

  async function removeConversation(requestedId?: number) {
    const activeLabel = document.activeElement?.getAttribute('aria-label')
    const historyId = activeLabel?.startsWith('Delete ') ? conversations.find((item) => `Delete ${item.title}` === activeLabel)?.id : null
    const idToDelete = requestedId ?? historyId ?? conversationId
    if (!idToDelete) return
    if (!window.confirm('Delete this conversation?')) return
    const id = idToDelete
    if (id === conversationId) await newConversation()
    try { await deleteTutorConversation(id); setConversations((current) => current.filter((item) => item.id !== id)); setNotice('Conversation deleted.') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete conversation') }
  }

  const currentConversation = conversations.find((item) => item.id === conversationId)
  const latestAssistant = [...messages].reverse().find((message) => message.role === 'assistant')
  const toolNames = [...new Set(messages.flatMap((message) => message.tool_names))]
  const sourceNames = [...new Set(messages.flatMap((message) => message.sources.map((source) => String(source.source ?? source.document_id ?? 'Knowledge base'))))]

  return <PageFrame maxWidth="max-w-[90rem]">
    <PageHeader eyebrow="AI tutor · guided practice" title="Ask, practise, improve." description="Use your tutor for grammar, vocabulary, IELTS skills, mistakes, and study planning. The interface keeps personalization, sources, and confirmation-gated actions visible." actions={<SecondaryButton type="button" onClick={() => void makeQuiz()} disabled={isBusy || !conversationId}>Generate grammar quiz</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error"><span>{error}</span>{lastFailedContent && <button type="button" onClick={() => void sendContent(lastFailedContent)} disabled={isBusy} className="ml-3 underline disabled:opacity-50">Retry request</button>}</StatusMessage></div>}
    <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_auto]"><Panel className="p-4"><div className="flex flex-wrap items-center gap-2"><span className="mr-1 text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Learning mode</span>{['Free English Conversation', 'IELTS Speaking Practice', 'Grammar Coach', 'Vocabulary Coach', 'Writing Coach', 'Reading Coach', 'Listening Coach', 'Daily Mistake Review', 'Weekly Progress Review', 'Personalized Quiz'].map((mode) => <button key={mode} type="button" aria-pressed={activeMode === mode} onClick={() => { setActiveMode(mode); setInput(mode === 'Daily Mistake Review' ? 'Show me the mistakes I made today.' : mode === 'Weekly Progress Review' ? 'Show me my mistakes this week.' : mode === 'Personalized Quiz' ? 'Quiz me on my mistakes.' : `Help me with ${mode.toLowerCase()}.`) }} className={`rounded-full px-3 py-2 text-xs font-bold ${activeMode === mode ? 'bg-[var(--shell-ink)] text-white' : 'bg-[var(--shell-control)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{mode}</button>)}</div><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => setInput('Show me the mistakes I made today.')} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">Review today</button><button type="button" onClick={() => setInput('Explain my latest mistake in Urdu.')} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">Explain in Urdu</button><button type="button" onClick={() => void startRecording()} disabled={isBusy} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">Start voice turn</button><button type="button" onClick={() => setInput('Quiz me on my saved vocabulary.')} className="rounded-lg border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)]">Quiz my words</button></div></Panel><Panel className="p-4"><label className="block text-xs font-bold text-[var(--shell-muted)]">Correction preference<select value={correctionPreference} onChange={(event) => { const value = event.target.value as typeof correctionPreference; setCorrectionPreference(value); localStorage.setItem('ielts_coach_tutor_correction_preference', value) }} className="mt-2 min-h-10 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-2 text-xs font-semibold text-[var(--shell-ink)]"><option value="immediate">Immediate</option><option value="gentle">Gentle</option><option value="end_of_session">End of session</option><option value="conversation_only">Conversation only</option></select></label><label className="mt-3 flex items-center gap-2 text-xs font-bold text-[var(--shell-muted)]"><input type="checkbox" checked={voiceEnabled} onChange={(event) => { setVoiceEnabled(event.target.checked); localStorage.setItem('ielts_coach_tutor_voice', event.target.checked ? 'on' : 'off'); if (!event.target.checked) stopSpeaking() }} /> AI voice enabled</label>{isSpeaking && <button type="button" onClick={stopSpeaking} className="mt-3 text-xs font-bold text-rose-700 underline">Interrupt reply</button>}</Panel></div>
    {dailySummary && <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950"><span className="font-bold">Today:</span> {dailySummary.total_activities} activities · {dailySummary.total_mistakes} recorded mistakes · timezone {dailySummary.timezone}. {weeklySummary ? `This week: ${weeklySummary.total_activities} activities.` : ''}</div>}
    {notice && <div className="mt-6"><StatusMessage tone="success">{notice}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading your tutor conversations…</StatusMessage></div>}
    {!isLoading && conversations.length === 0 && <div className="mt-8"><EmptyState title="Start a tutor conversation" description="The tutor has no conversation yet. Start one to keep your learning context and messages together." /></div>}
    {!isLoading && <div className="mt-8 grid gap-6 xl:grid-cols-[15rem_minmax(0,1fr)_17rem]">
      <Panel className="p-4"><div className="flex items-center justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">History</p><h2 className="mt-1 text-lg font-bold text-[var(--shell-ink)]">Conversations</h2></div><PrimaryButton type="button" className="min-h-9 px-3 py-2 text-xs" onClick={() => void newConversation()} disabled={isBusy}>New Chat</PrimaryButton></div><button type="button" onClick={() => setHistoryOpen((current) => !current)} aria-expanded={historyOpen} className="mt-4 text-xs font-bold text-[var(--shell-action)]">{historyOpen ? 'Hide chats' : 'Show chats'}</button>{historyOpen && <div className="mt-3 space-y-2">{conversations.map((item) => <div key={item.id} className={`flex items-center gap-1 rounded-lg px-2 ${item.id === conversationId ? 'bg-teal-50 text-teal-900' : ''}`}><button type="button" aria-current={item.id === conversationId ? 'true' : undefined} onClick={() => void loadConversation(item.id)} className="min-w-0 flex-1 !border-0 !bg-transparent !p-2 text-left text-sm font-semibold"><span className="block truncate">{item.title}</span><span className="text-[10px] font-normal opacity-75">{new Date(item.updated_at).toLocaleDateString()}</span></button><button type="button" aria-label={`Delete ${item.title}`} onClick={() => { setConversationId(item.id); void removeConversation() }} className="!border-0 !bg-transparent !p-2 text-xs text-rose-700">×</button></div>)}</div>}{!historyOpen && conversations.length === 0 && <p className="mt-3 text-xs text-[var(--shell-muted)]">Your first message will create a saved chat.</p>}<button type="button" onClick={() => void removeConversation()} disabled={!conversationId || isBusy} className="mt-6 text-xs font-bold text-rose-700 underline disabled:opacity-40">Delete conversation</button></Panel>

      <Panel className="flex min-h-[44rem] min-w-0 flex-col overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--shell-line)] px-5 py-5 sm:px-6"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Personal learning assistant</p><h2 className="mt-1 text-xl font-extrabold text-[var(--shell-ink)]">{currentConversation?.title ?? 'Tutor conversation'}</h2></div><label className="flex items-center gap-2 text-xs font-semibold text-[var(--shell-muted)]"><input type="checkbox" checked={personalization} onChange={(event) => setPersonalization(event.target.checked)} /> Use my learning history</label></div><div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[var(--shell-background)] p-5 sm:p-6">{messages.length === 0 && <div className="rounded-xl border border-dashed border-[var(--shell-line)] bg-[var(--shell-surface)] p-5 text-sm leading-6 text-[var(--shell-muted)]">Ask about grammar, vocabulary, an IELTS skill, your stored mistakes, or your study plan. If data is missing, the tutor should say so.</div>}{messages.map((message) => <MessageCard key={message.id} message={message} quizAnswers={quizAnswers} quizResult={quizResult} onQuizAnswer={(questionId, answer) => setQuizAnswers((current) => ({ ...current, [questionId]: answer }))} onSubmitQuiz={(messageId) => void submitQuiz(messageId)} onConfirmAction={(action, value) => void confirmAction(action, value)} />)}</div><div className="border-t border-[var(--shell-line)] bg-[var(--shell-surface)] p-4 sm:p-5"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setInput('Explain my recurring grammar mistakes')} className="rounded-full border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">Review my mistakes</button><button type="button" onClick={() => setInput('Quiz me on grammar')} className="rounded-full border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">Quiz me</button><button type="button" onClick={() => setInput('Recommend my next study activity')} className="rounded-full border border-[var(--shell-line)] px-3 py-2 text-xs font-bold text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]">Recommend an activity</button></div><div className="mt-3 flex gap-2"><textarea aria-label="Tutor message" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() } }} placeholder="Ask your AI tutor…" rows={3} className="min-h-20 flex-1 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-4 py-3 text-sm text-[var(--shell-ink)] outline-none placeholder:text-[var(--shell-muted)] focus:border-[var(--shell-action)]" /><div className="flex flex-col gap-2"><SecondaryButton type="button" onClick={() => void startRecording()} disabled={isBusy}>{isRecording ? 'Stop mic' : 'Mic'}</SecondaryButton><PrimaryButton type="button" onClick={() => void send()} disabled={isBusy || !input.trim()}>{isBusy ? 'Working…' : 'Send'}</PrimaryButton></div></div></div></Panel>

      <Panel className="p-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Evidence rail</p><h2 className="mt-1 text-lg font-bold text-[var(--shell-ink)]">How this session is grounded</h2><div className="mt-5 space-y-4"><div className="rounded-lg bg-[var(--shell-control)] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Personalization</p><p className="mt-1 text-sm text-[var(--shell-ink)]">{personalization ? 'Learning history enabled' : 'General guidance only'}</p></div><div className="rounded-lg bg-[var(--shell-control)] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Tools used</p><p className="mt-1 text-sm text-[var(--shell-ink)]">{toolNames.length ? toolNames.join(', ') : 'No tool metadata returned yet.'}</p></div><div className="rounded-lg bg-[var(--shell-control)] p-3"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Sources</p><p className="mt-1 text-sm text-[var(--shell-ink)]">{sourceNames.length ? sourceNames.join(', ') : 'No source metadata returned yet.'}</p></div>{latestAssistant && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-amber-800">Feedback status</p><p className="mt-1 text-xs leading-5 text-amber-900">Review the tutor response as coaching guidance. Missing evidence should remain explicitly unavailable.</p></div>}</div></Panel>
    </div>}
  </PageFrame>
}
