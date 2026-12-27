import { useEffect, useState } from 'react'

import { getMLPrediction } from '../services/api'
import type { MLPrediction } from '../types/api'

export function MLPredictionCard() {
  const [prediction, setPrediction] = useState<MLPrediction | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getMLPrediction('speaking').then(setPrediction).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Predictive analytics are unavailable'))
  }, [])

  return <section className="mt-8 rounded-2xl border border-violet-200 bg-violet-50 p-6" aria-labelledby="ml-insight-heading">
    <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-700">Phase 10 · Predictive analytics</p>
    <h2 id="ml-insight-heading" className="mt-2 text-lg font-bold text-slate-950">Your next-step guidance</h2>
    {error && <p className="mt-3 text-sm text-slate-600">{error}</p>}
    {!error && !prediction && <p className="mt-3 text-sm text-slate-600">Checking whether enough real practice history is available…</p>}
    {prediction && <>
      <p className="mt-3 text-sm leading-6 text-slate-700">{prediction.message}</p>
      {prediction.predicted_score !== null && <p className="mt-3 text-2xl font-extrabold text-violet-800">Estimated next score: {prediction.predicted_score.toFixed(2)} <span className="text-sm font-medium">practice estimate</span></p>}
      <ul className="mt-4 space-y-2 text-sm leading-6 text-slate-700">{prediction.recommendations.map((item) => <li key={item}>• {item}</li>)}</ul>
    </>}
  </section>
}
