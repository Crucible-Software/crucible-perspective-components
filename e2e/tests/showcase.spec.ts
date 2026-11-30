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

  test('renders all 10 v0.2 components on /v2 with zero errors and live embedded views', async ({ page }) => {
    const pageErrors: string[] = []
    const consoleErrors: string[] = []

    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text()
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text)
        }
      }
    })

    await page.goto('/data/perspective/client/crucible-showcase/v2', { waitUntil: 'domcontentloaded' })

    await expect(
      page.getByText('Crucible Perspective Components — v0.2 Showcase (SFC, Data Grid, shadcn Overlays & Ops)'),
    ).toBeVisible({ timeout: 30_000 })

    // 1. Toaster — initial notification visible
    await expect(page.getByTestId('crucible-toaster')).toBeAttached()
    await expect(page.getByText('Batch B-2026-041 Active')).toBeVisible({ timeout: 10_000 })

    // 2. Combobox — open dropdown and select two equipment items
    const combo = page.getByTestId('crucible-combobox')
    await expect(combo).toBeVisible()
    await combo.getByTestId('crucible-combobox-trigger').click()
    await page.getByText('Tank TK-101').first().click()
    await page.getByText('Heat Exchanger HX-201').first().click()
    await expect(combo).toContainText('Tank TK-101')
    await page.keyboard.press('Escape')

    // 3. Command Palette — open dialog, search, select item
    const cmdTrigger = page.getByTestId('crucible-cmdk-trigger')
    await expect(cmdTrigger).toBeVisible()
    await cmdTrigger.click()
    await expect(page.getByText('Acknowledge Active Alarms')).toBeVisible()
    await page.getByText('Acknowledge Active Alarms').click()

    // 4. Sheet — open slide-over drawer and verify live embedded Perspective View renders inside
    const sheetTrigger = page.getByTestId('crucible-sheet-trigger')
    await expect(sheetTrigger).toBeVisible()
    await sheetTrigger.click()
    const sheetDialog = page.getByRole('dialog')
    await expect(sheetDialog.getByText('Equipment Faceplate')).toBeVisible()
    await expect(sheetDialog.getByText('Process Tank TK-101')).toBeVisible({ timeout: 15_000 })
    await expect(sheetDialog.getByText('RUNNING · 84.2 F')).toBeVisible()
    await page.keyboard.press('Escape')

    // 5. SFC Monitor — header, RUNNING state, active step + inspector
    const sfcEl = page.getByTestId('crucible-sfc')
    await sfcEl.scrollIntoViewIfNeeded()
    await expect(sfcEl).toBeVisible()
    await expect(sfcEl.getByText('Batch Transfer SFC')).toBeVisible()
    await expect(sfcEl.getByText('Heat & Agitate').first()).toBeVisible({ timeout: 15_000 })

    // 6. Data Grid — search, clear, and expand a row to mount live embedded Perspective View
    const gridEl = page.getByTestId('crucible-data-grid')
    await gridEl.scrollIntoViewIfNeeded()
    await expect(gridEl).toBeVisible()
    const searchInput = gridEl.getByPlaceholder(/search/i)
    await searchInput.fill('HX-201')
    await expect(gridEl.getByText('Heat Exchanger HX-201')).toBeVisible()
    await expect(gridEl.getByText('Feed Pump P-101')).not.toBeVisible()
    await searchInput.fill('')
    await gridEl.getByRole('button', { name: 'Expand row' }).first().click()
    await expect(gridEl.getByText('RUNNING · 84.2 F')).toBeVisible({ timeout: 15_000 })

    // 7. Gantt Chart — resources, tasks, and scale switcher
    const ganttEl = page.getByTestId('crucible-gantt')
    await ganttEl.scrollIntoViewIfNeeded()
    await expect(ganttEl).toBeVisible()
    await expect(ganttEl.getByText('Batch B-041')).toBeVisible()
    await expect(ganttEl.getByText('CIP Cycle')).toBeVisible()

    // 8. Split Pane — renders both resizable panels with live embedded Perspective Views
    const splitEl = page.getByTestId('crucible-split-pane')
    await splitEl.scrollIntoViewIfNeeded()
    await expect(splitEl).toBeVisible()
    await expect(splitEl.getByText('Upstream Unit')).toBeVisible()
    await expect(splitEl.getByText('Downstream Unit')).toBeVisible()
    await expect(splitEl.getByText('Process Tank TK-101')).toBeVisible({ timeout: 15_000 })
    await expect(splitEl.getByText('Heat Exchanger HX-201')).toBeVisible({ timeout: 15_000 })

    // 9. Code Editor — CodeMirror 6 mounts with Valid JSON badge and Format button
    const editorEl = page.getByTestId('crucible-code-editor')
    await editorEl.scrollIntoViewIfNeeded()
    await expect(editorEl).toBeVisible()
    await expect(editorEl.getByTestId('crucible-code-json-status')).toHaveText('Valid JSON')
    await editorEl.getByTestId('crucible-code-format-btn').click()

    // 10. File Dropzone — accepts a CSV upload and displays queued file
    const dropEl = page.getByTestId('crucible-file-dropzone')
    await dropEl.scrollIntoViewIfNeeded()
    await expect(dropEl).toBeVisible()
    await dropEl.getByTestId('crucible-dropzone-input').setInputFiles({
      name: 'batch-report.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('unit,temp\nTK-101,84.2\n'),
    })
    await expect(dropEl.getByText('batch-report.csv')).toBeVisible()

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([])
  })

  test('renders all 6 v0.3 shadcn components + auto-loaded cr-* CSS utilities on /v3', async ({ page }) => {
    const pageErrors: string[] = []
    const consoleErrors: string[] = []

    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text()
        if (!text.includes('favicon.ico')) {
          consoleErrors.push(text)
        }
      }
    })

    await page.goto('/data/perspective/client/crucible-showcase/v3', { waitUntil: 'domcontentloaded' })

    await expect(
      page.getByText('Crucible Perspective Components — v0.3 Showcase (shadcn Pack 2 & Zero-Preflight cr-* CSS)'),
    ).toBeVisible({ timeout: 30_000 })

    // 1. Dropdown Menu — open and select item
    await page.getByTestId('crucible-dropdown-trigger').click()
    await expect(page.getByTestId('crucible-dropdown-content')).toBeVisible()
    await page.getByRole('menuitem', { name: /Inspect Faceplate/i }).click()

    // 2. Popover — open and verify live embedded Perspective View renders inside
    await page.getByTestId('crucible-popover-trigger').click()
    const popover = page.getByTestId('crucible-popover-content')
    await expect(popover).toBeVisible()
    await expect(popover.getByText('RUNNING · 84.2 F')).toBeVisible({ timeout: 15_000 })
    await page.keyboard.press('Escape')

    // 3. Alert Dialog — verify ABORT phrase interlock disables confirm until typed
    await page.getByTestId('crucible-alert-trigger').click()
    const confirmBtn = page.getByTestId('crucible-alert-confirm')
    await expect(confirmBtn).toBeDisabled()
    await page.getByTestId('crucible-alert-phrase-input').fill('ABORT')
    await expect(confirmBtn).toBeEnabled()
    await page.getByTestId('crucible-alert-cancel').click()

    // 4. Context Menu — right-click wrapped live Perspective View
    const ctxTrigger = page.getByTestId('crucible-context-trigger')
    await expect(ctxTrigger.getByText('Right-Click Tank TK-101')).toBeVisible({ timeout: 15_000 })
    await ctxTrigger.click({ button: 'right' })
    await expect(page.getByTestId('crucible-context-content')).toBeVisible()
    await page.getByRole('menuitem', { name: /Open Faceplate/i }).click()

    // 5. Tabs — verify embedded View on tab 1 and switch to tab 2 live embedded View
    const tabsEl = page.getByTestId('crucible-tabs')
    await expect(tabsEl.getByText('Process Tank TK-101')).toBeVisible({ timeout: 15_000 })
    await page.getByTestId('crucible-tab-exchanger').click()
    await expect(tabsEl.getByText('Heat Exchanger HX-201')).toBeVisible({ timeout: 15_000 })

    // 6. Accordion — expand Phase 2 live embedded Perspective View
    const accEl = page.getByTestId('crucible-accordion')
    await accEl.getByText('Phase 2 — Live Equipment Card').click()
    await expect(accEl.getByText('RUNNING · 148.6 F')).toBeVisible({ timeout: 15_000 })

    // 7. Auto-loaded Zero-Preflight cr-* Utility CSS on NATIVE Perspective components (no stylesheet.css!)
    const badgeEl = page.locator('.psc-cr-badge-success').first()
    await expect(badgeEl).toBeVisible()
    const badgeRadius = await badgeEl.evaluate((el) => window.getComputedStyle(el).borderRadius)
    expect(badgeRadius).toBe('9999px')

    const cardEl = page.locator('.psc-cr-card').first()
    await expect(cardEl).toBeVisible()
    const cardRadius = await cardEl.evaluate((el) => window.getComputedStyle(el).borderRadius)
    expect(cardRadius).toBe('8px')

    // 8. Live Ignition Perspective dark theme switch — verify .psc-cr-card follows Ignition's --neutral-10 dark var
    const lightBg = await cardEl.evaluate((el) => window.getComputedStyle(el).backgroundColor)
    await page.getByRole('button', { name: 'Toggle Ignition Theme' }).click()
    await expect
      .poll(async () => cardEl.evaluate((el) => window.getComputedStyle(el).backgroundColor), { timeout: 10_000 })
      .not.toBe(lightBg)

    expect(pageErrors, `Uncaught page errors: ${pageErrors.join('\n')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('\n')}`).toEqual([])
  })
})
