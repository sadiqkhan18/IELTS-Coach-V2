import { useId, useState, type ReactNode } from 'react'

type Props = {
  title: string
  summary?: string
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}

export function CollapsibleOptionPanel({ title, summary, children, defaultOpen = true, className = '' }: Props) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()
  return <section className={`option-panel rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] ${open ? 'is-open' : 'is-collapsed'} ${className}`}>
    <button type="button" className="option-panel-trigger" aria-expanded={open} aria-controls={contentId} onClick={() => setOpen((value) => !value)}>
      <span><span className="option-panel-title">{title}</span>{summary && <span className="option-panel-summary">{summary}</span>}</span>
      <span className="option-panel-chevron" aria-hidden="true">⌄</span>
    </button>
    <div id={contentId} className="option-panel-content" hidden={!open}>{children}</div>
  </section>
}
