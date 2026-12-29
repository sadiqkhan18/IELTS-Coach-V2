import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { PdfPageCanvas } from '../components/PdfPageCanvas'
import pdfjsLib from '../components/pdfjs'
import { EmptyState, Field, LoadingState, PageFrame, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { assistLibraryText, createLibraryBookmark, createLibraryHighlight, createLibraryNote, deleteLibraryBookmark, fetchLibraryPdf, getLibraryBook, lookupVocabulary, saveLibraryWord, updateLibraryProgress } from '../services/api'
import type { LibraryDetail, LibraryHighlight } from '../types/api'

type ReaderOutline = { title: string; dest: string | unknown[] | null; items?: ReaderOutline[] }
type ReaderMode = 'single' | 'continuous' | 'book'

const READER_MODES: Array<{ id: ReaderMode; label: string; description: string }> = [
  { id: 'single', label: 'Single page', description: 'One page at a time' },
  { id: 'continuous', label: 'Continuous', description: 'A small lazy page window' },
  { id: 'book', label: 'Two-page book', description: 'Adjacent pages on wide screens' },
]

export function LibraryReaderPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const navigate = useNavigate()
  const [book, setBook] = useState<LibraryDetail | null>(null)
  const [pdf, setPdf] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [pageInput, setPageInput] = useState('1')
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [selectionText, setSelectionText] = useState('')
  const [dictionaryResult, setDictionaryResult] = useState<Awaited<ReturnType<typeof lookupVocabulary>> | null>(null)
  const [dictionaryMessage, setDictionaryMessage] = useState('')
  const [assistant, setAssistant] = useState<{ content: string; provider: string } | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const [bookmarkName, setBookmarkName] = useState('')
  const [highlightColor, setHighlightColor] = useState('amber')
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [readingStatus, setReadingStatus] = useState<'not_started' | 'reading' | 'completed'>('reading')
  const [outline, setOutline] = useState<ReaderOutline[]>([])
  const [currentChapter, setCurrentChapter] = useState('Document')
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMessage, setSearchMessage] = useState('')
  const [searchResults, setSearchResults] = useState<number[]>([])
  const [searchIndex, setSearchIndex] = useState(0)
  const [readerMode, setReaderMode] = useState<ReaderMode>('single')
  const [visitedPages, setVisitedPages] = useState<number[]>([])
  const [lastSavedPage, setLastSavedPage] = useState(1)
  const [sequence, setSequence] = useState(0)
  const [readerFocus, setReaderFocus] = useState(false)
  const [readerSidebarOpen, setReaderSidebarOpen] = useState(true)
  const [readerContextOpen, setReaderContextOpen] = useState(false)
  const readerRef = useRef<HTMLDivElement | null>(null)
  const firstLoad = useRef(true)
  const sequenceRef = useRef(0)

  useEffect(() => {
    const shell = document.querySelector('.approved-app')
    shell?.classList.toggle('reader-focus', readerFocus)
    return () => { shell?.classList.remove('reader-focus') }
  }, [readerFocus])
  useEffect(() => {
    const pageRoot = document.querySelector('.library-reader-page')
    pageRoot?.classList.toggle('reader-sidebar-collapsed', !readerSidebarOpen)
    pageRoot?.classList.toggle('reader-context-open', readerContextOpen)
  }, [readerSidebarOpen, readerContextOpen])

  useEffect(() => {
    if (!bookId) return undefined
    const controller = new AbortController()
    let loaded: pdfjsLib.PDFDocumentProxy | null = null
    setLoading(true); setError(''); setBook(null); setPdf(null); setSearchResults([]); setSearchMessage('')
    Promise.all([getLibraryBook(Number(bookId)), fetchLibraryPdf(Number(bookId), controller.signal)])
      .then(async ([detail, blob]) => {
        loaded = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise
        const requestedPage = Number(new URLSearchParams(window.location.search).get('page'))
        const initialPage = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, loaded.numPages) : (detail.progress?.last_page ?? 1)
        const documentOutline = await loaded.getOutline()
        const storedMode = window.localStorage.getItem(`ielts-coach-reader-mode-${detail.id}`)
        const nextMode: ReaderMode = storedMode === 'continuous' || storedMode === 'book' ? storedMode : 'single'
        const savedPages = detail.progress?.pages_visited ?? []
        setBook(detail); setPdf(loaded); setPage(initialPage); setPageInput(String(initialPage)); setZoom((detail.progress?.zoom_percent ?? 100) / 100); setReadingStatus((detail.progress?.reading_status as typeof readingStatus) || 'reading'); setOutline(Array.isArray(documentOutline) ? documentOutline as ReaderOutline[] : []); setCurrentChapter(Array.isArray(documentOutline) && documentOutline.length ? String((documentOutline[0] as ReaderOutline).title) : 'Document'); setReaderMode(nextMode); setVisitedPages(savedPages); setLastSavedPage(detail.progress?.last_page ?? initialPage); setSequence(0); sequenceRef.current = 0; firstLoad.current = false
      })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to open this book') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); if (loaded) void loaded.cleanup() }
  }, [bookId])

  useEffect(() => {
    if (!book || !pdf || firstLoad.current) return undefined
    const timer = window.setTimeout(() => {
      const nextSequence = sequenceRef.current + 1
      sequenceRef.current = nextSequence
      setSequence(nextSequence)
      void updateLibraryProgress(book.id, { page_number: page, zoom_percent: Math.round(zoom * 100), reading_status: readingStatus, client_sequence: nextSequence, last_position: { mode: readerMode, chapter: currentChapter } }).catch(() => undefined)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [book, pdf, page, zoom, readingStatus, readerMode, currentChapter])

  useEffect(() => {
    if (!book) return
    try { window.localStorage.setItem(`ielts-coach-reader-mode-${book.id}`, readerMode) } catch { /* optional browser storage */ }
  }, [book, readerMode])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === 'ArrowRight' || event.key === 'PageDown') goToPage(page + 1)
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') goToPage(page - 1)
      if (event.key === 'Home') goToPage(1)
      if (event.key === 'End' && pdf) goToPage(pdf.numPages)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pdf, page])

  function goToPage(value: number) { const next = Math.min(Math.max(1, Number.isFinite(value) ? value : 1), pdf?.numPages ?? value); setPage(next); setPageInput(String(next)); setSelectionText(''); setVisitedPages((current) => current.includes(next) ? current : [...current, next].sort((a, b) => a - b)); if (bookId) { const url = new URL(window.location.href); url.searchParams.set('page', String(next)); window.history.replaceState({}, '', url) } }
  function changeZoom(amount: number) { setZoom((current) => Math.min(2.5, Math.max(0.6, Number((current + amount).toFixed(2))))) }
  async function fitWidth() {
    if (!pdf || !readerRef.current) return
    const currentPage = await pdf.getPage(page)
    const baseViewport = currentPage.getViewport({ scale: 1, rotation })
    const availableWidth = Math.max(280, readerRef.current.clientWidth - 64)
    setZoom(Math.min(2.5, Math.max(0.6, Number((availableWidth / baseViewport.width).toFixed(2)))))
  }
  async function fitPage() {
    if (!pdf || !readerRef.current) return
    const currentPage = await pdf.getPage(page)
    const baseViewport = currentPage.getViewport({ scale: 1, rotation })
    const availableWidth = Math.max(280, readerRef.current.clientWidth - 64)
    const availableHeight = Math.max(360, readerRef.current.clientHeight - 132)
    setZoom(Math.min(2.5, Math.max(0.6, Number(Math.min(availableWidth / baseViewport.width, availableHeight / baseViewport.height).toFixed(2)))))
  }
  function handleSelection(text: string, selectedPage = page) { if (selectedPage !== page) goToPage(selectedPage); setSelectionText(text.slice(0, 4_000)); setDictionaryResult(null); setDictionaryMessage(''); setAssistant(null) }
  function speak(text: string) { if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(text)) } }

  async function findMeaning() {
    const word = selectionText.trim().split(/\s+/).slice(0, 4).join(' ')
    if (!word) return
    setWorking(true); setDictionaryMessage('')
    try { setDictionaryResult(await lookupVocabulary(word)) } catch (cause) { setDictionaryResult(null); setDictionaryMessage(cause instanceof Error ? cause.message : 'No reviewed local dictionary entry for this selection') } finally { setWorking(false) }
  }

  async function saveWord() {
    if (!book || !selectionText) return
    setWorking(true)
    try { await saveLibraryWord(book.id, page, selectionText.split(/\s+/).slice(0, 4).join(' '), selectionText); setNotice('Saved to the existing Vocabulary notebook with this book and page context.'); setSelectionText('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save this word') } finally { setWorking(false) }
  }

  async function highlight() {
    if (!book || !selectionText) return
    setWorking(true)
    try { const item = await createLibraryHighlight(book.id, { page_number: page, selected_text: selectionText, color: highlightColor }); setBook((current) => current ? { ...current, highlights: [...current.highlights, item] } : current); setNotice('Highlight saved to this book.'); setSelectionText('') } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save highlight') } finally { setWorking(false) }
  }

  async function saveNote() {
    if (!book || !noteInput.trim()) return
    setWorking(true)
    try { const item = await createLibraryNote(book.id, page, noteInput); setBook((current) => current ? { ...current, notes: [item, ...current.notes] } : current); setNoteInput(''); setNotice('Page note saved.'); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save note') } finally { setWorking(false) }
  }

  async function bookmark() {
    if (!book) return
    setWorking(true)
    try { const item = await createLibraryBookmark(book.id, page, bookmarkName || `Page ${page}`); setBook((current) => current ? { ...current, bookmarks: [...current.bookmarks, item] } : current); setBookmarkName(''); setNotice(`Bookmark saved for page ${page}.`) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save bookmark') } finally { setWorking(false) }
  }

  async function removeBookmark(id: number) {
    try { await deleteLibraryBookmark(id); setBook((current) => current ? { ...current, bookmarks: current.bookmarks.filter((item) => item.id !== id) } : current) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to remove bookmark') }
  }

  async function askTutor(action: string) {
    if (!book || !selectionText) return
    setWorking(true)
    try { const result = await assistLibraryText(book.id, page, action, selectionText); setAssistant({ content: result.content, provider: result.provider }) } catch (cause) { setError(cause instanceof Error ? cause.message : 'Reading assistant failed') } finally { setWorking(false) }
  }

  async function openOutline(item: ReaderOutline) {
    if (!pdf || !item.dest) return
    try {
      const destination = typeof item.dest === 'string' ? await pdf.getDestination(item.dest) : item.dest
      if (Array.isArray(destination) && destination[0]) { setCurrentChapter(item.title); goToPage((await pdf.getPageIndex(destination[0] as never)) + 1) }
    } catch { setError('This table-of-contents link is not available in the PDF.') }
  }

  async function searchBook() {
    if (!pdf || !searchQuery.trim()) return
    setWorking(true); setSearchMessage('Searching the text layer…'); setSearchResults([]); setSearchIndex(0)
    try {
      const query = searchQuery.trim().toLocaleLowerCase()
      const matches: number[] = []
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const content = await (await pdf.getPage(pageNumber)).getTextContent()
        if (content.items.some((item) => 'str' in item && item.str.toLocaleLowerCase().includes(query))) matches.push(pageNumber)
      }
      setSearchResults(matches)
      if (matches.length) { goToPage(matches[0]); setSearchMessage(`Found ${matches.length} page${matches.length === 1 ? '' : 's'} · opened page ${matches[0]}.`) }
      else setSearchMessage('No matching text was found in this PDF.')
    } catch { setSearchMessage('Search is unavailable for this PDF.') } finally { setWorking(false) }
  }

  function moveSearch(offset: number) {
    if (!searchResults.length) return
    const nextIndex = (searchIndex + offset + searchResults.length) % searchResults.length
    setSearchIndex(nextIndex); goToPage(searchResults[nextIndex]); setSearchMessage(`Match ${nextIndex + 1} of ${searchResults.length} · page ${searchResults[nextIndex]}.`)
  }

  function restoreLastPosition() { goToPage(lastSavedPage); setNotice(`Restored the saved reading position at page ${lastSavedPage}.`) }

  if (loading) return <PageFrame><LoadingState label="Preparing the private reading room…" /></PageFrame>
  if (!book || !pdf) return <PageFrame><EmptyState title="This book could not be opened" description={error || 'The PDF is unavailable or is not a supported document.'} /></PageFrame>

  const pageHighlights = book.highlights.filter((item) => item.page_number === page)
  const visiblePages = readerMode === 'single' ? [page] : readerMode === 'book' ? [page % 2 === 0 ? page - 1 : page, page % 2 === 0 ? page : page + 1].filter((item) => item >= 1 && item <= pdf.numPages) : [page, page + 1, page + 2].filter((item) => item <= pdf.numPages)
  const progressPercent = Math.min(100, Math.round((new Set([...visitedPages, page]).size / pdf.numPages) * 1000) / 10)
  return <PageFrame maxWidth="max-w-[1800px]" className="library-reader-page">
    <div className="reader-toolbar mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => navigate('/library')} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">← Back to Library</button><button type="button" onClick={() => setReaderSidebarOpen((value) => !value)} aria-expanded={readerSidebarOpen} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerSidebarOpen ? 'Hide book map' : 'Show book map'}</button><button type="button" onClick={() => setReaderContextOpen((value) => !value)} aria-expanded={readerContextOpen} className="reader-context-toggle min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerContextOpen ? 'Hide notes' : 'Show notes'}</button></div><div className="flex flex-wrap gap-2"><button type="button" onClick={restoreLastPosition} disabled={lastSavedPage === page} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Restore position</button><button type="button" onClick={() => void fitPage()} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Fit page</button><button type="button" onClick={() => void fitWidth()} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Fit width</button><button type="button" onClick={() => setReaderFocus((value) => !value)} aria-pressed={readerFocus} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerFocus ? 'Exit reading focus' : 'Reading focus'}</button></div></div>
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--shell-line)] pb-5"><div className="min-w-0"><h1 className="truncate text-2xl font-extrabold tracking-[-0.04em]">{book.title}</h1><p className="mt-1 text-sm text-[var(--shell-muted)]">{book.author} · {currentChapter} · {book.license}</p></div><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Previous</button><label className="flex min-h-10 items-center gap-2 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold"><span className="sr-only">Current page</span><input aria-label="Current page" value={pageInput} onChange={(event) => setPageInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') goToPage(Number(pageInput)) }} onBlur={() => goToPage(Number(pageInput))} className="w-10 bg-transparent text-center outline-none" /> / {pdf.numPages}</label><button type="button" onClick={() => goToPage(page + 1)} disabled={page >= pdf.numPages} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Next</button><button type="button" onClick={() => changeZoom(-0.1)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold" aria-label="Zoom out">−</button><span className="text-xs font-bold text-[var(--shell-muted)]">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => changeZoom(0.1)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold" aria-label="Zoom in">+</button><button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Rotate</button><button type="button" onClick={() => readerRef.current?.requestFullscreen?.()} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Full screen</button></div></div>
    <div className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><Field label="Search inside this book" htmlFor="library-search-text"><input id="library-search-text" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void searchBook() }} placeholder="Find a word or phrase" className="min-h-10 w-64 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></Field><PrimaryButton type="button" disabled={!searchQuery.trim() || working} onClick={() => void searchBook()}>Search PDF</PrimaryButton>{searchResults.length > 0 && <><SecondaryButton type="button" onClick={() => moveSearch(-1)}>Previous match</SecondaryButton><SecondaryButton type="button" onClick={() => moveSearch(1)}>Next match</SecondaryButton></>}{searchMessage && <p className="pb-2 text-sm text-[var(--shell-muted)]" role="status">{searchMessage}</p>}</div>
    {error && <div className="mt-5"><StatusMessage tone="error">{error}</StatusMessage></div>}{notice && <div className="mt-5"><StatusMessage tone="success">{notice}</StatusMessage></div>}
    <div className="reader-mode-bar mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-3" aria-label="Reader modes"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-action)]">Reading mode</p><p className="mt-1 text-xs text-[var(--shell-muted)]">{READER_MODES.find((item) => item.id === readerMode)?.description}</p></div><div className="flex flex-wrap gap-2">{READER_MODES.map((mode) => <button key={mode.id} type="button" aria-pressed={readerMode === mode.id} onClick={() => setReaderMode(mode.id)} className={`min-h-9 rounded-lg px-3 text-xs font-bold ${readerMode === mode.id ? 'bg-[var(--shell-ink)] text-white' : 'border border-[var(--shell-line)] text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}>{mode.label}</button>)}</div><div className="reader-progress-wrap flex min-w-40 items-center gap-2"><progress className="reader-progress" max="100" value={progressPercent} aria-label={`Reading progress ${progressPercent}%`} /><span className="text-xs font-bold text-[var(--shell-muted)]">{progressPercent}% visited</span></div></div>
    <div className="mt-6 grid gap-5 xl:grid-cols-[15rem_minmax(0,1fr)_19rem]">
      <Panel className="order-2 p-4 xl:order-1"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Book map</p><p className="mt-2 text-sm text-[var(--shell-muted)]">{pdf.numPages} pages · {book.page_count} recorded · {currentChapter}</p><div className="reader-thumbnail mt-4 rounded-lg border border-[var(--shell-line)] bg-slate-200 p-2"><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Current thumbnail · p.{page}</p><PdfPageCanvas pdf={pdf} pageNumber={page} zoom={0.14} rotation={0} onSelection={() => undefined} /></div>{outline.length > 0 && <div className="mt-5 border-b border-[var(--shell-line)] pb-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Contents</p><div className="mt-2 max-h-48 space-y-1 overflow-auto">{outline.slice(0, 40).map((item, index) => <button key={`${item.title}-${index}`} type="button" onClick={() => void openOutline(item)} aria-current={currentChapter === item.title ? 'location' : undefined} className={`block w-full rounded px-2 py-1 text-left text-xs font-semibold ${currentChapter === item.title ? 'bg-[var(--shell-hover)] text-[var(--shell-ink)]' : 'text-[var(--shell-action)] hover:bg-[var(--shell-hover)]'}`}>{item.title}</button>)}</div></div>}<div className="mt-5 space-y-2">{Array.from({ length: pdf.numPages }, (_, index) => index + 1).map((item) => <button key={item} type="button" onClick={() => goToPage(item)} aria-current={page === item ? 'page' : undefined} className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-bold ${page === item ? 'bg-[var(--shell-ink)] text-white' : 'text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><span>Page {item}</span>{book.bookmarks.some((bookmark) => bookmark.page_number === item) && <span aria-label="Bookmarked">●</span>}</button>)}</div><div className="mt-6 border-t border-[var(--shell-line)] pt-5"><Field label="Bookmark this page" htmlFor="bookmark-name"><input id="bookmark-name" value={bookmarkName} onChange={(event) => setBookmarkName(event.target.value)} placeholder={`Page ${page}`} className="min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></Field><PrimaryButton type="button" className="mt-3 w-full" disabled={working} onClick={() => void bookmark()}>Bookmark page</PrimaryButton></div><div className="mt-6"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Saved bookmarks</p><div className="mt-2 space-y-1">{book.bookmarks.map((item) => <div key={item.id} className="flex items-center gap-2 text-xs"><button type="button" onClick={() => goToPage(item.page_number)} className="flex-1 text-left font-semibold text-[var(--shell-action)]">{item.name} · p.{item.page_number}</button><button type="button" onClick={() => void removeBookmark(item.id)} aria-label={`Remove ${item.name}`} className="text-rose-700">×</button></div>)}</div></div></Panel>
      <section ref={readerRef} className={`reader-canvas reader-mode-${readerMode} order-1 min-w-0 overflow-auto rounded-2xl border border-[var(--shell-line)] bg-slate-200 p-4 sm:p-8 xl:order-2`}><div className="reader-pages flex min-h-[42rem] justify-center gap-5">{visiblePages.map((pageNumber) => <div className="reader-page-frame" key={pageNumber}><PdfPageCanvas pdf={pdf} pageNumber={pageNumber} zoom={zoom} rotation={rotation} onSelection={(text) => handleSelection(text, pageNumber)} /></div>)}</div><div className="reader-bottom-controls mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 pt-4 text-xs text-slate-600"><span>Pages {visiblePages[0]}–{visiblePages[visiblePages.length - 1]} · selectable text is available when the PDF includes a text layer.</span><div className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1} className="font-bold text-[var(--shell-action)]">Previous page</button><button type="button" onClick={() => goToPage(page + 1)} disabled={page >= pdf.numPages} className="font-bold text-[var(--shell-action)]">Next page</button><button type="button" onClick={() => setReadingStatus(readingStatus === 'completed' ? 'reading' : 'completed')} className="font-bold text-[var(--shell-action)]">{readingStatus === 'completed' ? 'Reopen reading status' : 'Mark book completed'}</button></div></div></section>
      <Panel className="order-3 p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Reading desk</p><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">Page {page} · {book.progress?.progress_percent ?? 0}% explicit page coverage</p>{selectionText ? <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-800">Selected text</p><p className="mt-2 max-h-28 overflow-auto text-sm leading-6 text-teal-950">“{selectionText}”</p><div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" disabled={working} onClick={() => void findMeaning()}>Meaning</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => speak(selectionText)}>Listen</SecondaryButton><PrimaryButton type="button" disabled={working} onClick={() => void saveWord()}>Save to vocabulary</PrimaryButton><SecondaryButton type="button" disabled={working} onClick={() => void askTutor('Explain this selected text in simple English')}>Ask Tutor</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => void highlight()}>Highlight</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => void askTutor('Translate this selected text into Urdu')}>Urdu help</SecondaryButton><button type="button" onClick={() => navigate('/reading/drill', { state: { referenceText: selectionText, bookId: book.id, page } })} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-xs font-bold">Practise Reading Aloud</button></div><div className="mt-3"><label className="text-xs font-bold text-teal-900" htmlFor="highlight-color">Highlight color</label><select id="highlight-color" value={highlightColor} onChange={(event) => setHighlightColor(event.target.value)} className="ml-2 rounded border border-teal-200 bg-white px-2 py-1 text-xs"><option value="amber">Amber</option><option value="teal">Teal</option><option value="sky">Sky</option><option value="rose">Rose</option></select></div></div> : <p className="mt-5 rounded-xl border border-dashed border-[var(--shell-line)] p-4 text-sm leading-6 text-[var(--shell-muted)]">Select a word or short phrase in the page to open dictionary, vocabulary, Tutor, highlight, and read-aloud actions.</p>}{dictionaryResult && <div className="mt-4 rounded-xl border border-[var(--shell-line)] p-4"><p className="font-extrabold">{dictionaryResult.word}</p><p className="mt-2 text-sm leading-6">{dictionaryResult.definition}</p><p dir="rtl" lang="ur" className="mt-2 text-right text-sm">{dictionaryResult.urdu_meaning}</p></div>}{dictionaryMessage && <p className="mt-3 text-xs leading-5 text-[var(--shell-muted)]">{dictionaryMessage} You can still save a selected phrase with its book context.</p>}{assistant && <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4"><p className="text-xs font-bold uppercase text-indigo-800">Tutor response · {assistant.provider}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-indigo-950">{assistant.content}</p></div>}<div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Page note</p><textarea value={noteInput} onChange={(event) => setNoteInput(event.target.value)} placeholder="Write a private note about this page" className="mt-2 min-h-24 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-2 text-sm" /><PrimaryButton type="button" className="mt-2 w-full" disabled={!noteInput.trim() || working} onClick={() => void saveNote()}>Save note</PrimaryButton></div>{pageHighlights.length > 0 && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Highlights on this page</p>{pageHighlights.map((item: LibraryHighlight) => <p key={item.id} className="mt-2 border-l-4 border-amber-400 pl-3 text-sm leading-6">{item.selected_text}</p>)}</div>}{book.notes.length > 0 && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Recent notes</p>{book.notes.slice(0, 4).map((item) => <p key={item.id} className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">p.{item.page_number} · {item.content}</p>)}</div>}</Panel>
    </div>
  </PageFrame>
}

export default LibraryReaderPage
