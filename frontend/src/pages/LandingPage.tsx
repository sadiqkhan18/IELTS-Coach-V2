import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import type { BackendStatus } from '../hooks/useBackendHealth'
import { LogoMark } from '../components/LogoMark'
import type { HealthResponse } from '../types/api'

type IconName = 'mic' | 'pen' | 'book' | 'headphones' | 'arrow' | 'spark' | 'chart' | 'check'

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const paths: Record<IconName, ReactNode> = {
    mic: <><rect x="8" y="3" width="8" height="12" rx="4" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" /></>,
    pen: <><path d="m4 20 4.5-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" /><path d="m14.5 6.5 3 3" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" /><path d="M4 5.5V21M8 7h8M8 11h8" /></>,
    headphones: <><path d="M4 14v-2a8 8 0 0 1 16 0v2" /><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    spark: <><path d="m12 3-1.5 6.5L4 11l6.5 1.5L12 19l1.5-6.5L20 11l-6.5-1.5L12 3Z" /><path d="m19 17-.5 2.5L16 20l2.5.5L19 23l.5-2.5L22 20l-2.5-.5L19 17Z" /></>,
    chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 3-4 3 2 5-7" /></>,
    check: <path d="m5 12 4 4L19 6" />,
  }

  return <svg {...common} aria-hidden="true">{paths[name]}</svg>
}

type SkillColor = 'teal' | 'violet' | 'amber' | 'sky'

const colorClasses: Record<SkillColor, string> = {
  teal: 'bg-teal-50 text-teal-700 ring-teal-100',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  sky: 'bg-sky-50 text-sky-700 ring-sky-100',
}

const skills: Array<{ title: string; description: string; icon: IconName; color: SkillColor }> = [
  { title: 'Speaking', description: 'Build confidence with realistic conversations and instant feedback.', icon: 'mic' as const, color: 'teal' },
  { title: 'Writing', description: 'Sharpen your structure, vocabulary, and task response with guidance.', icon: 'pen' as const, color: 'violet' },
  { title: 'Reading', description: 'Read smarter with focused practice for every question type.', icon: 'book' as const, color: 'amber' },
  { title: 'Listening', description: 'Train your ear and improve accuracy with exam-style exercises.', icon: 'headphones' as const, color: 'sky' },
]

