import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { EmptyState, Field, LoadingState, PageFrame, PageHeader, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { PdfCoverThumbnail } from '../components/PdfCoverThumbnail'
import { deleteLibraryBook, getLibraryBooks, uploadLibraryBook } from '../services/api'
import type { LibraryBook } from '../types/api'

export function LibraryPage() {
  const navigate = useNavigate()
  const [books, setBooks] = useState<LibraryBook[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showUpload, setShowUpload] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('Student upload')
  const [rightsConfirmed, setRightsConfirmed] = useState(false)

  async function load() {
    setLoading(true); setError('')
    try { setBooks(await getLibraryBooks({ query: query.trim(), category: category === 'all' ? undefined : category })) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to load the library') } finally { setLoading(false) }
  }

  useEffect(() => { const timer = window.setTimeout(() => void load(), 220); return () => window.clearTimeout(timer) }, [query, category])

  const categories = useMemo(() => ['all', ...new Set(books.filter((book) => book.is_shared).map((book) => book.category))], [books])
  const continueReading = books.filter((book) => book.progress?.reading_status === 'reading').slice(0, 4)
  const shared = books.filter((book) => book.is_shared)
  const uploads = books.filter((book) => !book.is_shared)

  async function upload(event: React.FormEvent) {
    event.preventDefault(); if (!file || !title.trim() || !rightsConfirmed) return
    setUploading(true); setError('')
    try { const book = await uploadLibraryBook(file, { title, author, category: 'Personal upload', description: 'Private student-uploaded PDF.', rights_confirmed: rightsConfirmed }); setShowUpload(false); setFile(null); setTitle(''); setRightsConfirmed(false); await load(); navigate(`/library/reader/${book.id}`) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Upload failed') } finally { setUploading(false) }
  }

  async function removeUpload(book: LibraryBook) {
    if (!window.confirm(`Remove “${book.title}” from your private library?`)) return
    try { await deleteLibraryBook(book.id); await load() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to remove upload') }
  }

  return <PageFrame maxWidth="max-w-[1500px]">
    <PageHeader eyebrow="Digital Library · reading room" title="Digital Library" description="Open an original learning booklet or your own rights-cleared PDF. Your page position, notes, and private uploads stay protected by your account." actions={<PrimaryButton type="button" onClick={() => setShowUpload((value) => !value)}>{showUpload ? 'Close upload' : 'Add your own PDF'}</PrimaryButton>} />
    {error && <div className="mt-6"><StatusMessage tone="error">{error}</StatusMessage></div>}
    {showUpload && <Panel className="mt-6 border-teal-200 bg-teal-50 p-6"><form onSubmit={(event) => void upload(event)} className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end"><Field label="PDF file" htmlFor="library-file" hint="Private by default. PDF signature, size, structure, and password protection are checked."><input id="library-file" type="file" accept="application/pdf,.pdf" onChange={(event) => { const next = event.target.files?.[0] ?? null; setFile(next); if (next && !title) setTitle(next.name.replace(/\.pdf$/i, '')) }} className="block min-h-11 w-full rounded-lg border border-teal-200 bg-white px-3 py-2.5 text-sm" /></Field><Field label="Title" htmlFor="library-title"><input id="library-title" value={title} onChange={(event) => setTitle(event.target.value)} className="min-h-11 w-full rounded-lg border border-teal-200 bg-white px-3 px-3 text-sm" /></Field><PrimaryButton type="submit" disabled={!file || !title.trim() || !rightsConfirmed || uploading}>{uploading ? 'Uploading…' : 'Upload privately'}</PrimaryButton><label className="md:col-span-3 flex items-start gap-2 text-sm font-semibold text-teal-950"><input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-1" /> I confirm I have the right to store this PDF in my private library.</label></form></Panel>}
    <div className="mt-8 grid gap-3 sm:grid-cols-3"><Panel className="p-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-muted)]">Available booklets</p><p className="mt-2 text-3xl font-extrabold">{shared.length}</p></Panel><Panel className="p-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-muted)]">Continue reading</p><p className="mt-2 text-3xl font-extrabold">{continueReading.length}</p></Panel><Panel className="p-4"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-muted)]">Private uploads</p><p className="mt-2 text-3xl font-extrabold">{uploads.length}</p></Panel></div>
    {continueReading.length > 0 && <section className="library-continue-section mt-8"><div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Continue reading</p><h2 className="mt-2 text-2xl font-extrabold">Return to your open pages.</h2></div><span className="text-sm text-[var(--shell-muted)]">Position is based on explicit page visits.</span></div><div className="library-book-grid mt-4">{continueReading.map((book) => <BookCard key={book.id} book={book} onOpen={() => window.location.assign(`/library/reader/${book.id}`)} />)}</div></section>}
    <section className="library-directory mt-10"><div className="flex flex-col gap-4 border-b border-[var(--shell-line)] pb-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Directory</p><h2 className="mt-2 text-2xl font-extrabold">Choose a source and open the page.</h2></div><div className="flex flex-wrap gap-2"><label className="sr-only" htmlFor="library-search">Search library</label><input id="library-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or author" className="min-h-11 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" />{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`min-h-11 rounded-lg px-3 text-sm font-bold capitalize ${category === item ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)]'}`}>{item}</button>)}</div></div>{loading ? <div className="mt-6"><LoadingState label="Opening the library index…" /></div> : books.length === 0 ? <div className="mt-6"><EmptyState title="No books match this search" description="Try another title or category, or upload a PDF for your private reading room." /></div> : <div className="library-book-grid mt-6">{books.map((book) => <BookCard key={book.id} book={book} onOpen={() => window.location.assign(`/library/reader/${book.id}`)} onRemove={!book.is_shared ? () => void removeUpload(book) : undefined} />)}</div>}</section>
  </PageFrame>
}

function BookCard({ book, onOpen, onRemove }: { book: LibraryBook; onOpen: () => void; onRemove?: () => void }) {
  const progress = book.progress?.progress_percent ?? 0
  return <article className="library-book-card flex flex-col rounded-2xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-3 transition hover:-translate-y-0.5 hover:shadow-[0_16px_35px_rgba(15,23,42,0.08)]"><PdfCoverThumbnail bookId={book.id} title={book.title} category={book.category} /><div className="mt-3 flex-1"><h3 className="text-base font-extrabold leading-tight">{book.title}</h3><p className="mt-1 text-xs text-[var(--shell-muted)]">{book.author}</p><p className="mt-2 text-[11px] leading-4 text-[var(--shell-muted)]">{book.page_count} pages · {book.is_shared ? 'Original IELTS-Coach booklet' : 'Private upload'}</p>{progress > 0 && <div className="mt-2"><div className="h-1.5 rounded-full bg-[var(--shell-line)]"><div className="h-full rounded-full bg-[var(--shell-action)]" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-[11px] text-[var(--shell-muted)]">{progress}% read · last page {book.progress?.last_page}</p></div>}</div><div className="mt-3 flex gap-2"><PrimaryButton type="button" className="flex-1" onClick={onOpen}>{book.progress?.reading_status === 'reading' ? 'Continue reading' : 'Read now'}</PrimaryButton>{book.progress?.reading_status === 'reading' && <SecondaryButton type="button" onClick={() => window.location.assign(`/library/reader/${book.id}?page=1`)}>Start over</SecondaryButton>}{onRemove && <SecondaryButton type="button" onClick={onRemove} aria-label={`Remove ${book.title}`}>Remove</SecondaryButton>}</div><p className="mt-2 text-[10px] leading-4 text-[var(--shell-muted)]">{book.license}</p></article>
}

export default LibraryPage
