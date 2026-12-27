import { useEffect, useRef, useState } from 'react'

import { fetchLibraryPdf } from '../services/api'
import pdfjsLib from './pdfjs'

type Props = { bookId: number; title: string; category: string }

/** Authenticated, first-page cover preview. It does not expose a public PDF URL. */
export function PdfCoverThumbnail({ bookId, title, category }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [visible, setVisible] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')

  useEffect(() => {
    const node = canvasRef.current
    if (!node || visible) return undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '240px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return undefined
    const controller = new AbortController()
    let documentProxy: pdfjsLib.PDFDocumentProxy | null = null
    async function renderCover() {
      setStatus('loading')
      try {
        const blob = await fetchLibraryPdf(bookId, controller.signal)
        documentProxy = await pdfjsLib.getDocument({ data: await blob.arrayBuffer() }).promise
        const page = await documentProxy.getPage(1)
        const baseViewport = page.getViewport({ scale: 1 })
        const scale = Math.min(1.1, 260 / baseViewport.width)
        const viewport = page.getViewport({ scale })
        const canvas = canvasRef.current
        const context = canvas?.getContext('2d')
        if (!canvas || !context) throw new Error('Cover preview is unavailable')
        const pixelRatio = window.devicePixelRatio || 1
        canvas.width = Math.ceil(viewport.width * pixelRatio)
        canvas.height = Math.ceil(viewport.height * pixelRatio)
        canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`
        await page.render({ canvas, canvasContext: context, viewport, transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0] }).promise
        if (!controller.signal.aborted) setStatus('ready')
      } catch (cause) {
        if (!controller.signal.aborted) setStatus('error')
      }
    }
    void renderCover()
    return () => { controller.abort(); if (documentProxy) void documentProxy.cleanup() }
  }, [bookId, visible])

  return <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-[linear-gradient(145deg,#123c34,#0d6653_58%,#e6c978)]" aria-label={`${title} cover`}>
    <canvas ref={canvasRef} className={`h-full w-full object-cover ${status === 'ready' ? 'block' : 'hidden'}`} />
    {status !== 'ready' && <div className="absolute inset-0 flex flex-col justify-between p-4 text-white"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-amber-200">{category}</span><div><p className="line-clamp-4 font-serif text-lg font-bold leading-tight">{title}</p><p className="mt-2 text-[10px] text-white/70">IELTS-Coach original booklet</p></div></div>}
    {status === 'error' && <span className="absolute bottom-2 right-2 rounded bg-black/40 px-2 py-1 text-[10px] text-white">Cover unavailable</span>}
  </div>
}
