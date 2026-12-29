import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { EmptyState, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { CollapsibleOptionPanel } from '../components/CollapsibleOptionPanel'
import { PdfCoverThumbnail } from '../components/PdfCoverThumbnail'
import { deleteLibraryBook, getLibraryBooks, uploadLibraryBook } from '../services/api'
import type { LibraryBook } from '../types/api'

const categoryFilters = ['all', 'academic', 'general', 'grammar', 'vocabulary', 'reading', 'writing', 'speaking', 'listening', 'pronunciation', 'saved'] as const
const subjectOptions = ['Academic', 'General', 'Grammar', 'Vocabulary', 'Reading', 'Writing', 'Speaking', 'Listening', 'Pronunciation']
const ieltsOptions = ['Not specified', 'Academic IELTS', 'General Training IELTS']

export function LibraryExactRestoredPage() {
  const navigate = useNavigate()
  const [books, setBooks] = useState<LibraryBook[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<(typeof categoryFilters)[number]>('all')
  const [subject, setSubject] = useState('Grammar')
  const [ieltsType, setIeltsType] = useState('Not specified')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('Student upload')
  const [rightsConfirmed, setRightsConfirmed] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setBooks(await getLibraryBooks({ query: query.trim() }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load the library')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 220)
    return () => window.clearTimeout(timer)
  }, [query])

  const visibleBooks = useMemo(() => {
    if (category === 'all') return books
    if (category === 'saved') return books.filter((book) => book.progress?.reading_status === 'reading')
    return books.filter((book) => (`${book.category} ${book.title} ${book.author} ${book.description}`).toLowerCase().includes(category))
  }, [books, category])

  const continueReading = books.filter((book) => book.progress?.reading_status === 'reading').slice(0, 6)
  const sharedCount = visibleBooks.filter((book) => book.is_shared).length
  const privateCount = visibleBooks.filter((book) => !book.is_shared).length
  const fullLengthBooks = visibleBooks.filter((book) => book.page_count >= 100)
  const originalBooklets = visibleBooks.filter((book) => book.page_count < 100)

  async function upload(event: React.FormEvent) {
    event.preventDefault()
    if (!file || !title.trim() || !rightsConfirmed) return
    setUploading(true)
    setError('')
    try {
      const categoryLabel = ieltsType === 'Not specified' ? subject : `${subject} · ${ieltsType}`
      const book = await uploadLibraryBook(file, {
        title: title.trim(),
        author: author.trim() || 'Student upload',
        category: categoryLabel,
        description: `Private ${subject.toLowerCase()} PDF${ieltsType === 'Not specified' ? '' : ` for ${ieltsType}`}.`,
        rights_confirmed: rightsConfirmed,
      })
      setFile(null)
      setTitle('')
      setAuthor('Student upload')
      setRightsConfirmed(false)
      await load()
      navigate('/library/reader/' + book.id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  async function removeUpload(book: LibraryBook) {
    if (!window.confirm(`Remove "${book.title}" from your private library?`)) return
    try {
      await deleteLibraryBook(book.id)
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove upload')
    }
  }

  function openBook(book: LibraryBook, startOver = false) {
    const page = startOver ? '?page=1' : book.progress?.last_page && book.progress.last_page > 1 ? `?page=${book.progress.last_page}` : ''
    window.location.assign('/library/reader/' + book.id + page)
  }

  return (
    <PageFrame maxWidth="max-w-[1100px]" className="library-exact-page">
      <PageHeader className="library-exact-header" eyebrow="Reading room" title="Digital Library" description="Browse the IELTS-Coach collection or add a rights-cleared PDF to your private account library." />
      {error && <div className="mt-5"><StatusMessage tone="error">{error}</StatusMessage></div>}

      <div className="library-compact-search mt-3"><label className="sr-only" htmlFor="library-search-compact">Search library</label><input id="library-search-compact" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author, or category" className="min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></div>
      <CollapsibleOptionPanel title="Library filters" summary={category === 'all' ? 'All books' : category} defaultOpen={false} className="library-compact-filters">
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Library filters">{categoryFilters.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`rounded-lg px-2 py-2 text-xs font-bold ${category === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{item.charAt(0).toUpperCase() + item.slice(1)}</button>)}</div>
      </CollapsibleOptionPanel>

      <Panel className="library-filter-card mt-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="sr-only" htmlFor="library-search">Search library</label>
          <input id="library-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author, or category" className="library-search-input min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm lg:max-w-xs" />
          <div className="library-filter-buttons flex flex-wrap gap-2" aria-label="Library filters">
            {categoryFilters.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`min-h-9 rounded-lg px-3 py-2 text-xs font-bold ${category === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{item.charAt(0).toUpperCase() + item.slice(1)}</button>)}
          </div>
        </div>
      </Panel>

      <Panel className="library-upload-card mt-4 p-4 sm:p-5">
        <button type="button" className="flex w-full items-center justify-between gap-3 border-0 bg-transparent p-0 text-left" aria-expanded={uploadOpen} onClick={() => setUploadOpen((value) => !value)}><span><span className="block text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Add your own PDF</span><span className="mt-1 block text-sm font-bold text-[var(--shell-ink)]">{uploadOpen ? 'Keep a rights-cleared booklet in your account.' : 'Add a private, rights-cleared PDF'}</span></span><span aria-hidden="true" className="text-lg text-[var(--shell-action)]">{uploadOpen ? '⌃' : '⌄'}</span></button>
        {uploadOpen && <>
        <div className="library-upload-intro">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Add your own PDF</p>
          <h2 className="mt-1 text-lg font-bold text-[var(--shell-ink)]">Keep a rights-cleared booklet in your account.</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--shell-muted)]">Your PDF is uploaded to the authenticated library, checked by the backend, and linked to your account. It is not a browser-only preview.</p>
        </div>
        <form onSubmit={(event) => void upload(event)} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_0.9fr_0.9fr_0.9fr_auto] xl:items-end">
          <label className="block text-xs font-bold text-[var(--shell-ink)]">PDF file<input id="library-file" type="file" accept="application/pdf,.pdf" onChange={(event) => { const next = event.target.files?.[0] ?? null; setFile(next); if (next && !title) setTitle(next.name.replace(/\.pdf$/i, '')) }} className="mt-1.5 block min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-2 py-2 text-xs" /></label>
          <label className="block text-xs font-bold text-[var(--shell-ink)]">Title<input id="library-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="PDF title" className="mt-1.5 min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></label>
          <label className="block text-xs font-bold text-[var(--shell-ink)]">Subject<select value={subject} onChange={(event) => setSubject(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm">{subjectOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label className="block text-xs font-bold text-[var(--shell-ink)]">IELTS type<select value={ieltsType} onChange={(event) => setIeltsType(event.target.value)} className="mt-1.5 min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm">{ieltsOptions.map((option) => <option key={option}>{option}</option>)}</select></label>
          <PrimaryButton type="submit" disabled={!file || !title.trim() || !rightsConfirmed || uploading} className="min-h-10 px-3 text-xs">{uploading ? 'Uploading...' : 'Choose PDF'}</PrimaryButton>
          <label className="flex items-start gap-2 text-xs font-semibold text-[var(--shell-muted)] sm:col-span-2 xl:col-span-5"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-0.5" /> I confirm I have the right to store this PDF in my private account library.</label>
        </form>
        </>}
      </Panel>

      <Panel className="library-recent-section mt-4 p-4"><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Recently opened</p><h2 className="mt-1 text-lg font-bold text-[var(--shell-ink)]">Continue reading</h2></div><span className="text-xs text-[var(--shell-muted)]">{continueReading.length} open {continueReading.length === 1 ? 'position' : 'positions'}</span></div>{continueReading.length > 0 ? <div className="library-recent-list mt-3">{continueReading.map((book) => <button key={book.id} type="button" className="library-recent-entry text-left" onClick={() => openBook(book)}><span className="library-recent-title">{book.title}</span><span className="library-recent-meta">{book.author || book.category} · page {book.progress?.last_page ?? 1} of {book.page_count} · {book.progress?.progress_percent ?? 0}%</span><span className="library-recent-action">Continue</span></button>)}</div> : <p className="mt-3 rounded-lg border border-dashed border-[var(--shell-line)] px-3 py-2 text-xs text-[var(--shell-muted)]">Open a booklet to keep its page position here.</p>}</Panel>

      <section className="library-full-books mt-5" aria-labelledby="library-full-books-heading"><div className="library-section-heading"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Complete collection</p><h2 id="library-full-books-heading" className="mt-1 text-xl font-bold text-[var(--shell-ink)]">Full-length books</h2></div><p className="text-right text-xs text-[var(--shell-muted)]">{fullLengthBooks.length} verified books</p></div>{loading ? <div className="mt-4"><LoadingState label="Checking full-length book metadata..." /></div> : fullLengthBooks.length ? <div className="library-exact-grid mt-4">{fullLengthBooks.map((book) => <BookCard key={book.id} book={book} onOpen={() => openBook(book)} onStartOver={book.progress?.reading_status === 'reading' ? () => openBook(book, true) : undefined} onRemove={!book.is_shared ? () => void removeUpload(book) : undefined} />)}</div> : <div className="mt-4"><EmptyState title="No authorized full-length books are installed" description="The current deployment contains the original IELTS-Coach learning booklets only. Add an owner-authorized complete PDF to the private library; no commercial or unlicensed book has been fabricated or downloaded." /></div>}</section>

      <section className="library-catalogue mt-5" aria-labelledby="library-catalogue-heading">
        <div className="flex items-end justify-between gap-3 border-b border-[var(--shell-line)] pb-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Catalogue</p><h2 id="library-catalogue-heading" className="mt-1 text-xl font-bold text-[var(--shell-ink)]">IELTS-Coach booklets</h2></div><p className="text-right text-xs text-[var(--shell-muted)]">{sharedCount} shared · {privateCount} private</p></div>
         {loading ? <div className="mt-4"><LoadingState label="Opening the library index..." /></div> : originalBooklets.length === 0 ? <div className="mt-4"><EmptyState title="No original booklets match this search" description="Try another title or category, or add a rights-cleared PDF above." /></div> : <div className="library-exact-grid mt-4">{originalBooklets.map((book) => <BookCard key={book.id} book={book} onOpen={() => openBook(book)} onStartOver={book.progress?.reading_status === 'reading' ? () => openBook(book, true) : undefined} onRemove={!book.is_shared ? () => void removeUpload(book) : undefined} />)}</div>}
      </section>
    </PageFrame>
  )
}

function BookCard({ book, onOpen, onStartOver, onRemove }: { book: LibraryBook; onOpen: () => void; onStartOver?: () => void; onRemove?: () => void }) {
  const progress = book.progress?.progress_percent ?? 0
  return <article className="library-exact-card rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-3"><div className="library-exact-cover"><PdfCoverThumbnail bookId={book.id} title={book.title} category={book.category} /></div><div className="mt-3"><h3 className="line-clamp-2 text-sm font-extrabold leading-tight text-[var(--shell-ink)]">{book.title}</h3><p className="mt-1 line-clamp-1 text-xs text-[var(--shell-muted)]">{book.author || 'IELTS-Coach'} · {book.category}</p><p className="mt-1 line-clamp-2 min-h-8 text-[11px] leading-4 text-[var(--shell-muted)]">{book.description}</p><p className="mt-2 text-[11px] font-semibold text-[var(--shell-muted)]">{book.page_count} pages</p>{progress > 0 && <div className="mt-2"><div className="h-1.5 rounded-full bg-[var(--shell-line)]"><div className="h-full rounded-full bg-[var(--shell-action)]" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-[10px] text-[var(--shell-muted)]">{progress}% read · page {book.progress?.last_page}</p></div>}</div><div className="mt-3 flex flex-wrap gap-2"><PrimaryButton type="button" className="min-h-9 flex-1 px-2 py-2 text-[11px]" onClick={onOpen}>{book.progress?.reading_status === 'reading' ? 'Continue' : 'Read now'}</PrimaryButton>{onStartOver && <SecondaryButton type="button" className="min-h-9 px-2 py-2 text-[11px]" onClick={onStartOver}>Restart</SecondaryButton>}{onRemove && <SecondaryButton type="button" className="min-h-9 px-2 py-2 text-[11px]" onClick={onRemove}>Remove</SecondaryButton>}</div></article>
}

export default LibraryExactRestoredPage
