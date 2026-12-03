import { chromium } from '@playwright/test'
import { mkdirSync, renameSync, rmSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '../..')
const mediaDir = resolve(repoRoot, 'docs/media')
const tmpVideoDir = resolve(__dirname, '../.tmp-video-sidenav')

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
  await page.goto(`${baseUrl}/data/perspective/client/forge-ui-showcase/sidenav`, {
    waitUntil: 'domcontentloaded',
  })

  await page
    .getByText('Forge UI Kit — Side Nav Showcase (Sections Rail + ISA-95 Drilldown Drawer)')
    .waitFor({ state: 'visible', timeout: 30_000 })

  const sectionsNav = page.locator('[data-testid="forge-side-nav"][data-mode="sections"]')
  const drillNav = page.locator('[data-testid="forge-side-nav"][data-mode="drilldown"]')
  await sectionsNav.waitFor({ state: 'visible', timeout: 15_000 })
  await drillNav.waitFor({ state: 'visible', timeout: 15_000 })
  await pause(900)

  // 1. Navigate drilldown drawer up to Process Area 1 so the 2-column unit grid + alarm rollups are visible,
  //    then capture the expanded dual-mode Light screenshot (Forge left-bar active style + subtle icon boxes)
  await drillNav.getByTestId('forge-sidenav-stack-area_1').click()
  await drillNav.getByTestId('forge-sidenav-grid-tk_101').waitFor({ state: 'visible', timeout: 10_000 })
  await pause(900)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-sidenav-expanded.png') })
  await pause(500)

  // 2. Demonstrate live appearance & icon styling configurability
  await page.getByRole('button', { name: 'Filled' }).click()
  await pause(550)
  await page.getByRole('button', { name: 'Tinted Box' }).click()
  await pause(550)
  await page.getByRole('button', { name: 'Inverted Dark' }).click()
  await pause(800)
  await page.getByRole('button', { name: 'Subtle', exact: true }).click()
  await page.getByRole('button', { name: 'Left Bar' }).click()
  await page.getByRole('button', { name: 'Subtle Box' }).click()
  await pause(450)

  // 3. Drill back into TK-101 -> Cooling -> TCV_101 to show deep ISA-95 breadcrumb stack + CM list
  await drillNav.getByTestId('forge-sidenav-grid-tk_101').click()
  await pause(550)
  await drillNav.getByTestId('forge-sidenav-node-em_cooling').click()
  await pause(700)

  // 4. Open Ctrl+K Quick Search modal and filter by keyword ("gauges" -> Calibration)
  await sectionsNav.getByTestId('forge-sidenav-search-trigger').click()
  await sectionsNav.getByTestId('forge-sidenav-search-input').waitFor({ state: 'visible', timeout: 5_000 })
  await pause(350)
  await sectionsNav.getByTestId('forge-sidenav-search-input').type('gauges', { delay: 80 })
  await pause(750)
  await sectionsNav.getByTestId('forge-sidenav-search-result-0').click()
  await pause(400)

  // 5. Collapse sidebar to 58px icon rail + open Reliability flyout popover & capture screenshot
  await sectionsNav.getByTestId('forge-sidenav-collapse-btn').click()
  await pause(550)
  await sectionsNav.getByTestId('forge-sidenav-rail-reliability').click()
  await sectionsNav.getByTestId('forge-sidenav-flyout').waitFor({ state: 'visible', timeout: 5_000 })
  await pause(850)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-sidenav-rail-search.png') })
  await pause(450)

  // 6. Re-expand left sidebar, return drilldown to Process Area 1 unit grid, and toggle live Ignition Dark Theme
  await sectionsNav.getByTestId('forge-sidenav-expand-btn').click()
  await pause(450)
  await drillNav.getByTestId('forge-sidenav-stack-area_1').click()
  await pause(450)
  await page.getByRole('button', { name: 'Toggle Ignition Theme' }).click()
  await pause(1200)
  await page.screenshot({ path: resolve(mediaDir, 'showcase-sidenav-dark.png') })
  await pause(900)

  const videoPath = await page.video()?.path()
  await context.close()
  await browser.close()

  if (videoPath) {
    const outWebm = resolve(tmpVideoDir, 'walkthrough-sidenav.webm')
    renameSync(videoPath, outWebm)
    console.log('Recorded raw sidenav video:', outWebm)
  }
} catch (err) {
  await context.close()
  await browser.close()
  throw err
}
