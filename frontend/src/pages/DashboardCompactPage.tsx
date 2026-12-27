import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Field, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, StatusMessage } from '../components/PagePrimitives'
import { getDashboardOverview, updateProfile } from '../services/api'
import type { DashboardOverview, DashboardSkillCard, SkillName } from '../types/api'

const skillOrder: SkillName[] = ['speaking', 'listening', 'reading', 'writing']
const skillRoutes: Record<SkillName, string> = { speaking: '/speaking', listening: '/listening', reading: '/reading', writing: '/writing' }

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function ActivityChart({ data }: { data: DashboardOverview['activity_series'] }) {
  const max = Math.max(...data.map((item) => item.event_count), 1)
  return <div className="flex h-32 items-end gap-1 overflow-x-auto border-b border-[var(--shell-line)] pb-1 sm:h-36">
    {data.map((item) => <div key={item.date} className="flex h-full min-w-8 flex-1 flex-col justify-end gap-1" title={`${item.date}: ${item.event_count} events, ${item.completed_assessments} assessments`}>
      <div className="rounded-t-md bg-[var(--shell-action)]" style={{ height: `${Math.max(item.event_count ? 8 : 0, item.event_count / max * 100)}%` }} />
      <span className="truncate text-center text-[10px] text-[var(--shell-muted)]">{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
    </div>)}
  </div>
}

function SkillCard({ card }: { card: DashboardSkillCard }) {
  const progress = card.latest_score === null ? 0 : Math.min(100, Math.round(card.latest_score / Math.max(card.target_band, 0.5) * 100))
  return <article className="approved-skill-card motion-lift min-w-0 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4 sm:p-5">
    <div className="flex items-start justify-between gap-2"><div><h3 className="text-lg font-bold capitalize">{card.skill}</h3><p className="mt-1 text-xs text-[var(--shell-muted)]">{card.assessment_count} assessment{card.assessment_count === 1 ? '' : 's'} · {card.activity_events} events</p></div><Link to={skillRoutes[card.skill]} className="rounded-full border border-[var(--shell-line)] px-3 py-1.5 text-[11px] font-bold text-[var(--shell-action)]">Open</Link></div>
    <p className="mt-4 text-3xl font-bold tracking-[-0.04em]">{card.latest_score === null ? '—' : card.latest_score.toFixed(1)}</p>
    <p className="mt-1 min-h-5 text-xs text-[var(--shell-muted)]">{card.latest_score_label ?? 'No scored evidence yet'}{card.latest_completed_at ? ` · ${dateLabel(card.latest_completed_at)}` : ''}</p>
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--shell-control)]"><div className="h-full rounded-full bg-[var(--shell-action)]" style={{ width: `${progress}%` }} /></div>
    <Link to={card.recommendation_route} className="mt-3 inline-flex text-xs font-bold text-[var(--shell-action)]">Start this exercise ›</Link>
  </article>
}

