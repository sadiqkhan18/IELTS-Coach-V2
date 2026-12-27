import { useEffect, useState } from 'react'

import { getHealth } from '../services/api'
import type { HealthResponse } from '../types/api'

export type BackendStatus = 'loading' | 'connected' | 'offline'

export function useBackendHealth() {
  const [status, setStatus] = useState<BackendStatus>('loading')
  const [health, setHealth] = useState<HealthResponse | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    getHealth(controller.signal)
      .then((result) => {
        setHealth(result)
        setStatus('connected')
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setHealth(null)
        setStatus('offline')
      })

    return () => controller.abort()
  }, [])

  return { status, health }
}
