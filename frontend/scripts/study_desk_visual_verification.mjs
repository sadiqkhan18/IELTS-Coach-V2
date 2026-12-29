import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(scriptDirectory, '../..')
if (!process.env.STUDY_DESK_PREVIEW) {
  throw new Error('Set STUDY_DESK_PREVIEW to the extracted authoritative Preview.html before running visual verification.')
}
const previewPath = resolve(process.env.STUDY_DESK_PREVIEW)
const integratedBaseUrl = process.env.STUDY_DESK_BASE_URL ?? 'http://127.0.0.1:5174'
const outputDirectory = resolve(projectRoot, 'docs/final/study-desk-frontend-verification')
const viewports = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '390x844', width: 390, height: 844 },
]
const pages = [
  { name: 'home', route: '/' },
  { name: 'sign-in', route: '/login' },
  { name: 'sign-up', route: '/register' },
]

await mkdir(outputDirectory, { recursive: true })

const browser = await chromium.launch({ headless: true })
const results = []

async function capture(page, source, pageName, viewport, url = null) {
  const consoleErrors = []
  const pageErrors = []
  const onConsole = (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  }
  page.on('console', onConsole)
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.setViewportSize({ width: viewport.width, height: viewport.height })
  if (url) await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)
  const metrics = await page.evaluate(() => ({
    title: document.title,
    bodyWidth: document.body.scrollWidth,
    viewportWidth: window.innerWidth,
    bodyHeight: document.body.scrollHeight,
    viewportHeight: window.innerHeight,
  }))
  const fileName = `${source}-${pageName}-${viewport.name}.png`
  await page.screenshot({ path: resolve(outputDirectory, fileName), fullPage: true })
  results.push({
    source,
    page: pageName,
    viewport: viewport.name,
    url,
    screenshot: fileName,
    horizontalOverflow: metrics.bodyWidth > metrics.viewportWidth,
    metrics,
    consoleErrors,
    pageErrors,
  })
  page.removeListener('console', onConsole)
}

try {
  for (const viewport of viewports) {
    const previewPage = await browser.newPage({ viewport })
    const previewUrl = pathToFileURL(previewPath).href
    await capture(previewPage, 'original', 'home', viewport, previewUrl)
    const signInButton = previewPage.getByRole('button', { name: 'Sign in', exact: true }).first()
    if (await signInButton.isVisible().catch(() => false)) {
      await signInButton.click()
      await capture(previewPage, 'original', 'sign-in', viewport)
      await previewPage.getByRole('button', { name: 'Create an account', exact: true }).click()
      await capture(previewPage, 'original', 'sign-up', viewport)
    } else {
      await previewPage.getByRole('button', { name: /^Get started/ }).first().click()
      await capture(previewPage, 'original', 'sign-up', viewport)
      await previewPage.getByRole('button', { name: 'Sign in', exact: true }).click()
      await capture(previewPage, 'original', 'sign-in', viewport)
    }
    await previewPage.close()

    for (const pageDefinition of pages) {
      const integratedPage = await browser.newPage({ viewport })
      await capture(integratedPage, 'integrated', pageDefinition.name, viewport, `${integratedBaseUrl}${pageDefinition.route}`)
      await integratedPage.close()
    }
  }
} finally {
  await browser.close()
}

await writeFile(resolve(outputDirectory, 'visual-verification.json'), `${JSON.stringify({ previewPath, integratedBaseUrl, viewports, results }, null, 2)}\n`, 'utf8')

const failures = results.filter((result) => result.horizontalOverflow || result.consoleErrors.length || result.pageErrors.length)
console.log(JSON.stringify({ captured: results.length, failures: failures.length, outputDirectory }, null, 2))
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2))
  process.exitCode = 1
}
