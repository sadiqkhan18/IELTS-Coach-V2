import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getPracticeActivities } from '../services/api'
import { clearToken } from '../services/auth'
import type { PracticeActivity, SkillName } from '../types/api'
import { getPracticeActivityRoute } from '../services/activityRoutes'

const skills: Array<{ value: SkillName | 'grammar'; label: string; description: string; color: string }> = [
  { value: 'speaking', label: 'Speaking', description: 'Build fluency and confidence.', color: 'teal' },
  { value: 'writing', label: 'Writing', description: 'Develop structure and ideas.', color: 'violet' },
  { value: 'reading', label: 'Reading', description: 'Read faster and smarter.', color: 'amber' },
  { value: 'listening', label: 'Listening', description: 'Train your ear for detail.', color: 'sky' },
  { value: 'grammar', label: 'Grammar', description: 'Build accurate English sentences.', color: 'teal' },
]

const colorClasses: Record<string, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
}

export function PracticeHubPage() {
  const [selectedSkill, setSelectedSkill] = useState<SkillName | 'grammar' | 'all'>('all')
  const [activities, setActivities] = useState<PracticeActivity[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    getPracticeActivities().then(setActivities).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load activities'))
  }, [])

  const visibleActivities = useMemo(() => selectedSkill === 'all' ? activities : activities.filter((activity) => activity.skill === selectedSkill), [activities, selectedSkill])

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl"><div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8 lg:px-12"><Link to="/dashboard"><LogoMark /></Link><div className="flex items-center gap-3"><Link to="/dashboard" className="rounded-full px-3 py-2 text-sm font-bold text-slate-500 hover:text-slate-950">Dashboard</Link><button onClick={() => { clearToken(); window.location.href = '/login' }} className="rounded-full border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-950">Sign out</button></div></div></header>
      <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-12"><div className="max-w-2xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Practice studio</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Choose a session that moves you forward.</h1><p className="mt-4 text-base leading-7 text-slate-500">Each activity has a clear goal and a focused time box. Complete it, reflect on your performance, and keep your progress visible.</p></div>
        <div className="mt-10 flex flex-wrap items-center gap-3"><button onClick={() => setSelectedSkill('all')} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${selectedSkill === 'all' ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-950'}`}>All skills</button>{skills.map((skill) => <button key={skill.value} onClick={() => setSelectedSkill(skill.value)} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${selectedSkill === skill.value ? 'bg-slate-950 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-950'}`}>{skill.label}</button>)}<Link to="/reading" className="rounded-full bg-amber-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-amber-700">Open Reading examiner</Link><Link to="/speaking/mock" className="rounded-full bg-teal-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-teal-700">Open Speaking mock</Link></div>
        {error && <p className="mt-8 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{visibleActivities.map((activity) => { const skill = skills.find((item) => item.value === activity.skill)!; return <Link to={getPracticeActivityRoute(activity.skill, activity.id)} key={activity.id} className="group rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-200/40"><div className="flex items-center justify-between"><span className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ring-1 ${colorClasses[skill.color]}`}>{skill.label}</span><span className="text-xs font-semibold text-slate-400">{activity.duration_minutes} min</span></div><h2 className="mt-7 text-xl font-bold tracking-tight text-slate-950">{activity.title}</h2><p className="mt-2 text-sm font-semibold text-slate-400">{activity.type} · {activity.difficulty}</p><p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-500">{activity.prompt}</p><span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-teal-600">Open {skill.label} module <span className="transition group-hover:translate-x-1">→</span></span></Link> })}</div>
        {!error && visibleActivities.length === 0 && <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Loading practice activities…</div>}
      </main>
    </div>
  )
}