export function DashboardCompactPage() {
  const [overview, setOverview] = useState<DashboardOverview | null>(null)
  const [range, setRange] = useState<'today' | 'week' | '30d' | 'all'>('week')
  const [target, setTarget] = useState('6.5')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    try {
      const next = await getDashboardOverview(range)
      setOverview(next)
      setTarget(String(next.target_band))
      setError('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your dashboard')
    } finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [range])

  async function saveTarget(event: FormEvent) {
    event.preventDefault()
    const value = Number(target)
    if (!Number.isFinite(value) || value < 0 || value > 9) { setError('Target band must be between 0 and 9.'); return }
    setSaving(true)
    try { await updateProfile({ target_band: value }); await load() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save target band') } finally { setSaving(false) }
  }

  return <PageFrame maxWidth="max-w-[1680px]" className="approved-dashboard-page">
    {loading && <LoadingState label="Loading your persisted learning evidence..." />}
    {error && <div className="mt-4"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {!loading && overview && <>
      <PageHeader eyebrow="Evidence desk · Student dashboard" title={overview.greeting} description="Actual attempts, today’s work, and the next useful exercise. Estimates stay labelled; unavailable evidence stays empty." actions={<form onSubmit={saveTarget} className="flex items-end gap-2 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-2"><Field label="Target band" htmlFor="dashboard-target"><input id="dashboard-target" className="w-16 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-2 py-1.5 text-sm font-bold" type="number" min="0" max="9" step="0.5" value={target} onChange={(event) => setTarget(event.target.value)} /></Field><PrimaryButton type="submit" className="min-h-10 px-4 py-2 text-xs" disabled={saving}>{saving ? 'Saving...' : 'Save target'}</PrimaryButton></form>} />
      <section className="approved-summary-strip mt-5 grid gap-px overflow-hidden rounded-xl border border-[var(--shell-line)] bg-[var(--shell-line)] sm:grid-cols-2 xl:grid-cols-4" aria-label="Today’s learning summary">
        <Panel className="rounded-none border-0 p-4"><p className="text-[11px] font-bold text-[var(--shell-muted)]">Today</p><p className="mt-1 text-3xl font-bold">{overview.daily.activities_completed}</p><p className="text-xs text-[var(--shell-muted)]">completed activities</p><p className="mt-2 truncate text-[11px] text-[var(--shell-muted)]">{overview.daily.skills_practised.length ? overview.daily.skills_practised.join(' · ') : 'No skill activity recorded yet'}</p></Panel>
        <Panel className="rounded-none border-0 p-4"><p className="text-[11px] font-bold text-[var(--shell-muted)]">Mistakes</p><p className="mt-1 text-3xl font-bold">{overview.daily.mistakes_recorded}</p><p className="text-xs text-[var(--shell-muted)]">recorded today</p><Link to="/mistakes" className="mt-2 inline-flex text-[11px] font-bold text-[var(--shell-action)]">Review notebook →</Link></Panel>
        <Panel className="rounded-none border-0 p-4"><p className="text-[11px] font-bold text-[var(--shell-muted)]">Vocabulary</p><p className="mt-1 text-3xl font-bold">{overview.vocabulary.due_count}</p><p className="text-xs text-[var(--shell-muted)]">words due · {overview.vocabulary.total_saved} saved</p><Link to="/vocabulary" className="mt-2 inline-flex text-[11px] font-bold text-[var(--shell-action)]">Start review ›</Link></Panel>
        <Panel className="rounded-none border-0 p-4"><p className="text-[11px] font-bold text-[var(--shell-muted)]">Reading desk</p><p className="mt-1 text-3xl font-bold">{overview.library.last_page ?? '—'}</p><p className="text-xs text-[var(--shell-muted)]">last saved page</p><Link to={overview.library.reader_route ?? '/library'} className="mt-2 inline-flex text-[11px] font-bold text-[var(--shell-action)]">{overview.library.title ? 'Continue reading ›' : 'Browse library ›'}</Link></Panel>
      </section>
      <section className="mt-5 grid gap-3 lg:grid-cols-[1.35fr_.65fr]">
        <Panel className="approved-rhythm min-h-[210px] p-4 sm:p-5"><div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-[11px] font-bold text-[var(--shell-muted)]">Actual activity</p><h2 className="mt-1 text-2xl font-bold">Practice rhythm</h2></div><div className="flex rounded-full border border-[var(--shell-line)] p-0.5">{(['today', 'week', '30d', 'all'] as const).map((item) => <button key={item} type="button" onClick={() => setRange(item)} className={`rounded-full px-2.5 py-1.5 text-[10px] font-bold ${range === item ? 'bg-[var(--shell-ink)] text-white' : 'text-[var(--shell-muted)]'}`}>{item === '30d' ? '30 days' : item === 'all' ? 'All time' : item === 'week' ? 'This week' : 'Today'}</button>)}</div></div><div className="mt-3"><ActivityChart data={overview.activity_series} /></div><p className="mt-2 text-[10px] text-[var(--shell-muted)]">Events are recorded activity; they are not interchangeable with skill scores.</p></Panel>
        <Panel className="min-h-[210px] bg-[var(--shell-recommendation)] p-5 text-white"><p className="text-[11px] font-bold text-[var(--shell-recommendation-action)]">Next useful move</p><h2 className="mt-3 text-2xl font-bold leading-tight">{overview.recommendations[0]?.title ?? 'Keep building useful evidence.'}</h2><p className="mt-3 text-xs leading-5 text-white/75">{overview.recommendations[0]?.reason ?? 'Complete a skill session to receive a grounded recommendation.'}</p>{overview.recommendations[0] && <Link to={overview.recommendations[0].route} className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--shell-recommendation-action)] px-4 py-2 text-xs font-bold text-[var(--shell-ink)]">Start {overview.recommendations[0].duration_minutes}-minute practice</Link>}<div className="mt-4 flex justify-between gap-3 text-[11px] font-bold text-[var(--shell-recommendation-action)]"><Link to="/learning-plan">Open study plan ›</Link><Link to="/tutor?prompt=Review%20today%27s%20mistakes">Ask Tutor ›</Link></div></Panel>
      </section>
      <section className="approved-skills mt-4"><h2 className="text-2xl font-bold">Separate signals, clear next steps.</h2><div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{skillOrder.map((skill) => { const card = overview.skill_cards.find((item) => item.skill === skill); return card ? <SkillCard key={card.skill} card={card} /> : null })}</div></section>
    </>}
    {!loading && !overview && !error && <StatusMessage tone="error">No dashboard evidence was returned.</StatusMessage>}
  </PageFrame>
}
