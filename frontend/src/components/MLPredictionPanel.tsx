import { useEffect, useState } from 'react'

import { StatusMessage } from './PagePrimitives'
import { getMLPrediction } from '../services/api'
import type { MLPrediction } from '../types/api'

export function MLPredictionPanel() {
  const [prediction, setPrediction] = useState<MLPrediction | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getMLPrediction('speaking')
      .then(setPrediction)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Predictive analytics are unavailable'))
  }, [])

  return (
    <section className="mt-8 rounded-2xl border border-indigo-200 bg-indigo-50 p-6 sm:p-7" aria-labelledby="ml-insight-heading">
      <p className="text-sm font-semibold text-indigo-700">Research-gated predictive analytics</p>
      <h2 id="ml-insight-heading" className="mt-2 text-2xl font-extrabold tracking-[-0.04em] text-[var(--shell-ink)]">Evidence before prediction</h2>
      {error && <div className="mt-4"><StatusMessage tone="info">{error}</StatusMessage></div>}
      {!error && !prediction && <p className="mt-3 text-sm text-indigo-900/70">Checking whether enough real practice history is available...</p>}
      {prediction && (
        <>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-indigo-950/80">{prediction.message}</p>
          {prediction.predicted_score !== null && <p className="mt-4 text-2xl font-extrabold text-indigo-800">Estimated next score: {prediction.predicted_score.toFixed(2)} <span className="text-sm font-medium">practice estimate</span></p>}
          {prediction.recommendations.length > 0 && <ul className="mt-4 space-y-2 text-sm leading-6 text-indigo-950/80">{prediction.recommendations.map((item) => <li key={item}>• {item}</li>)}</ul>}
        </>
      )}
    </section>
  )
}
