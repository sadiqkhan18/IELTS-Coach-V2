import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'

const baseURL = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const output = path.resolve('docs/final/screenshots/library-pdf-summary.json')
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
await page.goto(`${baseURL}/register`, { waitUntil: 'domcontentloaded', timeout: 30000 })
const stamp = Date.now()
await page.getByLabel('Full name').fill('Library Audit Learner')
await page.getByLabel('Email address').fill(`library-audit-${stamp}@example.test`)
await page.getByLabel('Password').fill('LibraryAudit!2026')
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
  await page.goto(`${baseURL}/library/reader/${book.id}`, { waitUntil: 'domcontentloaded', timeout: 30000 })
  await page.waitForTimeout(1200)
  const result = await page.evaluate(() => ({
    title: document.querySelector('h1')?.textContent?.trim() ?? '',
    pageLabel: document.querySelector('[aria-label="PDF page 1"]')?.getAttribute('aria-label') ?? null,
    canvasWidth: document.querySelector('[aria-label="PDF page 1"] canvas')?.getAttribute('width') ?? null,
    error: document.querySelector('[role="alert"]')?.textContent?.trim() ?? null,
  }))
  results.push({ id: book.id, title: book.title, recorded_page_count: book.page_count, ...result, rendered: Boolean(result.pageLabel && result.canvasWidth && !result.error) })
}
const summary = { generated_at: new Date().toISOString(), book_count: results.length, all_rendered: results.every((item) => item.rendered), results }
fs.writeFileSync(output, `${JSON.stringify(summary, null, 2)}\n`, 'utf8')
console.log(JSON.stringify({ book_count: summary.book_count, all_rendered: summary.all_rendered, failures: results.filter((item) => !item.rendered).length }, null, 2))
await browser.close()
