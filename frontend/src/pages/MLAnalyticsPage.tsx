import { useEffect, useState } from 'react'

import { EmptyState, PageFrame, PageHeader, Panel, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { getMLPrediction } from '../services/api'
import type { MLPrediction, SkillName } from '../types/api'

const skills: SkillName[] = ['speaking', 'writing', 'reading', 'listening']

export function MLAnalyticsPage() {
  const [predictions, setPredictions] = useState<MLPrediction[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => { Promise.all(skills.map((skill) => getMLPrediction(skill))).then(setPredictions).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load ML status')).finally(() => setIsLoading(false)) }, [])

  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="ML analytics · activation gate" title="Review model availability honestly." description="This page reports the existing gated prediction interface. Research artifacts and OULAD models remain separate from production IELTS predictions." actions={<SecondaryButton type="button" onClick={() => window.location.assign('/dashboard')}>Back to dashboard</SecondaryButton>} />
    <Panel className="mt-8 border-amber-200 bg-amber-50 p-5"><p className="text-sm font-bold text-amber-900">Production safety</p><p className="mt-1 text-sm leading-6 text-amber-900">A prediction is displayed only when the backend activation gate returns a trained capability. No model accuracy, score, or recommendation is created in the browser.</p></Panel>
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {isLoading && <div className="mt-8"><StatusMessage tone="info">Checking model activation status…</StatusMessage></div>}
    {!isLoading && !error && predictions.length === 0 && <div className="mt-8"><EmptyState title="No ML status returned" description="The prediction service did not return a skill status." /></div>}
    {!isLoading && !error && predictions.length > 0 && <div className="mt-8 grid gap-5 md:grid-cols-2">{predictions.map((prediction) => <Panel key={prediction.skill} className="p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">{prediction.skill}</p><h2 className="mt-2 text-xl font-bold text-[var(--shell-ink)]">{prediction.capability === 'trained' ? 'Validated model available' : prediction.capability === 'rule_based' ? 'Rule-based fallback' : 'Insufficient data'}</h2></div><span className="rounded-full bg-[var(--shell-control)] px-3 py-1.5 text-xs font-bold text-[var(--shell-muted)]">{prediction.capability}</span></div><p className="mt-4 text-sm leading-6 text-[var(--shell-muted)]">{prediction.message}</p>{prediction.predicted_score !== null && <p className="mt-4 text-sm font-bold text-[var(--shell-ink)]">Prediction: {prediction.predicted_score.toFixed(1)} <span className="font-normal text-[var(--shell-muted)]">(gated response)</span></p>}{prediction.recommendations.length > 0 && <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-[var(--shell-muted)]">{prediction.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul>}</Panel>)}</div>}
  </PageFrame>
}
