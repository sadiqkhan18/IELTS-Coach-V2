import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'

type PageFrameProps = {
  children: ReactNode
  maxWidth?: string
  className?: string
}

export function PageFrame({ children, maxWidth = 'max-w-7xl', className = '' }: PageFrameProps) {
  const frameClassName = className.includes('approved-dashboard-page') ? className : `secondary-page-frame ${className}`
  return (
    <div className={`relative z-10 min-h-screen bg-transparent text-[var(--shell-ink)] ${frameClassName}`}>
      <main className={`mx-auto w-full ${maxWidth} px-4 py-6 sm:px-8 sm:py-8 lg:px-10`}>
        {children}
      </main>
    </div>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}: {
  eyebrow: string
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  const renderedDescription = eyebrow.includes('Student dashboard') ? 'Today’s work and the next useful exercise. Estimates stay labelled.' : description
  return (
    <header className={`flex flex-col justify-between gap-5 border-b border-[var(--shell-line)] pb-7 sm:flex-row sm:items-end ${eyebrow.includes('Student dashboard') ? 'approved-dashboard-header' : ''} ${className}`}>
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--shell-action)]">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.05em] text-[var(--shell-ink)] sm:text-4xl">{title}</h1>
        {renderedDescription && <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--shell-muted)]">{renderedDescription}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}{(className.includes('approved-dashboard-header') || eyebrow.includes('Student dashboard')) && <button type="button" className="approved-theme-switch" aria-label="Switch light or dark" onClick={() => { const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = next; localStorage.setItem('ielts-coach-approved-theme', next) }}>☀ / ☾</button>}</div>}
    </header>
  )
}

export function Panel({ children, className = '', ...props }: HTMLAttributes<HTMLElement> & { children: ReactNode }) {
  return <section {...props} className={`rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] ${className}`}>{children}</section>
}

export function StatusMessage({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'info'
  children: ReactNode
}) {
  const styles = {
    error: 'border-rose-200 bg-rose-50 text-rose-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    info: 'border-[var(--shell-line)] bg-[var(--shell-control)] text-[var(--shell-muted)]',
  }

  return (
    <p className={`rounded-xl border px-4 py-3 text-sm font-medium ${styles[tone]}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </p>
  )
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--shell-line)] bg-[var(--shell-surface)] px-6 py-10 text-center">
      <h2 className="text-base font-bold text-[var(--shell-ink)]">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[var(--shell-muted)]">{description}</p>
    </div>
  )
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const boundedValue = Math.min(Math.max(value, 0), 100)

  return (
    <div aria-label={label} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={boundedValue}>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--shell-line)]">
        <div className="h-full rounded-full bg-[var(--shell-action)] transition-[width] duration-300" style={{ width: `${boundedValue}%` }} />
      </div>
    </div>
  )
}

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...buttonProps } = props
  return (
    <button
      {...buttonProps}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--shell-action)] px-4 py-2.5 text-sm font-bold text-[var(--shell-action-ink)] transition duration-150 hover:brightness-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  )
}

export function SecondaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...buttonProps } = props
  return (
    <button
      {...buttonProps}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--shell-line)] bg-[var(--shell-surface)] px-4 py-2.5 text-sm font-bold text-[var(--shell-ink)] transition duration-150 hover:bg-[var(--shell-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  )
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-semibold text-[var(--shell-ink)]">
        {label}
      </label>
      <div className="mt-2">{children}</div>
      {error ? <p className="mt-2 text-sm font-medium text-rose-700" role="alert">{error}</p> : hint ? <p className="mt-2 text-xs leading-5 text-[var(--shell-muted)]">{hint}</p> : null}
    </div>
  )
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] px-5 py-4 text-sm font-semibold text-[var(--shell-muted)]" role="status" aria-live="polite">
      <span aria-hidden="true" className="h-4 w-4 animate-pulse rounded-full bg-[var(--shell-action)]" />
      <span>{label}</span>
    </div>
  )
}
