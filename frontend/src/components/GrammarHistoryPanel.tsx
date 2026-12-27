import { useEffect, useState } from 'react'

import { getGrammarSessions } from '../services/api'
import type { GrammarSessionHistory } from '../types/api'
import { Panel, StatusMessage } from './PagePrimitives'

export function GrammarHistoryPanel() {
  const [sessions, setSessions] = useState<GrammarSessionHistory[]>([])
  const [error, setError] = useState('')
  useEffect(() => { getGrammarSessions().then(setSessions).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Unable to load Grammar Practice history')) }, [])
  return <Panel className="mt-6 p-6"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Grammar activity</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">Deterministic practice records</h2>{error && <div className="mt-3"><StatusMessage tone="error">{error}</StatusMessage></div>}{sessions.length ? <div className="mt-4 divide-y divide-[var(--shell-line)]">{sessions.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 py-3"><div><p className="font-bold text-[var(--shell-ink)]">{item.topic} · {item.difficulty}</p><p className="mt-1 text-sm text-[var(--shell-muted)]">{new Date(item.created_at).toLocaleString()} · {item.correct_count}/{item.total_questions} correct</p></div><p className="text-sm font-bold text-[var(--shell-action)]">{item.status === 'completed' ? `${item.score_percent}%` : 'In progress'} · not an IELTS band</p></div>)}</div> : !error && <p className="mt-3 text-sm text-[var(--shell-muted)]">No Grammar Practice records yet.</p>}</Panel>
}
