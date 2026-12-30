import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { getMistakeNotebook, markMistakeReviewed } from '../services/api'
import type { MistakeRecord } from '../types/api'

const filters = ['all', 'speaking', 'listening', 'reading', 'writing', 'grammar', 'tutor']

export function MistakeNotebookPage() {
  const [items, setItems] = useState<MistakeRecord[]>([])
  const [filter, setFilter] = useState('all')
  const [showUnresolved, setShowUnresolved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    try { const result = await getMistakeNotebook({ skill: filter === 'all' ? undefined : filter, reviewed: showUnresolved ? false : undefined }); setItems(result.items); setError('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load the mistake notebook') } finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [filter, showUnresolved])
  async function review(item: MistakeRecord) { try { const next = await markMistakeReviewed(item.id); setItems((current) => current.map((entry) => entry.id === next.id ? next : entry)); setNotice('Marked reviewed. This is a review action, not a mastery claim.') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to update this record') } }

  return <PageFrame maxWidth="max-w-6xl"><PageHeader eyebrow="Mistake notebook · evidence ledger" title="Review the things worth revisiting." description="Each card is linked to stored assessment evidence. Repeated records remain visible; reviewed does not mean mastered." actions={<Link to="/dashboard" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Back to dashboard</Link>} />
    <CollapsibleOptionPanel title="Notebook filters" summary={`${filter === 'all' ? 'All skills' : filter}${showUnresolved ? ' · unresolved only' : ''}`} className="mt-8"><div className="flex flex-wrap items-center gap-2" aria-label="Mistake filters">{filters.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} className={`rounded-lg px-3 py-2 text-sm font-bold ${filter === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{item === 'all' ? 'All skills' : item}</button>)}<label className="ml-auto flex items-center gap-2 text-sm font-semibold text-[var(--shell-muted)]"><input type="checkbox" checked={showUnresolved} onChange={(event) => setShowUnresolved(event.target.checked)} /> Unresolved only</label></div></CollapsibleOptionPanel>
    {notice && <div className="mt-5"><StatusMessage tone="info">{notice}</StatusMessage></div>}{error && <div className="mt-5"><StatusMessage tone="error">{error}</StatusMessage></div>}{loading && <div className="mt-8"><StatusMessage tone="info">Loading stored evidence...</StatusMessage></div>}{!loading && !error && items.length === 0 && <div className="mt-8"><EmptyState title="No matching mistake evidence" description="Complete a Writing, Speaking, Reading, Listening, or Tutor workflow and its stored evidence will appear here." /></div>}{!loading && items.length > 0 && <div className="mt-8 space-y-4">{items.map((item) => <article key={item.id} className="rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[var(--shell-control)] px-2.5 py-1 text-xs font-bold uppercase">{item.skill}</span><span className="text-xs font-semibold text-[var(--shell-muted)]">{item.category}</span>{item.recurring_count > 1 && <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">Repeated {item.recurring_count}×</span>}</div><p className="mt-3 text-lg font-bold">{item.evidence}</p></div><time className="text-xs text-[var(--shell-muted)]" dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time></div><div className="mt-4 grid gap-3 md:grid-cols-2"><div className="rounded-xl bg-rose-50 p-4"><p className="text-xs font-bold uppercase text-rose-800">Correction / answer</p><p className="mt-2 text-sm leading-6 text-rose-950">{item.correction}</p></div><div className="rounded-xl bg-teal-50 p-4"><p className="text-xs font-bold uppercase text-teal-800">Explanation / evidence</p><p className="mt-2 text-sm leading-6 text-teal-950">{item.explanation}</p></div></div><div className="mt-4 flex flex-wrap items-center gap-3"><span className="text-xs text-[var(--shell-muted)]">Source: {item.source_label}</span><Link to={item.source_route} className="text-sm font-bold text-[var(--shell-action)]">Open source assessment →</Link><Link to={`/tutor?prompt=${encodeURIComponent(`Explain this ${item.skill} mistake in Urdu: ${item.evidence}`)}`} className="text-sm font-bold text-[var(--shell-action)]">Ask Tutor in Urdu →</Link><Link to="/vocabulary" className="text-sm font-bold text-[var(--shell-action)]">Save vocabulary →</Link>{item.recording_url && <a href={item.recording_url} className="text-sm font-bold text-[var(--shell-action)]">Play recording →</a>}{!item.reviewed ? <button type="button" onClick={() => void review(item)} className="ml-auto rounded-lg bg-[var(--shell-ink)] px-3 py-2 text-sm font-bold text-white">Mark reviewed</button> : <span className="ml-auto text-xs font-bold text-emerald-700">Reviewed · not a mastery claim</span>}</div></article>)}</div>}
  </PageFrame>
}
