import { useState } from 'react'

import type { AlignedWord, ReadAloudFeedback } from '../types/api'

const classes: Record<string, string> = {
  matched: 'bg-emerald-200 text-emerald-950',
  mismatches: 'bg-rose-200 text-rose-950',
  omitted: 'bg-amber-200 text-amber-950',
  repeated: 'bg-sky-200 text-sky-950',
  uncertain: 'bg-yellow-200 text-yellow-950',
}

function label(word: AlignedWord) {
  if (word.classification === 'skipped' || word.classification === 'unattempted') return 'omitted'
  if (word.classification === 'substituted' || word.classification === 'out_of_order' || word.classification === 'unexpected') return 'mismatches'
  if (word.classification === 'repeated') return 'repeated'
  if (word.uncertainty || (word.timestamp_available === false && word.actual)) return 'uncertain'
  return 'matched'
}

function passageMarkup(passage: string, words: AlignedWord[], selected: number | null, onSelect: (index: number) => void) {
  const positioned = words.map((word, index) => ({ word, index })).filter(({ word }) => word.reference_start != null && word.reference_end != null)
  const output: JSX.Element[] = []
  let cursor = 0
  positioned.forEach(({ word, index }) => {
    const start = word.reference_start ?? cursor
    const end = word.reference_end ?? start
    if (start < cursor || end <= start) return
    if (start > cursor) output.push(<span key={`gap-${index}`}>{passage.slice(cursor, start)}</span>)
    const category = label(word)
    output.push(<button key={word.id ?? `word-${index}`} type="button" onClick={() => onSelect(index)} className={`rounded px-0.5 underline decoration-2 underline-offset-4 ${classes[category]} ${selected === index ? 'ring-2 ring-slate-900' : ''}`} title={`${word.reference ?? ''}: ${word.actual ?? 'not detected'}`}>{passage.slice(start, end)}</button>)
    cursor = end
  })
  if (cursor < passage.length) output.push(<span key="tail">{passage.slice(cursor)}</span>)
  return output.length ? output : [<span key="passage">{passage}</span>]
}

export function ReadAloudFeedbackPanel({ feedback }: { feedback: ReadAloudFeedback }) {
  const [selected, setSelected] = useState<number | null>(null)
  const word = selected == null ? null : feedback.words[selected] ?? null
  const matched = feedback.words.filter((item) => label(item) === 'matched').length
  const mismatches = feedback.words.filter((item) => label(item) === 'mismatches').length
  const omitted = feedback.words.filter((item) => label(item) === 'omitted').length
  const repeated = feedback.words.filter((item) => label(item) === 'repeated').length

  return <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-7 sm:p-9"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-600">Saved read-aloud evidence</p><h2 className="mt-2 text-xl font-bold text-slate-950">Original passage and word alignment</h2></div><span className="rounded-full bg-amber-100 px-3 py-2 text-xs font-bold text-amber-900">Pronunciation: NOT_ENOUGH_EVIDENCE</span></div><p className="mt-4 text-sm leading-6 text-slate-500">This saved view preserves transcript alignment and timing. It does not label an ASR mismatch as a pronunciation error.</p><div className="mt-5 rounded-2xl bg-slate-50 p-5 leading-8 text-slate-900">{passageMarkup(feedback.passage, feedback.words, selected, setSelected)}</div><div className="mt-4 grid gap-3 sm:grid-cols-4"><div className="rounded-xl bg-emerald-50 p-3 text-sm"><strong>{matched}</strong> matched</div><div className="rounded-xl bg-rose-50 p-3 text-sm"><strong>{mismatches}</strong> mismatches</div><div className="rounded-xl bg-amber-50 p-3 text-sm"><strong>{omitted}</strong> omitted</div><div className="rounded-xl bg-sky-50 p-3 text-sm"><strong>{repeated}</strong> repeated</div></div>{word && <div className="mt-5 rounded-2xl border border-slate-200 p-5"><p className="text-xs font-bold uppercase tracking-wide text-teal-600">Selected word</p><p className="mt-2 text-lg font-bold text-slate-950">Expected: {word.reference ?? 'not applicable'}</p><p className="mt-1 text-sm text-slate-600">Recognized: {word.actual ?? 'not detected'} · Category: {label(word)}</p><p className="mt-2 text-xs leading-5 text-slate-500">Pronunciation status: {word.pronunciation_status ?? 'NOT_ENOUGH_EVIDENCE'}. Confidence and phoneme feedback are unavailable.</p></div>}</section>
}
