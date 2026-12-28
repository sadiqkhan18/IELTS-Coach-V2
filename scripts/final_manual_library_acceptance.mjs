import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '../frontend/node_modules/playwright/index.mjs'

const baseURL = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const evidenceDir = path.resolve(process.env.MANUAL_EVIDENCE_DIR ?? 'docs/final/manual-testing/evidence')
fs.mkdirSync(evidenceDir, { recursive: true })
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await context.newPage()
await page.goto(`${baseURL}/register`, { waitUntil: 'domcontentloaded', timeout: 30000 })
const stamp = Date.now()
await page.getByLabel('Full name').fill('Manual Library Learner')
await page.getByLabel('Email address').fill(`manual-library-${stamp}@example.test`)
await page.getByLabel('Password').fill('ManualLibrary!2026')
await page.getByLabel('Target band').fill('6.5')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard', { timeout: 30000 })
const books = await page.evaluate(async () => {
  const token = localStorage.getItem('ielts_coach_token') ?? ''
  const response = await fetch('http://127.0.0.1:8001/library/books?source=shared&limit=100', { headers: { Authorization: `Bearer ${token}` } })
  return response.json()
})
const results = []
for (const book of books) {
  const pages = [...new Set([1, Math.max(1, Math.ceil(book.page_count / 2)), book.page_count])]
  const rendered = []
  for (const pageNumber of pages) {
    await page.goto(`${baseURL}/library/reader/${book.id}?page=${pageNumber}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
    await page.waitForTimeout(900)
    const result = await page.evaluate((expected) => ({
      expected,
      pageElement: Boolean(document.querySelector(`[aria-label="PDF page ${expected}"]`)),
      canvasWidth: document.querySelector(`[aria-label="PDF page ${expected}"] canvas`)?.getAttribute('width') ?? null,
      error: document.querySelector('[role="alert"]')?.textContent?.trim() ?? null,
      textLayerLength: document.querySelector(`[aria-label="PDF page ${expected}"] [aria-label="Selectable PDF text"]`)?.textContent?.length ?? 0,
    }), pageNumber)
    rendered.push({ ...result, rendered: result.pageElement && Boolean(result.canvasWidth) && !result.error })
  }
  results.push({ id: book.id, title: book.title, recorded_page_count: book.page_count, pages: rendered })
}
const summary = { generated_at: new Date().toISOString(), book_count: results.length, all_samples_rendered: results.every((book) => book.pages.every((item) => item.rendered)), results }
fs.writeFileSync(path.join(evidenceDir, 'library-first-middle-final-summary.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ book_count: summary.book_count, sample_page_count: results.reduce((total, book) => total + book.pages.length, 0), all_samples_rendered: summary.all_samples_rendered }, null, 2))
await browser.close()
