import { chromium } from '@playwright/test'
import { mkdirSync, renameSync, rmSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '../..')
const mediaDir = resolve(repoRoot, 'docs/media')
const tmpVideoDir = resolve(__dirname, '../.tmp-video')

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
  await page.goto(`${baseUrl}/data/perspective/client/crucible-showcase/`, {
    waitUntil: 'domcontentloaded',
  })

  await page
    .getByText('Crucible Perspective Components — 8-Component Live Showcase')
    .waitFor({ state: 'visible', timeout: 30_000 })

  // Wait for embedded Perspective Views inside Flow + ZoomPan to mount cleanly
  await page.getByTestId('crucible-flow').getByText('Process Tank TK-101').waitFor({ state: 'visible', timeout: 15_000 })
  await page.getByTestId('crucible-zoompan').getByText('Heat Exchanger HX-201').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(700)

  // 1. DateTime Range Picker — open dual calendar + presets, pick Last 8 Hours (Shift)
  const dtr = page.getByTestId('crucible-dtr-trigger')
  await dtr.click()
  await pause(900)
  await page.getByRole('button', { name: 'Last 8 Hours (Shift)' }).click()
  await pause(600)

  // 2. Cascader — drill Plant 01 -> Process Area 1 -> Tank 101
  const cascader = page.getByTestId('crucible-cascader-trigger')
  await cascader.click()
  await pause(450)
  await page.getByRole('button', { name: 'Plant 01' }).click()
  await pause(350)
  await page.getByRole('button', { name: 'Process Area 1' }).click()
  await pause(350)
  await page.getByRole('button', { name: 'Tank 101' }).click()
  await pause(500)

  // 3. ECharts 6 — hover chart to display live tooltip
  const echartsBox = await page.getByTestId('crucible-echarts').boundingBox()
  if (echartsBox) {
    await page.mouse.move(echartsBox.x + echartsBox.width * 0.52, echartsBox.y + echartsBox.height * 0.45, { steps: 10 })
    await pause(700)
  }

  // Capture Screenshot 1: Top (Pickers + ECharts + Flow Diagram)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-top.png') })

  // 4. Flow Diagram — scroll into view, trigger ELK Auto Layout
  const flowEl = page.getByTestId('crucible-flow')
  await flowEl.scrollIntoViewIfNeeded()
  await pause(600)
  await flowEl.getByTestId('crucible-flow-autolayout').click()
  await pause(900)

  // 5. Zoom & Pan — zoom in twice then reset
  const zoomEl = page.getByTestId('crucible-zoompan')
  await zoomEl.scrollIntoViewIfNeeded()
  await pause(450)
  await zoomEl.getByRole('button', { name: 'Zoom in' }).click()
  await pause(400)
  await zoomEl.getByRole('button', { name: 'Zoom in' }).click()
  await pause(500)
  await zoomEl.getByRole('button', { name: 'Reset zoom' }).click()
  await pause(500)

  // Capture Screenshot 2: Flow Diagram + Zoom & Pan
  await flowEl.scrollIntoViewIfNeeded()
  await pause(300)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-flow-zoom.png') })

  // 6. Calendar — view Month (with RRULE Daily CIP Cycle), toggle Week, back to Month
  const calEl = page.getByTestId('crucible-calendar')
  await calEl.scrollIntoViewIfNeeded()
  await pause(700)
  await calEl.getByRole('button', { name: 'Week', exact: true }).click()
  await pause(650)
  await calEl.getByRole('button', { name: 'Month', exact: true }).click()
  await pause(600)

  // 7. Rich Text Editor — click editor & add shift note
  const rteEl = page.getByTestId('crucible-rte')
  await rteEl.scrollIntoViewIfNeeded()
  await pause(500)
  const prose = rteEl.locator('.tiptap')
  await prose.click()
  await page.keyboard.press('End')
  await page.keyboard.type(' All pumps nominal.', { delay: 30 })
  await pause(600)

  // 8. MapLibre GL Map — scroll into view and open embedded Perspective View marker popup
  const mapEl = page.getByTestId('crucible-map')
  await mapEl.scrollIntoViewIfNeeded()
  await pause(600)
  const marker = mapEl.locator('.maplibregl-marker').first()
  if (await marker.isVisible()) {
    await marker.click()
    await pause(900)
  }

  // Capture Screenshot 3: Calendar + Rich Text Editor + Map (with live embedded View popup)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-bottom.png') })
  await pause(700)

  const videoPath = await page.video()?.path()
  await context.close()
  await browser.close()

  if (videoPath) {
    const outWebm = resolve(tmpVideoDir, 'walkthrough.webm')
    renameSync(videoPath, outWebm)
    console.log('Recorded raw video:', outWebm)
  }
} catch (err) {
  await context.close()
  await browser.close()
  throw err
}
