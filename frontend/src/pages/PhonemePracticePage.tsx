import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getPronunciationPracticeCatalogue } from '../services/api'
import type { PronunciationEvidence, PronunciationPracticeEntry } from '../types/api'

export function PhonemePracticePage() {
  const [catalogue, setCatalogue] = useState<PronunciationEvidence | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getPronunciationPracticeCatalogue().then(setCatalogue).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load phoneme practice'))
  }, [])

  function play(entry: PronunciationPracticeEntry) {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(entry.practice_sentence)
    utterance.lang = 'en-GB'
    window.speechSynthesis.speak(utterance)
  }

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Phoneme practice · evidence-led learning" title="Weakest-phoneme practice" description="Personal rankings appear only when the existing evidence and calibration gates permit them. General practice cards remain available without turning practice prompts into scores." actions={<Link to="/pronunciation" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Open Pronunciation lab</Link>} />
    {error && <StatusMessage tone="error">{error}</StatusMessage>}
    {!catalogue && !error && <StatusMessage tone="info">Loading validated phoneme practice evidence…</StatusMessage>}
    {catalogue && <>
      <Panel className="phoneme-evidence-panel p-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Personal evidence</p><h2 className="mt-2 text-xl font-bold">Weakest sounds</h2></div><span className="rounded-full bg-[var(--shell-control)] px-3 py-1.5 text-xs font-bold text-[var(--shell-muted)]">{catalogue.assessment_status.replace(/_/g, ' ')}</span></div>
        <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--shell-line)]"><table className="w-full text-left text-sm"><thead className="bg-[var(--shell-control)] text-xs uppercase tracking-wide text-[var(--shell-muted)]"><tr><th className="px-3 py-2">Sound</th><th className="px-3 py-2">Attempts</th><th className="px-3 py-2">Score range (0–2)</th><th className="px-3 py-2">Practice words</th></tr></thead><tbody>{catalogue.weakest_phonemes.length ? catalogue.weakest_phonemes.map((sound) => <tr key={sound} className="border-t border-[var(--shell-line)]"><td className="px-3 py-3 font-bold">/{sound}/</td><td className="px-3 py-3 text-[var(--shell-muted)]">Not reported</td><td className="px-3 py-3 text-[var(--shell-muted)]">Not reported</td><td className="px-3 py-3 text-[var(--shell-muted)]">See validated practice entry</td></tr>) : <tr><td colSpan={4} className="px-3 py-5 text-center text-sm font-semibold text-[var(--shell-muted)]">Not enough evidence</td></tr>}</tbody></table></div>
        <p className="mt-3 text-xs leading-5 text-[var(--shell-muted)]">{catalogue.explanation}</p>
      </Panel>
      <section aria-labelledby="phoneme-cards-heading"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">General practice catalogue</p><h2 id="phoneme-cards-heading" className="mt-2 text-xl font-bold">Practise the sound, then record it in the lab.</h2></div><span className="text-xs text-[var(--shell-muted)]">No correctness score is assigned</span></div><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{catalogue.general_practice.map((entry) => <article key={entry.id} className="phoneme-practice-card rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><p className="text-3xl font-bold text-[var(--shell-action)]">/{entry.symbol}/</p><p className="mt-1 text-xs font-semibold text-[var(--shell-muted)]">{entry.ipa}</p><p className="mt-3 text-sm font-bold">{entry.practice_words.join(' · ')}</p><p className="mt-2 text-xs leading-5 text-[var(--shell-muted)]">{entry.instruction}</p><div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" onClick={() => play(entry)}>Play words</SecondaryButton><PrimaryButton type="button" onClick={() => window.location.assign('/pronunciation')}>Record in lab</PrimaryButton></div></article>)}</div></section>
      <Panel className="p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Speech analytics</p><h2 className="mt-2 text-xl font-bold">Review pace, pauses, and transcript timing</h2><p className="mt-2 text-sm text-[var(--shell-muted)]">Speech analytics remains feedback-only evidence. It does not convert timing or alignment into a phoneme correctness score.</p></div><Link to="/speech/analytics" className="inline-flex min-h-10 items-center rounded-lg border border-[var(--shell-line)] px-3 py-2 text-sm font-bold">Open Speech Analytics</Link></div></Panel>
    </>}
  </PageFrame>
}

export default PhonemePracticePage
