import { chromium } from '@playwright/test'
import { mkdirSync, renameSync, rmSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '../..')
const mediaDir = resolve(repoRoot, 'docs/media')
const tmpVideoDir = resolve(__dirname, '../.tmp-video-v3')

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
  await page.goto(`${baseUrl}/data/perspective/client/crucible-showcase/v3`, {
    waitUntil: 'domcontentloaded',
  })

  await page
    .getByText('Crucible Perspective Components — v0.3 Showcase (shadcn Pack 2 & Zero-Preflight cr-* CSS)')
    .waitFor({ state: 'visible', timeout: 30_000 })

  await page.getByTestId('crucible-tabs').getByText('Process Tank TK-101').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(700)

  // 1. Dropdown Menu
  await page.getByTestId('crucible-dropdown-trigger').click()
  await pause(800)
  await page.keyboard.press('Escape')
  await pause(300)

  // 2. Anchored Popover mounting live embedded Perspective View
  await page.getByTestId('crucible-popover-trigger').click()
  await page.getByTestId('crucible-popover-content').getByText('RUNNING · 84.2 F').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(700)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v3-popover.png') })
  await pause(400)
  await page.keyboard.press('Escape')
  await pause(300)

  // 3. Context Menu (right-click on live embedded Perspective View)
  await page.getByTestId('crucible-context-trigger').click({ button: 'right' })
  await pause(850)
  await page.keyboard.press('Escape')
  await pause(300)

  // 4. Alert Dialog with safety interlock phrase
  await page.getByTestId('crucible-alert-trigger').click()
  await pause(550)
  await page.getByTestId('crucible-alert-phrase-input').type('ABORT', { delay: 70 })
  await pause(600)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v3-alert-dialog.png') })
  await pause(350)
  await page.getByTestId('crucible-alert-cancel').click()
  await pause(350)

  // 5. Switch Tabs (live embedded View -> Heat Exchanger) + Expand Accordion Phase 2 (live embedded View)
  await page.getByTestId('crucible-tab-exchanger').click()
  await page.getByTestId('crucible-tabs').getByText('Heat Exchanger HX-201').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(600)

  await page.getByTestId('crucible-accordion').getByText('Phase 2 — Live Equipment Card').click()
  await page.getByTestId('crucible-accordion').getByText('RUNNING · 148.6 F').waitFor({ state: 'visible', timeout: 15_000 })
  await pause(600)

  // 6. Scroll to show Accordion + Auto-Loaded Zero-Preflight cr-* Utility CSS & shadcn Kit on Native Perspective Components (Light)
  await page.getByRole('button', { name: 'Approve Step' }).scrollIntoViewIfNeeded()
  await pause(800)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v3-shadcn-css.png') })
  await pause(600)

  // 7. Toggle live Ignition Perspective Dark Theme and capture dark-mode screenshot
  const toggleBtn = page.getByRole('button', { name: 'Toggle Ignition Theme' })
  await toggleBtn.scrollIntoViewIfNeeded()
  await pause(300)
  await toggleBtn.click()
  await pause(1200)
  await page.getByRole('button', { name: 'Approve Step' }).scrollIntoViewIfNeeded()
  await pause(700)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-v3-dark-theme.png') })
  await pause(900)

  const videoPath = await page.video()?.path()
  await context.close()
  await browser.close()

  if (videoPath) {
    const outWebm = resolve(tmpVideoDir, 'walkthrough-v3.webm')
    renameSync(videoPath, outWebm)
    console.log('Recorded raw v3 video:', outWebm)
  }
} catch (err) {
  await context.close()
  await browser.close()
  throw err
}
