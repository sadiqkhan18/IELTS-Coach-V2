import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { GrammarHistoryPanel } from '../components/GrammarHistoryPanel'
import { getMistakeNotebook, getPracticeSessions, markMistakeReviewed } from '../services/api'
import type { MistakeRecord, PracticeSession, SkillName } from '../types/api'

const skills: Array<SkillName | 'all'> = ['all', 'speaking', 'writing', 'reading', 'listening']

export function HistoryPage() {
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([])
  const [selectedSkill, setSelectedSkill] = useState<SkillName | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { Promise.all([getPracticeSessions(), getMistakeNotebook()]).then(([nextSessions, nextMistakes]) => { setSessions(nextSessions); setMistakes(nextMistakes.items) }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load history')).finally(() => setLoading(false)) }, [])
  const visibleSessions = useMemo(() => selectedSkill === 'all' ? sessions : sessions.filter((session) => session.skill === selectedSkill), [sessions, selectedSkill])
  const scored = visibleSessions.filter((session) => session.score !== null)
  const average = scored.length ? scored.reduce((sum, session) => sum + (session.score ?? 0), 0) / scored.length : null
  async function review(item: MistakeRecord) { try { const next = await markMistakeReviewed(item.id); setMistakes((current) => current.map((entry) => entry.id === next.id ? next : entry)) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update mistake') } }
  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="History · persisted records" title="History" description="Assessment History and Mistake Notebook in one evidence-led view. Empty records stay empty; no sample scores or mistakes are added." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/learning-plan')}>Open study plan</SecondaryButton>} />
    {error && <StatusMessage tone="error">{error}</StatusMessage>}{loading && <StatusMessage tone="info">Loading stored history…</StatusMessage>}
    {!loading && !error && <>
      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter assessment history by skill">{skills.map((skill) => <button key={skill} type="button" aria-pressed={selectedSkill === skill} onClick={() => setSelectedSkill(skill)} className={`min-h-10 rounded-lg px-3 py-2 text-sm font-bold capitalize ${selectedSkill === skill ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{skill}</button>)}</div>
      <Panel className="mt-6 overflow-hidden p-0"><div className="border-b border-[var(--shell-line)] px-5 py-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">First section</p><h2 className="mt-1 text-xl font-bold">Assessment History</h2></div>{visibleSessions.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[var(--shell-control)] text-xs uppercase tracking-wide text-[var(--shell-muted)]"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Skill</th><th className="px-5 py-3">Result</th></tr></thead><tbody>{visibleSessions.map((session) => <tr key={session.id} className="border-t border-[var(--shell-line)]"><td className="px-5 py-3 text-[var(--shell-muted)]">{new Date(session.completed_at).toLocaleString()}</td><td className="px-5 py-3 font-semibold capitalize">{session.skill}</td><td className="px-5 py-3 font-bold">{session.score === null ? 'Feedback only' : `Band ${session.score.toFixed(1)}`}</td></tr>)}</tbody></table></div> : <div className="p-5"><EmptyState title="No saved sessions in this view" description="Complete a skill workflow to create a real history record. Empty history is not replaced with sample data." /></div>}</Panel>
      <div className="mt-6 grid gap-3 sm:grid-cols-3"><Panel className="p-4"><p className="text-xs font-bold uppercase text-[var(--shell-muted)]">Records shown</p><p className="mt-2 text-2xl font-extrabold">{visibleSessions.length}</p></Panel><Panel className="p-4"><p className="text-xs font-bold uppercase text-[var(--shell-muted)]">Average saved score</p><p className="mt-2 text-2xl font-extrabold">{average === null ? '—' : average.toFixed(1)}</p></Panel><Panel className="p-4"><p className="text-xs font-bold uppercase text-[var(--shell-muted)]">Mistakes saved</p><p className="mt-2 text-2xl font-extrabold">{mistakes.length}</p></Panel></div>
      <section className="mt-8" aria-labelledby="mistake-notebook-heading"><div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Second section</p><h2 id="mistake-notebook-heading" className="mt-2 text-2xl font-bold">Mistake Notebook</h2></div><Link to="/tutor" className="text-sm font-bold text-[var(--shell-action)]">Ask Tutor about a mistake →</Link></div>{mistakes.length ? <div className="space-y-3">{mistakes.map((item) => <article key={item.id} className="rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-[var(--shell-control)] px-2.5 py-1 text-xs font-bold uppercase">{item.skill}</span><p className="mt-3 text-sm"><s className="text-rose-700">{item.evidence}</s></p><p className="mt-1 text-sm font-bold text-emerald-700">{item.correction}</p></div><time className="text-xs text-[var(--shell-muted)]" dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time></div><p className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">{item.explanation}</p><div className="mt-3 flex flex-wrap items-center gap-3"><Link to={item.source_route} className="text-xs font-bold text-[var(--shell-action)]">Open source assessment →</Link>{!item.reviewed ? <button type="button" onClick={() => void review(item)} className="ml-auto rounded-lg bg-[var(--shell-ink)] px-3 py-2 text-xs font-bold text-white">Mark reviewed</button> : <span className="ml-auto text-xs font-bold text-emerald-700">Reviewed · not a mastery claim</span>}</div></article>)}</div> : <EmptyState title="No saved mistake evidence" description="Complete a supported assessment to create a real mistake record. Empty history is not replaced with sample data." />}</section>
    </>}
    <GrammarHistoryPanel />
  </PageFrame>
}

export default HistoryPage
