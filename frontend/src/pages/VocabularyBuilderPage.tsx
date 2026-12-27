import { useEffect, useMemo, useState } from 'react'

import { EmptyState, Field, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { answerVocabularyQuiz, createVocabularyQuiz, deleteVocabulary, getVocabularyCatalog, getVocabularyDue, getVocabularyNotebook, getVocabularySummary, reviewVocabulary, saveVocabulary } from '../services/api'
import type { VocabularyEntry, VocabularyNotebookEntry, VocabularyQuiz, VocabularyQuizResult, VocabularySummary } from '../types/api'

type View = 'notebook' | 'dictionary' | 'flashcards' | 'quiz'

function reviewId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `review-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function VocabularyBuilderPage() {
  const [view, setView] = useState<View>('notebook')
  const [query, setQuery] = useState('')
  const [notebook, setNotebook] = useState<VocabularyNotebookEntry[]>([])
  const [catalog, setCatalog] = useState<VocabularyEntry[]>([])
  const [summary, setSummary] = useState<VocabularySummary | null>(null)
  const [selected, setSelected] = useState<VocabularyNotebookEntry | null>(null)
  const [due, setDue] = useState<VocabularyNotebookEntry[]>([])
  const [quiz, setQuiz] = useState<VocabularyQuiz | null>(null)
  const [quizResult, setQuizResult] = useState<VocabularyQuizResult | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [cardBack, setCardBack] = useState(false)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function refresh() {
    setLoading(true); setError('')
    try {
      const [saved, stats, queue] = await Promise.all([getVocabularyNotebook(), getVocabularySummary(), getVocabularyDue()])
      setNotebook(saved); setSummary(stats); setDue(queue.entries); setSelected((current) => saved.find((item) => item.id === current?.id) ?? saved[0] ?? null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load vocabulary') } finally { setLoading(false) }
  }

  useEffect(() => { void refresh() }, [])
  useEffect(() => {
    if (view !== 'dictionary') return
    const timer = window.setTimeout(() => { void getVocabularyCatalog(query).then((result) => setCatalog(result.entries)).catch(() => setCatalog([])) }, 250)
    return () => window.clearTimeout(timer)
  }, [query, view])

  const dictionaryEntry = selected?.dictionary ?? catalog.find((item) => item.word === selected?.word) ?? null
  const flashcard = due[0] ?? notebook[0] ?? null
  const currentCatalog = useMemo(() => catalog.slice(0, 24), [catalog])

  async function save(entry: VocabularyEntry) {
    try { const saved = await saveVocabulary({ word: entry.word, source_module: 'vocabulary', source_context: entry.example }); setMessage(`${saved.word} added to your notebook.`); await refresh() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save word') }
  }

  async function remove() {
    if (!selected) return
    try { await deleteVocabulary(selected.id); setMessage(`${selected.word} removed.`); await refresh() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to remove word') }
  }

  async function grade(response: 'again' | 'hard' | 'good' | 'easy') {
    if (!flashcard) return
    try { await reviewVocabulary(flashcard.id, response, reviewId()); setCardBack(false); await refresh() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to record review') }
  }

  async function startQuiz() {
    try { setQuizResult(null); setAnswers({}); setQuiz(await createVocabularyQuiz({ length: 5 })) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Save three words to start a quiz') }
  }

  async function submitQuiz() {
    if (!quiz) return
    if (Object.keys(answers).length < quiz.questions.length) { setError('Select an answer for every word before submitting the quiz.'); return }
    try { setQuizResult(await answerVocabularyQuiz(quiz.id, answers)) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to grade quiz') }
  }

  function speak(word: string) {
    if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(word)) }
  }

  return <PageFrame maxWidth="max-w-[1500px]">
    <PageHeader eyebrow="Vocabulary · ledger room" title="Build a word bank you can actually review." description="One owned notebook for Writing, Speaking, Reading, Listening, and Tutor discoveries. Definitions are editorial coaching content; browser audio is synthetic reference speech, not pronunciation assessment." />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {message && <div className="mt-6"><StatusMessage tone="success">{message}</StatusMessage></div>}
    <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[["Saved", summary?.total_saved ?? 0], ["Due now", summary?.due_count ?? 0], ["Reviewed", summary?.reviewed_count ?? 0], ["Accuracy", summary?.accuracy == null ? '—' : `${summary.accuracy}%`]].map(([label, value]) => <Panel key={String(label)} className="p-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-muted)]">{label}</p><p className="mt-2 text-2xl font-extrabold text-[var(--shell-ink)]">{value}</p></Panel>)}
    </div>
    <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Vocabulary views">
      {(['notebook', 'dictionary', 'flashcards', 'quiz'] as View[]).map((item) => <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => setView(item)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold capitalize ${view === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{item}</button>)}
    </div>
    {loading ? <div className="mt-6"><LoadingState label="Loading your vocabulary room…" /></div> : <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)]">
      <Panel className="p-5 sm:p-6">
        <Field label={view === 'dictionary' ? 'Find in the reviewed catalogue' : 'Filter your notebook'} htmlFor="vocabulary-search" hint="Search is local and does not invoke an AI model."><input id="vocabulary-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a word or context" className="min-h-11 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm outline-none focus:border-[var(--shell-action)]" /></Field>
        {view === 'flashcards' ? <Flashcard card={flashcard} back={cardBack} onFlip={() => setCardBack((value) => !value)} onGrade={(value) => void grade(value)} onSpeak={speak} /> : view === 'quiz' ? <QuizArea quiz={quiz} result={quizResult} answers={answers} onAnswer={(id, value) => setAnswers((current) => ({ ...current, [id]: value }))} onStart={() => void startQuiz()} onSubmit={() => void submitQuiz()} /> : <div className="mt-5 space-y-2">{view === 'notebook' ? (notebook.filter((item) => item.word.toLowerCase().includes(query.toLowerCase()) || (item.source_context ?? '').toLowerCase().includes(query.toLowerCase())).map((item) => <button key={item.id} type="button" onClick={() => setSelected(item)} className={`w-full rounded-xl border p-4 text-left ${selected?.id === item.id ? 'border-[var(--shell-action)] bg-[var(--shell-control)]' : 'border-[var(--shell-line)] hover:bg-[var(--shell-hover)]'}`}><div className="flex justify-between gap-3"><span className="font-extrabold text-[var(--shell-ink)]">{item.word}</span><span className="text-xs font-bold uppercase text-[var(--shell-muted)]">{item.review_state}</span></div><p className="mt-1 text-xs text-[var(--shell-muted)]">{item.source_module} · {item.review_count} reviews</p></button>)) : currentCatalog.map((entry) => <button key={entry.word} type="button" onClick={() => { setSelected({ id: 0, word: entry.word, sense_key: 'primary', personal_meaning: null, personal_example: null, tags: null, source_module: 'catalog', source_reference: null, source_context: null, review_state: 'catalog', review_count: 0, success_count: 0, incorrect_count: 0, interval_days: 0, saved_at: '', last_reviewed_at: null, next_due_at: null, dictionary: entry }) }} className="w-full rounded-xl border border-[var(--shell-line)] p-4 text-left hover:bg-[var(--shell-hover)]"><span className="font-extrabold">{entry.word}</span><span className="ml-3 text-xs text-[var(--shell-muted)]">{entry.category}</span></button>)}{!notebook.length && view === 'notebook' && <EmptyState title="Your notebook is empty" description="Save a word from the dictionary, or use the Writing and Speaking save actions to collect evidence-linked words here." />}</div>}
      </Panel>
      <Panel className="p-6 sm:p-8">{dictionaryEntry ? <article><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">{dictionaryEntry.category} · {dictionaryEntry.part_of_speech}</p><h2 className="mt-2 text-4xl font-extrabold tracking-[-0.06em]">{dictionaryEntry.word}</h2></div><div className="flex gap-2"><SecondaryButton type="button" onClick={() => speak(dictionaryEntry.word)}>Play synthetic reference</SecondaryButton>{selected?.id ? <SecondaryButton type="button" onClick={() => void remove()}>Remove</SecondaryButton> : <PrimaryButton type="button" onClick={() => void save(dictionaryEntry)}>Save word</PrimaryButton>}</div></div><p className="mt-6 text-lg leading-8 text-[var(--shell-ink)]">{dictionaryEntry.definition}</p><p dir="rtl" lang="ur" className="mt-4 rounded-xl bg-[var(--shell-control)] p-4 text-right text-sm text-[var(--shell-muted)]">{dictionaryEntry.urdu_meaning || 'No reviewed Urdu translation is available for this entry; use the English definition above.'}</p><div className="mt-6 grid gap-4 sm:grid-cols-2"><Info label="Example" value={dictionaryEntry.example} /><Info label="Collocations" value={dictionaryEntry.collocations.join(' · ') || 'Not supplied'} /><Info label="Word family" value={dictionaryEntry.word_family.join(' · ') || 'Not supplied'} /><Info label="Pronunciation" value={dictionaryEntry.ipa ?? 'Unavailable from the reviewed local source'} /></div>{selected?.source_context && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-muted)]">Saved source context · {selected.source_module}</p><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">{selected.source_context}</p></div>}<p className="mt-6 text-xs leading-5 text-[var(--shell-muted)]">Source: {dictionaryEntry.source}. {dictionaryEntry.license}. This content is coaching material, not an official score or vocabulary guarantee.</p></article> : <EmptyState title="Choose a word" description="Select a notebook row or search the local catalogue to inspect meaning, context, and review actions." />}</Panel>
    </div>}
  </PageFrame>
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-[var(--shell-line)] p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">{label}</p><p className="mt-2 text-sm leading-6 text-[var(--shell-ink)]">{value}</p></div> }

function Flashcard({ card, back, onFlip, onGrade, onSpeak }: { card: VocabularyNotebookEntry | null; back: boolean; onFlip: () => void; onGrade: (value: 'again' | 'hard' | 'good' | 'easy') => void; onSpeak: (word: string) => void }) {
  if (!card) return <div className="mt-6"><EmptyState title="Nothing due" description="Save words and return here for deterministic daily review." /></div>
  const entry = card.dictionary
  return <div className="mt-6"><button type="button" onClick={onFlip} className="min-h-64 w-full rounded-2xl bg-[var(--shell-ink)] p-8 text-left text-white"><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-300">{back ? 'Meaning' : 'Recall the meaning'}</p><p className="mt-6 text-4xl font-extrabold">{back ? entry?.definition ?? card.personal_meaning ?? 'No meaning saved yet.' : card.word}</p>{back && <p dir="rtl" lang="ur" className="mt-4 text-right text-xl text-teal-200">{entry?.urdu_meaning}</p>}<p className="mt-8 text-sm text-slate-300">Tap to flip · {card.review_count} reviews · {card.review_state}</p></button><div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={() => onSpeak(card.word)}>Play word</SecondaryButton>{(['again', 'hard', 'good', 'easy'] as const).map((value) => <PrimaryButton key={value} type="button" onClick={() => onGrade(value)}>{value}</PrimaryButton>)}</div></div>
}

function QuizArea({ quiz, result, answers, onAnswer, onStart, onSubmit }: { quiz: VocabularyQuiz | null; result: VocabularyQuizResult | null; answers: Record<string, string>; onAnswer: (id: string, value: string) => void; onStart: () => void; onSubmit: () => void }) {
  if (!quiz) return <div className="mt-6"><EmptyState title="A short recall check" description="Start a five-word quiz from your reviewed catalogue. The answer key stays on the server until you submit." /><PrimaryButton type="button" className="mt-5 w-full" onClick={onStart}>Start quiz</PrimaryButton></div>
  const complete = Object.keys(answers).length === quiz.questions.length
  return <div className="mt-6 space-y-6">{quiz.questions.map((question) => <fieldset key={question.id}><legend className="text-sm font-bold">{question.prompt}</legend><div className="mt-3 grid gap-2">{question.options.map((option) => <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${answers[question.id] === option ? 'border-[var(--shell-action)] bg-[var(--shell-active)] font-bold' : 'border-[var(--shell-line)]'}`}><input type="radio" name={question.id} checked={answers[question.id] === option} onChange={() => onAnswer(question.id, option)} />{option}</label>)}</div></fieldset>)}<PrimaryButton type="button" disabled={!complete} onClick={onSubmit}>Submit quiz</PrimaryButton>{!complete && <p className="text-xs text-[var(--shell-muted)]" role="status">Answer all {quiz.questions.length} words before submitting.</p>}{result && <div className="space-y-2"><StatusMessage tone="success">{result.score}/{result.total} correct. Review the missed words in your flashcards.</StatusMessage>{result.results.map((item) => <p key={item.question_id} className={`rounded-lg px-3 py-2 text-sm ${item.correct ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>{item.correct ? 'Correct' : 'Incorrect'} · Your answer: {item.selected || 'No answer selected'}</p>)}</div>}</div>
}

export default VocabularyBuilderPage
