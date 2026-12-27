import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'
import { getPreferences, updatePreferences } from '../services/api'
import type { Preferences } from '../types/api'

const initialPreferences: Preferences = { current_level: null, english_variant: 'british', preferred_study_minutes: 30, timezone: 'UTC', cloud_ai_consent: false, cloud_ai_consent_at: null }

export function ProfilePreferencesPage() {
  const [form, setForm] = useState<Preferences>(initialPreferences)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { getPreferences().then(setForm).catch((loadError: unknown) => setError(loadError instanceof Error ? loadError.message : 'Unable to load preferences')) }, [])

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try { setForm(await updatePreferences(form)); setMessage('Preferences saved.') } catch (saveError) { setError(saveError instanceof Error ? saveError.message : 'Unable to save preferences') }
  }

  return <div className="min-h-screen bg-[#f7f9fc] text-slate-900"><header className="border-b border-slate-200/80 bg-white/80"><div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8"><Link to="/dashboard"><LogoMark /></Link><Link to="/dashboard" className="text-sm font-bold text-slate-500">Dashboard</Link></div></header><main className="mx-auto max-w-2xl px-5 py-10 sm:px-8"><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Student profile</p><h1 className="mt-3 text-4xl font-extrabold tracking-[-0.06em] text-slate-950">Make your plan fit you.</h1><form onSubmit={save} className="mt-8 space-y-6 rounded-3xl border border-slate-200 bg-white p-7"><label className="block text-sm font-bold text-slate-700">Current English level<select className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" value={form.current_level ?? ''} onChange={(event) => setForm({ ...form, current_level: event.target.value || null })}><option value="">Not sure yet</option><option value="A2">A2 · Elementary</option><option value="B1">B1 · Intermediate</option><option value="B2">B2 · Upper intermediate</option><option value="C1">C1 · Advanced</option></select></label><label className="block text-sm font-bold text-slate-700">English preference<select className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" value={form.english_variant} onChange={(event) => setForm({ ...form, english_variant: event.target.value as Preferences['english_variant'] })}><option value="british">British English</option><option value="american">American English</option></select></label><label className="block text-sm font-bold text-slate-700">Preferred daily study time (minutes)<input className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3" type="number" min="10" max="240" value={form.preferred_study_minutes} onChange={(event) => setForm({ ...form, preferred_study_minutes: Number(event.target.value) })} /></label>{message && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</p>}{error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}<button className="rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white">Save preferences</button></form></main></div>
}
