import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { AuthLayout } from '../layouts/AuthLayout'
import { register } from '../services/api'
import { saveToken } from '../services/auth'

export function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', target_band: '6.5' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateField(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const result = await register({ ...form, target_band: Number(form.target_band) })
      saveToken(result.access_token)
      navigate('/dashboard', { replace: true })
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create your account')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout eyebrow="Start your journey" title="Create your account" description="Set your goal and let IELTS-Coach make every practice session count.">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <label className="block text-sm font-semibold text-slate-700">Full name<input className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" value={form.full_name} onChange={(event) => updateField('full_name', event.target.value)} placeholder="Alex Morgan" required /></label>
        <label className="block text-sm font-semibold text-slate-700">Email address<input className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" type="email" autoComplete="email" value={form.email} onChange={(event) => updateField('email', event.target.value)} placeholder="you@example.com" required /></label>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-semibold text-slate-700">Password<input className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={(event) => updateField('password', event.target.value)} required /></label><label className="block text-sm font-semibold text-slate-700">Target band<input className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10" type="number" min="0" max="9" step="0.5" value={form.target_band} onChange={(event) => updateField('target_band', event.target.value)} required /></label></div>
        {error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{error}</p>}
        <button className="mt-2 w-full rounded-xl bg-teal-600 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-7 text-center text-sm text-slate-500">Already have an account? <Link className="font-bold text-teal-600 hover:text-teal-700" to="/login">Sign in</Link></p>
    </AuthLayout>
  )
}
