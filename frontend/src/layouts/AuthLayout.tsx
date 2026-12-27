import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { LogoMark } from '../components/LogoMark'

export function AuthLayout({ children, eyebrow, title, description }: { children: ReactNode; eyebrow: string; title: string; description: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--shell-background)] px-5 py-10">
      <section className="relative w-full max-w-md">
        <Link to="/" className="mb-10 inline-flex"><LogoMark /></Link>
        <div className="rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-7 sm:p-9">
          <p className="text-xs font-bold tracking-[0.12em] text-[var(--shell-action)]">{eyebrow}</p>
          <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-[var(--shell-ink)]">{title}</h1>
          <p className="mt-3 text-sm leading-6 text-[var(--shell-muted)]">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  )
}
