import { chromium } from '@playwright/test'
import { mkdirSync, renameSync, rmSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '../..')
const mediaDir = resolve(repoRoot, 'docs/media')
const tmpVideoDir = resolve(__dirname, '../.tmp-video-v2')

rmSync(tmpVideoDir, { recursive: true, force: true })
mkdirSync(tmpVideoDir, { recursive: true })
mkdirSync(mediaDir, { recursive: true })

const baseUrl = process.env.IGNITION_URL || 'http://localhost:18088'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 2,
  recordVideo: {
    dir: tmpVideoDir,
    size: { width: 1280, height: 800 },
  },
})

const page = await context.newPage()

try {
  await page.goto(`${baseUrl}/data/perspective/client/crucible-showcase/v2`, {
    waitUntil: 'domcontentloaded',
  })

  await page
    .getByText('Crucible Perspective Components — v0.2 Showcase (SFC, Data Grid, shadcn Overlays & Ops)')
    .waitFor({ state: 'visible', timeout: 30_000 })

  await page.getByTestId('crucible-sfc').getByText('Heat & Agitate').first().waitFor({ state: 'visible', timeout: 15_000 })
  await pause(800)

  // 1. Combobox multi-select
  const combo = page.getByTestId('crucible-combobox')
  await combo.getByTestId('crucible-combobox-trigger').click()
  await pause(450)
  await page.getByText('Tank TK-101').first().click()
  await pause(350)
  await page.getByText('Heat Exchanger HX-201').first().click()
  await pause(450)
  await page.keyboard.press('Escape')
  await pause(300)

  // 2. Command Palette (Cmd+K)
  await page.getByTestId('crucible-cmdk-trigger').click()
  await pause(750)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v2-cmdk.png') })
  await page.keyboard.type('Tank', { delay: 60 })
  await pause(650)
  await page.keyboard.press('Escape')
  await pause(350)

  // 3. Sheet slide-over drawer with live embedded Perspective View
  await page.getByTestId('crucible-sheet-trigger').click()
  await page.getByRole('dialog').getByText('RUNNING · 84.2 F').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(900)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v2-overlays.png') })
  await pause(400)
  await page.keyboard.press('Escape')
  await pause(400)

  // 4. SFC Monitor + Data Grid (expand row to show embedded Perspective View)
  const sfcEl = page.getByTestId('crucible-sfc')
  await sfcEl.scrollIntoViewIfNeeded()
  await pause(600)
  await sfcEl.getByText('Heat & Agitate').first().click()
  await pause(600)

  const gridEl = page.getByTestId('crucible-data-grid')
  await gridEl.scrollIntoViewIfNeeded()
  await pause(500)
  await gridEl.getByRole('button', { name: 'Expand row' }).first().click()
  await gridEl.getByText('RUNNING · 84.2 F').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(700)

  // Screenshot 1: SFC Monitor + Data Grid with live expanded embedded View
  await sfcEl.scrollIntoViewIfNeeded()
  await pause(300)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v2-sfc-grid.png') })

  // 5. Gantt Chart + Split Pane + Code Editor + File Dropzone
  const ganttEl = page.getByTestId('crucible-gantt')
  await ganttEl.scrollIntoViewIfNeeded()
  await pause(700)

  const splitEl = page.getByTestId('crucible-split-pane')
  await splitEl.scrollIntoViewIfNeeded()
  await splitEl.getByText('Heat Exchanger HX-201').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(650)

  const dropEl = page.getByTestId('crucible-file-dropzone')
  await dropEl.scrollIntoViewIfNeeded()
  await dropEl.getByTestId('crucible-dropzone-input').setInputFiles({
    name: 'batch-B041-summary.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('unit,temp,pressure\nTK-101,84.2,14.8\nHX-201,198.5,32.1\n'),
  })
  await dropEl.getByText('batch-B041-summary.csv').waitFor({ state: 'visible' })
  await pause(700)

  // Screenshot 2: Gantt + Split Pane + Code Editor + File Dropzone
  await ganttEl.scrollIntoViewIfNeeded()
  await pause(300)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v2-gantt-split-tools.png') })
  await pause(700)

  const videoPath = await page.video()?.path()
  await context.close()
  await browser.close()

  if (videoPath) {
    const outWebm = resolve(tmpVideoDir, 'walkthrough-v2.webm')
    renameSync(videoPath, outWebm)
    console.log('Recorded raw v2 video:', outWebm)
  }
} catch (err) {
  await context.close()
  await browser.close()
  throw err
}
