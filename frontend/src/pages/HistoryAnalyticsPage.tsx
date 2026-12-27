import { useEffect, useMemo, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { GrammarHistoryPanel } from '../components/GrammarHistoryPanel'
import { getPracticeSessions } from '../services/api'
import type { PracticeSession, SkillName } from '../types/api'

const skills: Array<SkillName | 'all'> = ['all', 'speaking', 'writing', 'reading', 'listening']

export function HistoryAnalyticsPage() {
  const [sessions, setSessions] = useState<PracticeSession[]>([])
  const [selectedSkill, setSelectedSkill] = useState<SkillName | 'all'>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => { getPracticeSessions().then(setSessions).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load assessment history')).finally(() => setIsLoading(false)) }, [])

  const visibleSessions = useMemo(() => selectedSkill === 'all' ? sessions : sessions.filter((session) => session.skill === selectedSkill), [sessions, selectedSkill])
  const scoredSessions = visibleSessions.filter((session) => session.score !== null)
  const average = scoredSessions.length ? scoredSessions.reduce((sum, session) => sum + (session.score ?? 0), 0) / scoredSessions.length : null
  const minutes = Math.round(visibleSessions.reduce((sum, session) => sum + session.duration_seconds, 0) / 60)
  const skillCounts = skills.slice(1).map((skill) => ({ skill, count: sessions.filter((session) => session.skill === skill).length }))

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Assessment history · persisted records" title="See the work you have completed." description="This view reads saved practice sessions only. It does not create chart points, scores, or vocabulary counts when the backend has no record." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/learning-plan')}>Open study plan</SecondaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading saved assessment history…</StatusMessage></div>}
    {!isLoading && !error && <><div className="mt-8 grid gap-3 sm:grid-cols-3"><Panel className="p-5"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Records shown</p><p className="mt-2 text-3xl font-extrabold text-[var(--shell-ink)]">{visibleSessions.length}</p></Panel><Panel className="p-5"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Average saved score</p><p className="mt-2 text-3xl font-extrabold text-[var(--shell-ink)]">{average === null ? '—' : average.toFixed(1)}</p></Panel><Panel className="p-5"><p className="text-xs font-bold uppercase tracking-wide text-[var(--shell-muted)]">Time recorded</p><p className="mt-2 text-3xl font-extrabold text-[var(--shell-ink)]">{minutes} min</p></Panel></div><div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter assessment history by skill">{skills.map((skill) => <button key={skill} type="button" aria-pressed={selectedSkill === skill} onClick={() => setSelectedSkill(skill)} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold capitalize ${selectedSkill === skill ? 'bg-[var(--shell-ink)] text-[var(--shell-surface)]' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{skill}</button>)}</div><div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)]"><Panel className="p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Saved timeline</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Recent sessions</h2></div><span className="text-xs text-[var(--shell-muted)]">Backend limit: latest 5</span></div>{visibleSessions.length ? <div className="mt-4 divide-y divide-[var(--shell-line)]">{visibleSessions.map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="font-bold capitalize text-[var(--shell-ink)]">{session.skill} practice</p><p className="mt-1 text-sm text-[var(--shell-muted)]">{new Date(session.completed_at).toLocaleString()} · {Math.round(session.duration_seconds / 60)} min</p></div><div className="text-right"><p className="font-bold text-[var(--shell-ink)]">{session.score === null ? 'Unscored' : `Band ${session.score.toFixed(1)}`}</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{session.feedback ? 'Feedback saved' : 'No feedback attached'}</p></div></div>)}</div> : <div className="mt-5"><EmptyState title="No saved sessions in this view" description="Complete a skill workflow to create a real history record. Empty history is not replaced with sample data." /></div>}</Panel><Panel className="p-6"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Coverage</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Sessions by skill</h2><div className="mt-5 space-y-3">{skillCounts.map((item) => <div key={item.skill} className="flex items-center justify-between rounded-lg bg-[var(--shell-control)] px-4 py-3 text-sm"><span className="font-semibold capitalize text-[var(--shell-ink)]">{item.skill}</span><span className="font-bold text-[var(--shell-muted)]">{item.count}</span></div>)}</div><p className="mt-5 text-xs leading-5 text-[var(--shell-muted)]">Vocabulary and grammar notebook totals are not shown because no persistent notebook endpoint is active in this project.</p></Panel></div></>}
    <GrammarHistoryPanel />
  </PageFrame>
}