function ConnectionBadge({ status }: { status: BackendStatus }) {
  const labels = { loading: 'Connecting to your coach…', connected: 'AI coach online', offline: 'Coach connection unavailable' }
  const styles = { loading: 'bg-amber-50 text-amber-700 ring-amber-200', connected: 'bg-emerald-50 text-emerald-700 ring-emerald-200', offline: 'bg-rose-50 text-rose-700 ring-rose-200' }

  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${styles[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === 'connected' ? 'bg-emerald-500' : status === 'offline' ? 'bg-rose-500' : 'animate-pulse bg-amber-500'}`} />
      {labels[status]}
    </span>
  )
}

export function LandingPage({ status, health }: { status: BackendStatus; health: HealthResponse | null }) {
  return (
    <div className="min-h-screen overflow-hidden bg-[#f7f9fc] text-slate-900">
      <div className="pointer-events-none absolute -left-32 top-36 h-80 w-80 rounded-full bg-teal-100/40 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-[28rem] w-[28rem] rounded-full bg-indigo-100/40 blur-3xl" />

      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <LogoMark />
        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-500 md:flex">
          <a className="transition hover:text-slate-950" href="#skills">Skills</a>
          <a className="transition hover:text-slate-950" href="#approach">How it works</a>
          <a className="transition hover:text-slate-950" href="#footer">About</a>
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden sm:block"><ConnectionBadge status={status} /></div>
          <Link to="/register" className="rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white shadow-xl shadow-slate-950/10 transition hover:-translate-y-0.5 hover:bg-slate-800">Get started <span className="ml-1">→</span></Link>
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-14 sm:px-8 lg:grid-cols-[1.03fr_.97fr] lg:px-12 lg:pb-32 lg:pt-24">
          <div className="max-w-2xl">
            <div className="mb-7 flex items-center gap-3"><ConnectionBadge status={status} /><span className="text-xs font-medium text-slate-400">A focused workspace for real practice</span></div>
            <h1 className="text-5xl font-extrabold leading-[1.04] tracking-[-0.065em] text-slate-950 sm:text-6xl lg:text-[5.25rem]">Your Personal<br /><span className="text-teal-600">AI IELTS Coach.</span></h1>
            <p className="mt-7 max-w-lg text-lg leading-8 text-slate-500">A smarter, more personal way to prepare for IELTS. Practice every skill, get meaningful feedback, and walk into test day with confidence.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/register" className="group inline-flex items-center gap-3 rounded-full bg-teal-600 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-teal-600/20 transition hover:-translate-y-0.5 hover:bg-teal-700">Start your journey <span className="transition group-hover:translate-x-1">→</span></Link>
              <a href="#skills" className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-slate-600 transition hover:text-slate-950">Explore skills <Icon name="arrow" size={17} /></a>
            </div>
            <div className="mt-11 flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-slate-500"><span className="inline-flex items-center gap-2"><span className="text-teal-600"><Icon name="check" size={17} /></span>Personalized practice</span><span className="inline-flex items-center gap-2"><span className="text-teal-600"><Icon name="check" size={17} /></span>Built around your goals</span></div>
          </div>

          <div className="relative mx-auto w-full max-w-[31rem] lg:justify-self-end">
            <div className="absolute -right-5 top-10 h-24 w-24 rounded-3xl bg-amber-200/80 blur-[1px]" />
            <div className="absolute -bottom-5 -left-5 h-28 w-28 rounded-full bg-teal-200/70" />
            <div className="relative rounded-[2rem] border border-white/80 bg-white/75 p-3 shadow-2xl shadow-slate-300/35 backdrop-blur-xl">
              <div className="rounded-[1.45rem] bg-slate-950 p-6 text-white sm:p-8">
                <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">Inside your workspace</p><p className="mt-2 text-2xl font-bold tracking-tight">Evidence before estimates.</p></div><div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-500/15 text-teal-300"><Icon name="spark" size={19} /></div></div>
                <div className="mt-8 grid gap-3"><div className="rounded-xl border border-white/10 bg-white/5 p-4"><p className="text-sm font-semibold text-teal-300">Four-skill practice</p><p className="mt-1 text-sm leading-6 text-slate-300">Reading, Listening, Speaking, and Writing workflows with clear evidence labels.</p></div><div className="rounded-xl border border-white/10 bg-white/5 p-4"><p className="text-sm font-semibold text-teal-300">A private learning desk</p><p className="mt-1 text-sm leading-6 text-slate-300">Tutor conversations, vocabulary review, mistake evidence, and original reading booklets.</p></div></div>
                <div className="mt-8 border-t border-white/10 pt-5"><div className="flex items-center justify-between text-xs font-medium text-slate-400"><span>What stays honest</span><span>Always visible</span></div><div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-200"><span className="rounded-full bg-teal-400/15 px-3 py-1.5 text-teal-200">No invented scores</span><span className="rounded-full bg-white/10 px-3 py-1.5">No fake activity</span><span className="rounded-full bg-white/10 px-3 py-1.5">Clear limitations</span></div></div>
              </div>
            </div>
          </div>
        </section>

        <section id="skills" className="border-y border-slate-200/70 bg-white/55 py-20 sm:py-24"><div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12"><div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">Practice with purpose</p><h2 className="mt-3 text-3xl font-bold tracking-[-0.045em] text-slate-950 sm:text-4xl">Every skill. One clear path.</h2></div><p className="max-w-sm text-sm leading-6 text-slate-500">Focused practice that adapts to where you are today and helps you reach where you want to be.</p></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{skills.map((skill) => <article key={skill.title} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-200/40"><div className={`flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${colorClasses[skill.color]}`}><Icon name={skill.icon} size={21} /></div><h3 className="mt-6 text-lg font-bold text-slate-950">{skill.title}</h3><p className="mt-2 min-h-[4.5rem] text-sm leading-6 text-slate-500">{skill.description}</p><a href="#approach" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-slate-700 transition group-hover:text-teal-600">Explore <Icon name="arrow" size={16} /></a></article>)}</div></div></section>

        <section id="approach" className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[.82fr_1.18fr] lg:px-12"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-teal-600">A better way to prepare</p><h2 className="mt-3 max-w-md text-3xl font-bold leading-tight tracking-[-0.045em] text-slate-950 sm:text-4xl">Less guessing.<br />More progress.</h2><p className="mt-5 max-w-md text-base leading-7 text-slate-500">IELTS-Coach gives you a thoughtful practice loop, so every session has a purpose and every improvement feels earned.</p></div><div className="grid gap-4 sm:grid-cols-3"><div className="rounded-2xl bg-slate-950 p-6 text-white sm:col-span-2"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-400/15 text-teal-300"><Icon name="spark" /></div><h3 className="mt-8 text-lg font-bold">Personalized feedback</h3><p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Understand what is holding you back and receive clear next steps for getting better.</p></div><div className="rounded-2xl border border-slate-200 bg-white p-6"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Icon name="chart" /></div><h3 className="mt-8 text-lg font-bold text-slate-950">See your growth</h3><p className="mt-2 text-sm leading-6 text-slate-500">Track the habits and skills that move your score forward.</p></div></div></section>

        <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:px-12"><div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-teal-600 px-7 py-9 text-white sm:flex-row sm:items-center"><div><h2 className="text-2xl font-bold tracking-tight">Ready to make your next session count?</h2><p className="mt-2 text-sm text-teal-100">Your goals are closer than they look.</p></div><Link to="/register" className="shrink-0 rounded-full bg-white px-5 py-3 text-sm font-bold text-teal-700 transition hover:bg-teal-50">Start practicing <span className="ml-1">→</span></Link></div></section>
      </main>

      <footer id="footer" className="border-t border-slate-200/70 bg-white/60"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12"><LogoMark /><div className="flex flex-col gap-1 text-sm text-slate-500 sm:items-end"><span>Build confidence. Reach your score.</span><span className="text-xs text-slate-400">{health ? `API v${health.version} · ` : ''}© 2026 IELTS-Coach</span></div></div></footer>
    </div>
  )
}
