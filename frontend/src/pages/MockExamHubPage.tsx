import { Link } from 'react-router-dom'

import { EmptyState, PageFrame, PageHeader, Panel } from '../components/PagePrimitives'

const mockSections = [
  { title: 'Writing mock', skill: 'Writing', description: 'Complete independent Task 1 and Task 2 responses with separate drafts, timing, validation, and a combined practice report.', route: '/writing/mock', action: 'Open Writing mock', tone: 'teal' },
  { title: 'Speaking mock', skill: 'Speaking', description: 'Work through reviewed Parts 1, 2, and 3 turns with preparation timing, audio or transcript fallback, and per-turn feedback.', route: '/speaking/mock', action: 'Open Speaking mock', tone: 'indigo' },
  { title: 'Reading mock', skill: 'Reading', description: 'Take the local Academic Reading test with passage evidence, mark-for-review state, timing, and deterministic explanations.', route: '/reading', action: 'Open Reading mock', tone: 'amber' },
  { title: 'Listening mock', skill: 'Listening', description: 'Take the protected two-section local pilot, then review explanations and transcripts after submission.', route: '/listening', action: 'Open Listening mock', tone: 'sky' },
]

export function MockExamHubPage() {
  return <PageFrame maxWidth="max-w-6xl">
    <PageHeader eyebrow="Mock exam hub · section practice" title="Build a complete practice run." description="Choose an existing section mock and work through it with the correct skill-specific workflow. The current backend stores section results separately; no unified exam session or official overall score is implied here." />
    <Panel className="mt-8 border-amber-200 bg-amber-50 p-5"><p className="text-sm font-bold text-amber-900">Scope note</p><p className="mt-1 text-sm leading-6 text-amber-900">These are local practice experiences. Start each section independently, and treat each result as coaching feedback rather than an official IELTS assessment.</p></Panel>
    <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">{mockSections.map((section) => <Panel key={section.route} className="flex flex-col p-6"><p className={`text-xs font-bold uppercase tracking-[0.14em] ${section.tone === 'teal' ? 'text-teal-700' : section.tone === 'indigo' ? 'text-indigo-700' : section.tone === 'amber' ? 'text-amber-700' : 'text-sky-700'}`}>{section.skill} section</p><h2 className="mt-3 text-xl font-bold text-[var(--shell-ink)]">{section.title}</h2><p className="mt-3 flex-1 text-sm leading-6 text-[var(--shell-muted)]">{section.description}</p><Link to={section.route} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--shell-ink)] px-4 py-2.5 text-sm font-bold text-[var(--shell-surface)] hover:opacity-90">{section.action}</Link></Panel>)}</div>
    <div className="mt-8"><EmptyState title="Full orchestration is not active" description="A single timed four-section session, combined persistence, and overall-band calculation require a reviewed backend contract. This hub keeps the existing section routes discoverable without representing that unfinished capability as working." /></div>
  </PageFrame>
}
