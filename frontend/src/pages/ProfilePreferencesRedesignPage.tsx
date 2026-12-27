import { useEffect, useState, type FormEvent } from 'react'

import { PageFrame, PageHeader, Panel, PrimaryButton, StatusMessage } from '../components/PagePrimitives'
import { getCloudQuota, getPreferences, updatePreferences } from '../services/api'
import type { CloudQuotaStatus, Preferences } from '../types/api'

const initialPreferences: Preferences = {
  current_level: null,
  english_variant: 'british',
  preferred_study_minutes: 30,
  timezone: 'UTC',
  cloud_ai_consent: false,
  cloud_ai_consent_at: null,
}

export function ProfilePreferencesRedesignPage() {
  const [form, setForm] = useState<Preferences>(initialPreferences)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [quota, setQuota] = useState<CloudQuotaStatus | null>(null)

  useEffect(() => {
    getPreferences()
      .then(setForm)
      .catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load preferences'))
      .finally(() => setIsLoading(false))
    getCloudQuota().then(setQuota).catch(() => setQuota(null))
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSaving(true)
    try {
      setForm(await updatePreferences(form))
      setMessage('Preferences saved.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save preferences')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <PageFrame maxWidth="max-w-2xl">
      <PageHeader eyebrow="Student profile" title="Make your plan fit you." description="Choose the study preferences used by your personalized plan. These settings can be changed at any time." />
      {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
      {isLoading && <div className="mt-8"><StatusMessage tone="info">Loading your preferences…</StatusMessage></div>}
      {!isLoading && !error && <Panel className="mt-8 p-7"><form onSubmit={save} className="space-y-6">
        <div><label htmlFor="current-level" className="block text-sm font-bold text-slate-700">Current English level</label><select id="current-level" className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5" value={form.current_level ?? ''} onChange={(event) => setForm({ ...form, current_level: event.target.value || null })}><option value="">Not sure yet</option><option value="A2">A2 · Elementary</option><option value="B1">B1 · Intermediate</option><option value="B2">B2 · Upper intermediate</option><option value="C1">C1 · Advanced</option></select></div>
        <div><label htmlFor="english-variant" className="block text-sm font-bold text-slate-700">English preference</label><select id="english-variant" className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5" value={form.english_variant} onChange={(event) => setForm({ ...form, english_variant: event.target.value as Preferences['english_variant'] })}><option value="british">British English</option><option value="american">American English</option></select></div>
        <div><label htmlFor="study-minutes" className="block text-sm font-bold text-slate-700">Preferred daily study time (minutes)</label><input id="study-minutes" className="mt-2 min-h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5" type="number" min="10" max="240" value={form.preferred_study_minutes} onChange={(event) => setForm({ ...form, preferred_study_minutes: Number(event.target.value) })} /></div>
        <label htmlFor="cloud-ai-consent" className="flex cursor-pointer items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4"><input id="cloud-ai-consent" className="mt-1 h-5 w-5 accent-indigo-700" type="checkbox" checked={form.cloud_ai_consent} onChange={(event) => setForm({ ...form, cloud_ai_consent: event.target.checked })} /><span><span className="block text-sm font-bold text-indigo-950">Allow cloud AI processing</span><span className="mt-1 block text-sm leading-6 text-indigo-900/80">When enabled, eligible audio, essays, transcripts, or tutor prompts may be sent to the configured Groq provider. Your password and credentials are never sent. You can turn this off at any time.</span></span></label>
        {quota && <section aria-labelledby="cloud-quota-heading" className="rounded-xl border border-slate-200 bg-slate-50 p-4"><h2 id="cloud-quota-heading" className="text-sm font-bold text-slate-900">Cloud usage today</h2><p className="mt-1 text-sm leading-6 text-slate-600">{quota.enabled ? quota.consented ? `${quota.request_count} of ${quota.request_limit} cloud requests used.` : 'Cloud processing is disabled until you give consent.' : 'Cloud AI is not enabled on this server; local fallback remains active.'}</p>{quota.enabled && quota.consented && <p className="mt-1 text-xs text-slate-500">Audio: {Math.round(quota.audio_seconds)} of {quota.audio_seconds_limit} seconds.</p>}</section>}
        {message && <StatusMessage tone="success">{message}</StatusMessage>}
        <PrimaryButton type="submit" disabled={isSaving}>{isSaving ? 'Saving preferences…' : 'Save preferences'}</PrimaryButton>
      </form></Panel>}
    </PageFrame>
  )
}
