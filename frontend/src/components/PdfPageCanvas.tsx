import { useEffect, useRef, useState } from 'react'

import pdfjsLib from './pdfjs'

type Props = {
  pdf: pdfjsLib.PDFDocumentProxy
  pageNumber: number
  zoom: number
  rotation: number
  onSelection: (text: string) => void
}

export function PdfPageCanvas({ pdf, pageNumber, zoom, rotation, onSelection }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const textLayerRef = useRef<HTMLDivElement | null>(null)
  const shellRef = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null
    async function render() {
      setError('')
      const page = await pdf.getPage(pageNumber)
      if (cancelled) return
      const viewport = page.getViewport({ scale: zoom, rotation })
      const canvas = canvasRef.current
      const textLayer = textLayerRef.current
      if (!canvas || !textLayer) return
      const context = canvas.getContext('2d')
      if (!context) return
      const pixelRatio = window.devicePixelRatio || 1
      canvas.width = Math.floor(viewport.width * pixelRatio)
      canvas.height = Math.floor(viewport.height * pixelRatio)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`
      textLayer.replaceChildren()
      textLayer.style.width = `${viewport.width}px`
      textLayer.style.height = `${viewport.height}px`
      renderTask = page.render({ canvas, canvasContext: context, viewport, transform: pixelRatio !== 1 ? [pixelRatio, 0, 0, pixelRatio, 0, 0] : undefined })
      await renderTask.promise
      if (cancelled) return
      const content = await page.getTextContent()
      for (const item of content.items) {
        if (!('str' in item) || !item.str) continue
        const textItem = item as { str: string; transform: number[]; width?: number; height?: number }
        const transform = pdfjsLib.Util.transform(viewport.transform, textItem.transform)
        const fontHeight = Math.max(8, Math.hypot(transform[2], transform[3]))
        const span = document.createElement('span')
        span.textContent = textItem.str
        span.style.left = `${transform[4]}px`
        span.style.top = `${transform[5] - fontHeight}px`
        span.style.fontSize = `${fontHeight}px`
        span.style.width = `${Math.max((textItem.width ?? 0) * zoom, 1)}px`
        span.style.height = `${Math.max((textItem.height ?? fontHeight) * zoom, fontHeight)}px`
        textLayer.appendChild(span)
      }
    }
    void render().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : 'This PDF page could not be rendered.')
    })
    return () => { cancelled = true; renderTask?.cancel() }
  }, [pdf, pageNumber, rotation, zoom])

  function handleSelection() {
    const selection = window.getSelection()
    const root = shellRef.current
    if (!selection || !root || !selection.toString().trim() || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (root.contains(range.commonAncestorContainer)) onSelection(selection.toString().trim())
  }

  return <div ref={shellRef} onMouseUp={handleSelection} className="relative inline-block bg-white shadow-[0_18px_55px_rgba(15,23,42,0.18)]" aria-label={`PDF page ${pageNumber}`}>
    <canvas ref={canvasRef} className="block" />
    <div ref={textLayerRef} className="pdf-text-layer" aria-label="Selectable PDF text" />
    {error && <p role="alert" className="absolute inset-x-4 top-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 shadow">{error}</p>}
  </div>
}
