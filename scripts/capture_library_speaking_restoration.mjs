import { chromium } from '../frontend/node_modules/playwright/index.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve('.')
const outputRoot = path.join(root, 'docs/final/visual-restoration/library-speaking')
const referenceDir = path.join(outputRoot, 'approved-reference')
const afterDir = path.join(outputRoot, 'after')
fs.mkdirSync(referenceDir, { recursive: true })
fs.mkdirSync(afterDir, { recursive: true })

const frontend = process.env.PHASE08_FRONTEND_URL ?? 'http://127.0.0.1:5174'
const original = pathToFileURL(path.join(root, 'ielts-coach-3d (1).html')).href
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1280, 720], [390, 844]]
const routes = [['digital-library', 'digital-library', 'library'], ['speaking', 'speaking', 'speaking']]
const errors = []

const browser = await chromium.launch({ headless: true })
const referenceContext = await browser.newContext({ deviceScaleFactor: 1 })
const referencePage = await referenceContext.newPage()
referencePage.on('pageerror', (error) => errors.push(`reference ${referencePage.url()} :: ${error.message}`))
for (const [name, anchor] of routes) {
  for (const [width, height] of viewports) {
    await referencePage.setViewportSize({ width, height })
    await referencePage.goto(`${original}#${anchor}`, { waitUntil: 'domcontentloaded' })
    await referencePage.waitForTimeout(150)
    await referencePage.screenshot({ path: path.join(referenceDir, `${name}-${width}x${height}.png`), fullPage: false })
  }
}
await referenceContext.close()

const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const page = await context.newPage()
page.on('console', (message) => { if (message.type() === 'error') errors.push(`current ${page.url()} :: ${message.text()}`) })
page.on('pageerror', (error) => errors.push(`current ${page.url()} :: ${error.message}`))
const stamp = Date.now()
await page.goto(`${frontend}/register`, { waitUntil: 'domcontentloaded' })
await page.getByLabel('Full name').fill('Library Speaking Restoration')
await page.getByLabel('Email address').fill(`library-speaking-${stamp}@example.test`)
await page.getByLabel('Password').fill('LibrarySpeaking!2026')
await page.getByLabel('Target band').fill('7')
await page.getByRole('button', { name: 'Create account' }).click()
await page.waitForURL('**/dashboard')

for (const [name, , route] of routes) {
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height })
    await page.goto(`${frontend}/${route}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(900)
    await page.screenshot({ path: path.join(afterDir, `${name}-${width}x${height}.png`), fullPage: false })
  }
}

fs.writeFileSync(path.join(outputRoot, 'capture-manifest.json'), JSON.stringify({ frontend, viewports: viewports.map(([width, height]) => `${width}x${height}`), routes: routes.map(([name]) => name), reference_dir: 'approved-reference', after_dir: 'after', console_or_page_errors: errors.length, errors: errors.slice(0, 10) }, null, 2))
await context.close()
await browser.close()
console.log(JSON.stringify({ screenshots: routes.length * viewports.length * 2, console_or_page_errors: errors.length }, null, 2))
