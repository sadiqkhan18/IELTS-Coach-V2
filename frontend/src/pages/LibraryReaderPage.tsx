import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { PdfPageCanvas } from '../components/PdfPageCanvas'
import pdfjsLib from '../components/pdfjs'
import { EmptyState, Field, LoadingState, PageFrame, Panel, PrimaryButton, SecondaryButton, StatusMessage } from '../components/PagePrimitives'
import { assistLibraryText, createLibraryBookmark, createLibraryHighlight, createLibraryNote, deleteLibraryBookmark, fetchLibraryPdf, getLibraryBook, lookupVocabulary, saveLibraryWord, updateLibraryProgress } from '../services/api'
import type { LibraryDetail, LibraryHighlight } from '../types/api'

type ReaderOutline = { title: string; dest: string | unknown[] | null; items?: ReaderOutline[] }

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
  const [searchQuery, setSearchQuery] = useState('')
  const [searchMessage, setSearchMessage] = useState('')
  const [sequence, setSequence] = useState(0)
  const [readerFocus, setReaderFocus] = useState(false)
  const [readerSidebarOpen, setReaderSidebarOpen] = useState(true)
  const [readerContextOpen, setReaderContextOpen] = useState(false)
  const readerRef = useRef<HTMLDivElement | null>(null)
  const firstLoad = useRef(true)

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
    setLoading(true); setError(''); setBook(null); setPdf(null)
    Promise.all([getLibraryBook(Number(bookId)), fetchLibraryPdf(Number(bookId), controller.signal)])
      .then(async ([detail, blob]) => {
        loaded = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise
        const requestedPage = Number(new URLSearchParams(window.location.search).get('page'))
        const initialPage = Number.isInteger(requestedPage) && requestedPage > 0 ? Math.min(requestedPage, loaded.numPages) : (detail.progress?.last_page ?? 1)
        const documentOutline = await loaded.getOutline()
        setBook(detail); setPdf(loaded); setPage(initialPage); setPageInput(String(initialPage)); setZoom((detail.progress?.zoom_percent ?? 100) / 100); setReadingStatus((detail.progress?.reading_status as typeof readingStatus) || 'reading'); setOutline(Array.isArray(documentOutline) ? documentOutline as ReaderOutline[] : []); setSearchMessage(''); setSequence(0); firstLoad.current = false
      })
      .catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to open this book') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); if (loaded) void loaded.cleanup() }
  }, [bookId])

  useEffect(() => {
    if (!book || !pdf || firstLoad.current) return undefined
    const timer = window.setTimeout(() => {
      const nextSequence = sequence + 1
      setSequence(nextSequence)
      void updateLibraryProgress(book.id, { page_number: page, zoom_percent: Math.round(zoom * 100), reading_status: readingStatus, client_sequence: nextSequence }).catch(() => undefined)
    }, 450)
    return () => window.clearTimeout(timer)
  }, [book, pdf, page, zoom, readingStatus])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      if (event.key === 'ArrowRight') setPage((current) => Math.min(pdf?.numPages ?? current, current + 1))
      if (event.key === 'ArrowLeft') setPage((current) => Math.max(1, current - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pdf])

  function goToPage(value: number) { const next = Math.min(Math.max(1, value), pdf?.numPages ?? value); setPage(next); setPageInput(String(next)); setSelectionText('') }
  function changeZoom(amount: number) { setZoom((current) => Math.min(2.5, Math.max(0.6, Number((current + amount).toFixed(2))))) }
  async function fitWidth() {
    if (!pdf || !readerRef.current) return
    const currentPage = await pdf.getPage(page)
    const baseViewport = currentPage.getViewport({ scale: 1, rotation })
    const availableWidth = Math.max(280, readerRef.current.clientWidth - 64)
    setZoom(Math.min(2.5, Math.max(0.6, Number((availableWidth / baseViewport.width).toFixed(2)))))
  }
  function handleSelection(text: string) { setSelectionText(text.slice(0, 4_000)); setDictionaryResult(null); setDictionaryMessage(''); setAssistant(null) }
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
      if (Array.isArray(destination) && destination[0]) goToPage((await pdf.getPageIndex(destination[0] as never)) + 1)
    } catch { setError('This table-of-contents link is not available in the PDF.') }
  }

  async function searchBook() {
    if (!pdf || !searchQuery.trim()) return
    setWorking(true); setSearchMessage('Searching the text layer…')
    try {
      const query = searchQuery.trim().toLocaleLowerCase()
      const matches: number[] = []
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const content = await (await pdf.getPage(pageNumber)).getTextContent()
        if (content.items.some((item) => 'str' in item && item.str.toLocaleLowerCase().includes(query))) matches.push(pageNumber)
      }
      if (matches.length) { goToPage(matches[0]); setSearchMessage(`Found ${matches.length} page${matches.length === 1 ? '' : 's'} · opened page ${matches[0]}.`) }
      else setSearchMessage('No matching text was found in this PDF.')
    } catch { setSearchMessage('Search is unavailable for this PDF.') } finally { setWorking(false) }
  }

  if (loading) return <PageFrame><LoadingState label="Preparing the private reading room…" /></PageFrame>
  if (!book || !pdf) return <PageFrame><EmptyState title="This book could not be opened" description={error || 'The PDF is unavailable or is not a supported document.'} /></PageFrame>

  const pageHighlights = book.highlights.filter((item) => item.page_number === page)
  return <PageFrame maxWidth="max-w-[1800px]" className="library-reader-page">
    <div className="reader-toolbar mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setReaderSidebarOpen((value) => !value)} aria-expanded={readerSidebarOpen} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerSidebarOpen ? 'Hide book map' : 'Show book map'}</button><button type="button" onClick={() => setReaderContextOpen((value) => !value)} aria-expanded={readerContextOpen} className="reader-context-toggle min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerContextOpen ? 'Hide notes' : 'Show notes'}</button></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => void fitWidth()} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Fit width</button><button type="button" onClick={() => setReaderFocus((value) => !value)} aria-pressed={readerFocus} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">{readerFocus ? 'Exit reading focus' : 'Reading focus'}</button></div></div>
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--shell-line)] pb-5"><div className="min-w-0"><button type="button" onClick={() => navigate('/library')} className="text-sm font-bold text-[var(--shell-action)]">← Library</button><h1 className="mt-2 truncate text-2xl font-extrabold tracking-[-0.04em]">{book.title}</h1><p className="mt-1 text-sm text-[var(--shell-muted)]">{book.author} · {book.license}</p></div><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => goToPage(page - 1)} disabled={page <= 1} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Previous</button><label className="flex min-h-10 items-center gap-2 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold"><span className="sr-only">Current page</span><input aria-label="Current page" value={pageInput} onChange={(event) => setPageInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') goToPage(Number(pageInput)) }} onBlur={() => goToPage(Number(pageInput))} className="w-10 bg-transparent text-center outline-none" /> / {pdf.numPages}</label><button type="button" onClick={() => goToPage(page + 1)} disabled={page >= pdf.numPages} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Next</button><button type="button" onClick={() => changeZoom(-0.1)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold" aria-label="Zoom out">−</button><span className="text-xs font-bold text-[var(--shell-muted)]">{Math.round(zoom * 100)}%</span><button type="button" onClick={() => changeZoom(0.1)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold" aria-label="Zoom in">+</button><button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Rotate</button><button type="button" onClick={() => readerRef.current?.requestFullscreen?.()} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-sm font-bold">Full screen</button></div></div>
    <div className="mt-5 flex flex-wrap items-end gap-3 rounded-xl border border-[var(--shell-line)] bg-[var(--shell-surface)] p-4"><Field label="Search inside this book" htmlFor="library-search-text"><input id="library-search-text" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') void searchBook() }} placeholder="Find a word or phrase" className="min-h-10 w-64 rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></Field><PrimaryButton type="button" disabled={!searchQuery.trim() || working} onClick={() => void searchBook()}>Search PDF</PrimaryButton>{searchMessage && <p className="pb-2 text-sm text-[var(--shell-muted)]" role="status">{searchMessage}</p>}</div>
    {error && <div className="mt-5"><StatusMessage tone="error">{error}</StatusMessage></div>}{notice && <div className="mt-5"><StatusMessage tone="success">{notice}</StatusMessage></div>}
    <div className="mt-6 grid gap-5 xl:grid-cols-[15rem_minmax(0,1fr)_19rem]">
      <Panel className="order-2 p-4 xl:order-1"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Book map</p><p className="mt-2 text-sm text-[var(--shell-muted)]">{pdf.numPages} pages · {book.page_count} recorded</p>{outline.length > 0 && <div className="mt-5 border-b border-[var(--shell-line)] pb-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Contents</p><div className="mt-2 space-y-1">{outline.slice(0, 20).map((item, index) => <button key={`${item.title}-${index}`} type="button" onClick={() => void openOutline(item)} className="block w-full rounded px-2 py-1 text-left text-xs font-semibold text-[var(--shell-action)] hover:bg-[var(--shell-hover)]">{item.title}</button>)}</div></div>}<div className="mt-5 space-y-2">{Array.from({ length: pdf.numPages }, (_, index) => index + 1).map((item) => <button key={item} type="button" onClick={() => goToPage(item)} aria-current={page === item ? 'page' : undefined} className={`flex min-h-10 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-bold ${page === item ? 'bg-[var(--shell-ink)] text-white' : 'text-[var(--shell-muted)] hover:bg-[var(--shell-hover)]'}`}><span>Page {item}</span>{book.bookmarks.some((bookmark) => bookmark.page_number === item) && <span aria-label="Bookmarked">●</span>}</button>)}</div><div className="mt-6 border-t border-[var(--shell-line)] pt-5"><Field label="Bookmark this page" htmlFor="bookmark-name"><input id="bookmark-name" value={bookmarkName} onChange={(event) => setBookmarkName(event.target.value)} placeholder={`Page ${page}`} className="min-h-10 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 text-sm" /></Field><PrimaryButton type="button" className="mt-3 w-full" disabled={working} onClick={() => void bookmark()}>Bookmark page</PrimaryButton></div><div className="mt-6"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Saved bookmarks</p><div className="mt-2 space-y-1">{book.bookmarks.map((item) => <div key={item.id} className="flex items-center gap-2 text-xs"><button type="button" onClick={() => goToPage(item.page_number)} className="flex-1 text-left font-semibold text-[var(--shell-action)]">{item.name} · p.{item.page_number}</button><button type="button" onClick={() => void removeBookmark(item.id)} aria-label={`Remove ${item.name}`} className="text-rose-700">×</button></div>)}</div></div></Panel>
      <section ref={readerRef} className="order-1 min-w-0 overflow-auto rounded-2xl border border-[var(--shell-line)] bg-slate-200 p-4 sm:p-8 xl:order-2"><div className="flex min-h-[42rem] justify-center"><PdfPageCanvas pdf={pdf} pageNumber={page} zoom={zoom} rotation={rotation} onSelection={handleSelection} /></div><div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 pt-4 text-xs text-slate-600"><span>Selectable text is available when the PDF includes a text layer. Scanned pages need manual dictionary search.</span><button type="button" onClick={() => setReadingStatus(readingStatus === 'completed' ? 'reading' : 'completed')} className="font-bold text-[var(--shell-action)]">{readingStatus === 'completed' ? 'Reopen reading status' : 'Mark book completed'}</button></div></section>
      <Panel className="order-3 p-5"><p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--shell-action)]">Reading desk</p><p className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">Page {page} · {book.progress?.progress_percent ?? 0}% explicit page coverage</p>{selectionText ? <div className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4"><p className="text-xs font-bold uppercase tracking-[0.12em] text-teal-800">Selected text</p><p className="mt-2 max-h-28 overflow-auto text-sm leading-6 text-teal-950">“{selectionText}”</p><div className="mt-4 flex flex-wrap gap-2"><SecondaryButton type="button" disabled={working} onClick={() => void findMeaning()}>Meaning</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => speak(selectionText)}>Listen</SecondaryButton><PrimaryButton type="button" disabled={working} onClick={() => void saveWord()}>Save to vocabulary</PrimaryButton><SecondaryButton type="button" disabled={working} onClick={() => void askTutor('Explain this selected text in simple English')}>Ask Tutor</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => void highlight()}>Highlight</SecondaryButton><SecondaryButton type="button" disabled={working} onClick={() => void askTutor('Translate this selected text into Urdu')}>Urdu help</SecondaryButton><button type="button" onClick={() => navigate('/reading/drill', { state: { referenceText: selectionText, bookId: book.id, page } })} className="min-h-10 rounded-lg border border-[var(--shell-line)] px-3 text-xs font-bold">Practise Reading Aloud</button></div><div className="mt-3"><label className="text-xs font-bold text-teal-900" htmlFor="highlight-color">Highlight color</label><select id="highlight-color" value={highlightColor} onChange={(event) => setHighlightColor(event.target.value)} className="ml-2 rounded border border-teal-200 bg-white px-2 py-1 text-xs"><option value="amber">Amber</option><option value="teal">Teal</option><option value="sky">Sky</option><option value="rose">Rose</option></select></div></div> : <p className="mt-5 rounded-xl border border-dashed border-[var(--shell-line)] p-4 text-sm leading-6 text-[var(--shell-muted)]">Select a word or short phrase in the page to open dictionary, vocabulary, Tutor, highlight, and read-aloud actions.</p>}{dictionaryResult && <div className="mt-4 rounded-xl border border-[var(--shell-line)] p-4"><p className="font-extrabold">{dictionaryResult.word}</p><p className="mt-2 text-sm leading-6">{dictionaryResult.definition}</p><p dir="rtl" lang="ur" className="mt-2 text-right text-sm">{dictionaryResult.urdu_meaning}</p></div>}{dictionaryMessage && <p className="mt-3 text-xs leading-5 text-[var(--shell-muted)]">{dictionaryMessage} You can still save a selected phrase with its book context.</p>}{assistant && <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-4"><p className="text-xs font-bold uppercase text-indigo-800">Tutor response · {assistant.provider}</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-indigo-950">{assistant.content}</p></div>}<div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Page note</p><textarea value={noteInput} onChange={(event) => setNoteInput(event.target.value)} placeholder="Write a private note about this page" className="mt-2 min-h-24 w-full rounded-lg border border-[var(--shell-line)] bg-[var(--shell-control)] px-3 py-2 text-sm" /><PrimaryButton type="button" className="mt-2 w-full" disabled={!noteInput.trim() || working} onClick={() => void saveNote()}>Save note</PrimaryButton></div>{pageHighlights.length > 0 && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Highlights on this page</p>{pageHighlights.map((item: LibraryHighlight) => <p key={item.id} className="mt-2 border-l-4 border-amber-400 pl-3 text-sm leading-6">{item.selected_text}</p>)}</div>}{book.notes.length > 0 && <div className="mt-6 border-t border-[var(--shell-line)] pt-5"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--shell-muted)]">Recent notes</p>{book.notes.slice(0, 4).map((item) => <p key={item.id} className="mt-2 text-sm leading-6 text-[var(--shell-muted)]">p.{item.page_number} · {item.content}</p>)}</div>}</Panel>
    </div>
  </PageFrame>
}

export default LibraryReaderPage
