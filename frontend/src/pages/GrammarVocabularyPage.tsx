import { Link, useSearchParams } from 'react-router-dom'

import { PageFrame, PageHeader } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import GrammarPracticePage from './GrammarPracticePage'
import VocabularyBuilderPage from './VocabularyBuilderPage'

type Tab = 'grammar' | 'vocabulary'

export function GrammarVocabularyPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: Tab = searchParams.get('tab') === 'vocabulary' ? 'vocabulary' : 'grammar'
  const selectTab = (next: Tab) => setSearchParams({ tab: next })

  return <div className="grammar-vocabulary-hub">
    <PageFrame maxWidth="max-w-6xl">
      <PageHeader eyebrow="Grammar & Vocabulary · learning room" title="Practise rules and review words." description="Keep grammar exercises and vocabulary review together while preserving each activity's existing questions, progress, dictionary data, and review actions." actions={<Link to="/dashboard" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--shell-line)] px-4 py-2.5 text-sm font-bold">Back to dashboard</Link>} />
      <CollapsibleOptionPanel title="Learning activity" summary={tab === 'grammar' ? 'Grammar' : 'Vocabulary'}>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Grammar and Vocabulary activities">
        <button type="button" role="tab" aria-selected={tab === 'grammar'} onClick={() => selectTab('grammar')} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${tab === 'grammar' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Grammar</button>
        <button type="button" role="tab" aria-selected={tab === 'vocabulary'} onClick={() => selectTab('vocabulary')} className={`min-h-11 rounded-lg px-4 py-2.5 text-sm font-bold ${tab === 'vocabulary' ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>Vocabulary</button>
      </div>
      </CollapsibleOptionPanel>
    </PageFrame>
    <div className="grammar-vocabulary-embedded">{tab === 'grammar' ? <GrammarPracticePage /> : <VocabularyBuilderPage />}</div>
  </div>
}

export default GrammarVocabularyPage
