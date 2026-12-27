import { useEffect, useState, type FormEvent } from 'react'

import { getAdaptivePlan } from '../services/api'
import type { AdaptivePlan } from '../types/api'

export function AdaptivePlanSummary() {
  const [plan, setPlan] = useState<AdaptivePlan | null>(null)
  const [examDate, setExamDate] = useState('')
  const [dailyMinutes, setDailyMinutes] = useState(30)

  useEffect(() => { getAdaptivePlan({ dailyMinutes }).then(setPlan).catch(() => undefined) }, [])

  function refreshPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    getAdaptivePlan({ examDate: examDate || undefined, dailyMinutes, includeAi: false }).then(setPlan).catch(() => undefined)
  }

  if (!plan) return null
  return <section className="mt-8 rounded-2xl border border-teal-200 bg-teal-50 p-6" aria-labelledby="adaptive-summary-heading">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Personalized study plan</p><h2 id="adaptive-summary-heading" className="mt-2 text-lg font-bold text-slate-950">{plan.headline}</h2></div><div className="text-right text-sm font-bold text-teal-800">{plan.daily_goal_minutes} min/day · {plan.weekly_goal_minutes} min/week</div></div>
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={refreshPlan}><label className="text-xs font-bold text-teal-800">Exam date<input className="mt-1 block rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm text-slate-900" type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} /></label><label className="text-xs font-bold text-teal-800">Daily minutes<input className="mt-1 block w-24 rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm text-slate-900" type="number" min="15" max="240" value={dailyMinutes} onChange={(event) => setDailyMinutes(Number(event.target.value))} /></label><button className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white">Update plan</button></form>
    <p className="mt-3 text-sm text-slate-700">Weakest skills: {plan.weakest_skills.join(', ') || 'Build a balanced baseline'}</p>
    <ul className="mt-3 space-y-1 text-sm leading-6 text-slate-700">{plan.recommendations.slice(0, 3).map((item) => <li key={item.skill}>• {item.title} — {item.duration_minutes} minutes</li>)}</ul>
    {plan.ai_feedback && <p className="mt-4 text-sm leading-6 text-slate-600">{plan.ai_feedback} <span className="text-xs text-slate-400">({plan.ai_feedback_source === 'qwen3' ? 'Qwen3' : 'rule-based guidance'})</span></p>}
  </section>
}
