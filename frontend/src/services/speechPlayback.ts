export type SpeechPlayback = {
  promise: Promise<void>
  cancel: () => void
  pause: () => void
  resume: () => void
}

type SpeechPlaybackOptions = {
  rate?: number
  onStart?: () => void
}

let activeCancel: (() => void) | null = null

/**
 * Use the browser voice only as an explicit, inspectable fallback. A section
 * is not considered played until the browser fires `onstart`, and a failed
 * utterance rejects so the learner can retry without losing the attempt.
 */
export function speakSyntheticText(text: string, options: SpeechPlaybackOptions = {}): SpeechPlayback {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    throw new Error('Browser speech playback is not supported. Configure local listening audio or use another browser.')
  }

  activeCancel?.()
  let cancelled = false
  let timeout: number | null = null
  let voicesListener: (() => void) | null = null
  let utterance: SpeechSynthesisUtterance | null = null
  let started = false
  let cancelPlayback: () => void = () => undefined

  const promise = new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      if (timeout !== null) window.clearTimeout(timeout)
      if (voicesListener) window.speechSynthesis.removeEventListener('voiceschanged', voicesListener)
      if (activeCancel === cancel) activeCancel = null
    }
    const finish = (cause?: Error) => {
      cleanup()
      if (cause && !cancelled) reject(cause)
      else resolve()
    }
    const begin = () => {
      if (cancelled || started) return
      started = true
      utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = options.rate ?? 0.86
      const voice = window.speechSynthesis.getVoices().find((item) => /^en(-|_)/i.test(item.lang))
      if (voice) utterance.voice = voice
      utterance.onstart = () => options.onStart?.()
      utterance.onend = () => finish()
      utterance.onerror = (event) => finish(new Error(`Browser speech playback failed (${event.error || 'unknown error'}).`))
      window.speechSynthesis.speak(utterance)
      timeout = window.setTimeout(() => finish(new Error('Browser speech playback timed out. Please retry this passage.')), Math.max(45_000, text.length * 90))
    }
    voicesListener = () => {
      if (window.speechSynthesis.getVoices().length) begin()
    }
    window.speechSynthesis.addEventListener('voiceschanged', voicesListener)
    window.speechSynthesis.cancel()
    if (window.speechSynthesis.getVoices().length) begin()
    else window.setTimeout(begin, 700)

    function cancel() {
      cancelled = true
      const isActive = activeCancel === cancel
      cleanup()
      if (!isActive) return
      window.speechSynthesis.cancel()
      resolve()
    }
    cancelPlayback = cancel
    activeCancel = cancel
  })

  return {
    promise,
    cancel: () => cancelPlayback(),
    pause: () => window.speechSynthesis.pause(),
    resume: () => window.speechSynthesis.resume(),
  }
}

export function cancelSyntheticSpeech() {
  activeCancel?.()
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
}
