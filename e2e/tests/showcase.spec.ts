import { expect, test } from '@playwright/test'

test.describe('Crucible Perspective Components — Live Ignition 8.3 Showcase', () => {
  test('renders all 8 components with zero errors and verifies live interactions', async ({ page }) => {
    const pageErrors: string[] = []
    const consoleErrors: string[] = []

    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text()
        // Ignore non-fatal tile/favicon network noise if offline
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text)
        }
      }
    })

    await page.goto('/data/perspective/client/crucible-showcase/', { waitUntil: 'domcontentloaded' })

    // Wait for Perspective view header to mount
    await expect(
      page.getByText('Crucible Perspective Components — 8-Component Live Showcase'),
    ).toBeVisible({ timeout: 30_000 })

    // 1. DateTime Range Picker — open and select a shift preset
    const dtrTrigger = page.getByTestId('crucible-dtr-trigger')
    await expect(dtrTrigger).toBeVisible()
    await dtrTrigger.click()
    await page.getByRole('button', { name: 'Last 8 Hours (Shift)' }).click()
    await expect(dtrTrigger).toContainText('→')

    // 2. Cascader — navigate Plant 01 -> Process Area 1 -> Tank 101
    const cascaderTrigger = page.getByTestId('crucible-cascader-trigger')
    await expect(cascaderTrigger).toBeVisible()
    await cascaderTrigger.click()
    await page.getByRole('button', { name: 'Plant 01' }).click()
    await page.getByRole('button', { name: 'Process Area 1' }).click()
    await page.getByRole('button', { name: 'Tank 101' }).click()
    await expect(cascaderTrigger).toContainText('Plant 01 / Process Area 1 / Tank 101')

    // 3. ECharts 6 — canvas rendered with non-zero bounding box
    const echartsEl = page.getByTestId('crucible-echarts')
    await expect(echartsEl).toBeVisible()
    const canvas = echartsEl.locator('canvas').first()
    await expect(canvas).toBeVisible()
    const box = await canvas.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(100)
    expect(box?.height ?? 0).toBeGreaterThan(100)

    // 4. Flow Diagram — standard node + LIVE embedded Perspective View node!
    const flowEl = page.getByTestId('crucible-flow')
    await expect(flowEl).toBeVisible()
    await expect(flowEl.getByText('Feed Pump P-101')).toBeVisible()
    await expect(flowEl.getByTestId('crucible-flow-pnode-tk-101')).toBeVisible()
    await expect(flowEl.getByText('Process Tank TK-101')).toBeVisible({ timeout: 15_000 })
    await expect(flowEl.getByText('RUNNING · 84.2 F')).toBeVisible()
    await flowEl.getByTestId('crucible-flow-autolayout').click()

    // 5. Zoom & Pan — wraps live Perspective View + zoom controls work
    const zoomEl = page.getByTestId('crucible-zoompan')
    await expect(zoomEl).toBeVisible()
    await expect(zoomEl.getByText('Heat Exchanger HX-201')).toBeVisible({ timeout: 15_000 })
    await expect(zoomEl.getByTestId('crucible-zoom-pct')).toHaveText('100%')
    await zoomEl.getByRole('button', { name: 'Zoom in' }).click()
    await expect(zoomEl.getByTestId('crucible-zoom-pct')).toHaveText('115%')
    await zoomEl.getByRole('button', { name: 'Reset zoom' }).click()
    await expect(zoomEl.getByTestId('crucible-zoom-pct')).toHaveText('100%')

    // 6. Calendar — renders with RRULE-expanded Daily CIP Cycle occurrences
    const calEl = page.getByTestId('crucible-calendar')
    await expect(calEl).toBeVisible()
    await expect(calEl.getByText('Daily CIP Cycle').first()).toBeVisible()
    expect(await calEl.getByText('Daily CIP Cycle').count()).toBeGreaterThanOrEqual(3)

    // 7. Rich Text Editor — renders TipTap toolbar + editable content
    const rteEl = page.getByTestId('crucible-rte')
    await expect(rteEl).toBeVisible()
    await expect(rteEl.getByRole('toolbar')).toBeVisible()
    await expect(rteEl.getByText('TK-101 pressure steady at 14.8 psi.')).toBeVisible()

    // 8. Map (MapLibre GL) — renders map container (WebGL canvas or graceful fallback in headless)
    const mapEl = page.getByTestId('crucible-map')
    await expect(mapEl).toBeVisible()

    // Capture screenshots across top, middle, and bottom sections of the scrollable Perspective view
    await dtrTrigger.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'screenshots/showcase-top.png' })
    await flowEl.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'screenshots/showcase-mid.png' })
    await mapEl.scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'screenshots/showcase-bottom.png' })

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([])
  })
})
