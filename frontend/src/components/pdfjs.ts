import * as pdfjsLib from 'pdfjs-dist'

// Keep the worker beside the bundled PDF.js build. A missing worker makes the
// document promise reject before the first page can render, so this is shared
// by the full reader and the lazy cover renderer.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()

export default pdfjsLib
