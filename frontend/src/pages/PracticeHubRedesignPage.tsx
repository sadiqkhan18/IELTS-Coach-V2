import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, StatusMessage } from '../components/PagePrimitives'
import { getPracticeActivities } from '../services/api'
import type { PracticeActivity, SkillName } from '../types/api'
import { getPracticeActivityRoute } from '../services/activityRoutes'

const skills: Array<{ value: SkillName | 'grammar'; label: string; color: string }> = [
  { value: 'speaking', label: 'Speaking', color: 'teal' },
  { value: 'writing', label: 'Writing', color: 'indigo' },
  { value: 'reading', label: 'Reading', color: 'amber' },
  { value: 'listening', label: 'Listening', color: 'sky' },
  { value: 'grammar', label: 'Grammar', color: 'teal' },
]

const colorClasses: Record<string, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  amber: 'bg-amber-50 text-amber-800 ring-amber-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
}

export function PracticeHubRedesignPage() {
  const [selectedSkill, setSelectedSkill] = useState<SkillName | 'grammar' | 'all'>('all')
  const [activities, setActivities] = useState<PracticeActivity[]>([])
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    getPracticeActivities()
      .then(setActivities)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load activities'))
      .finally(() => setIsLoading(false))
  }, [])

  const visibleActivities = useMemo(
    () => selectedSkill === 'all' ? activities : activities.filter((activity) => activity.skill === selectedSkill),
    [activities, selectedSkill],
  )

  return (
    <PageFrame>
      <PageHeader
        eyebrow="Practice studio"
        title="Choose a session that moves you forward."
        description="Each activity has a clear goal and a focused time box. Complete it, reflect on your performance, and keep your progress visible."
        actions={
          <>
            <Link to="/reading" className="inline-flex min-h-11 items-center rounded-lg border border-amber-200 bg-white px-4 py-2.5 text-sm font-bold text-amber-800 hover:bg-amber-50">Open Reading examiner</Link>
            <Link to="/speaking/mock" className="inline-flex min-h-11 items-center rounded-lg bg-[var(--shell-action)] px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700">Open Speaking mock</Link>
          </>
        }
      />

      <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter practice activities by skill">
        <button type="button" onClick={() => setSelectedSkill('all')} aria-pressed={selectedSkill === 'all'} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold transition ${selectedSkill === 'all' ? 'bg-[var(--shell-ink)] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950'}`}>All skills</button>
        {skills.map((skill) => <button type="button" key={skill.value} onClick={() => setSelectedSkill(skill.value)} aria-pressed={selectedSkill === skill.value} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold transition ${selectedSkill === skill.value ? 'bg-[var(--shell-ink)] text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-950'}`}>{skill.label}</button>)}
      </div>

      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {visibleActivities.map((activity) => {
          const skill = skills.find((item) => item.value === activity.skill)!
          return (
            <Link to={getPracticeActivityRoute(activity.skill, activity.id)} key={activity.id} className="group rounded-2xl border border-slate-200/90 bg-white p-6 transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/40">
              <div className="flex items-center justify-between"><span className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 ${colorClasses[skill.color]}`}>{skill.label}</span><span className="text-xs font-semibold text-slate-400">{activity.duration_minutes} min</span></div>
              <h2 className="mt-7 text-xl font-bold tracking-tight text-slate-950">{activity.title}</h2>
              <p className="mt-2 text-sm font-semibold text-slate-400">{activity.type} · {activity.difficulty}</p>
              <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-500">{activity.prompt}</p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--shell-action)]">Open {skill.label} module <span aria-hidden="true" className="transition group-hover:translate-x-1">→</span></span>
            </Link>
          )
        })}
      </div>
      {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading practice activities…</StatusMessage></div>}
      {!isLoading && !error && visibleActivities.length === 0 && <div className="mt-8"><EmptyState title="No activities in this view" description="Try another skill filter. If the catalog is empty, the backend did not return any activities yet." /></div>}
    </PageFrame>
  )
}
