import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { rmSync, mkdirSync, copyFileSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const distDir = resolve(root, 'dist')

/**
 * Per-component UMD bundles so Ignition Perspective lazy-loads ONLY the
 * JavaScript & CSS needed for components actually present on a View.
 * Each bundle externalizes React, ReactDOM, and PerspectiveClient to window globals.
 */
const entries = [
  // v0.1 Core 8
  { key: 'datetime-range', entry: 'src/entries/datetime-range.ts', globalName: 'ForgeDateTimeRange' },
  { key: 'flow-diagram', entry: 'src/entries/flow-diagram.ts', globalName: 'ForgeFlowDiagram' },
  { key: 'zoom-pan', entry: 'src/entries/zoom-pan.ts', globalName: 'ForgeZoomPan' },
  { key: 'calendar', entry: 'src/entries/calendar.ts', globalName: 'ForgeCalendar' },
  { key: 'cascader', entry: 'src/entries/cascader.ts', globalName: 'ForgeCascader' },
  { key: 'echarts', entry: 'src/entries/echarts.ts', globalName: 'ForgeECharts' },
  { key: 'rich-text', entry: 'src/entries/rich-text.ts', globalName: 'ForgeRichText' },
  { key: 'map', entry: 'src/entries/map.ts', globalName: 'ForgeMap' },
  // v0.2 Industrial + shadcn Overlay Pack + Productivity
  { key: 'sfc-monitor', entry: 'src/entries/sfc-monitor.ts', globalName: 'ForgeSfcMonitor' },
  { key: 'data-grid', entry: 'src/entries/data-grid.ts', globalName: 'ForgeDataGrid' },
  { key: 'gantt', entry: 'src/entries/gantt.ts', globalName: 'ForgeGantt' },
  { key: 'command-palette', entry: 'src/entries/command-palette.ts', globalName: 'ForgeCommandPalette' },
  { key: 'toaster', entry: 'src/entries/toaster.ts', globalName: 'ForgeToaster' },
  { key: 'sheet', entry: 'src/entries/sheet.ts', globalName: 'ForgeSheet' },
  { key: 'split-pane', entry: 'src/entries/split-pane.ts', globalName: 'ForgeSplitPane' },
  { key: 'combobox', entry: 'src/entries/combobox.ts', globalName: 'ForgeCombobox' },
  { key: 'code-editor', entry: 'src/entries/code-editor.ts', globalName: 'ForgeCodeEditor' },
  { key: 'file-dropzone', entry: 'src/entries/file-dropzone.ts', globalName: 'ForgeFileDropzone' },
  // v0.3 shadcn Pack 2 (Menus, Overlays, Containers)
  { key: 'dropdown-menu', entry: 'src/entries/dropdown-menu.ts', globalName: 'ForgeDropdownMenu' },
  { key: 'context-menu', entry: 'src/entries/context-menu.ts', globalName: 'ForgeContextMenu' },
  { key: 'popover', entry: 'src/entries/popover.ts', globalName: 'ForgePopover' },
  { key: 'alert-dialog', entry: 'src/entries/alert-dialog.ts', globalName: 'ForgeAlertDialog' },
  { key: 'tabs', entry: 'src/entries/tabs.ts', globalName: 'ForgeTabs' },
  { key: 'accordion', entry: 'src/entries/accordion.ts', globalName: 'ForgeAccordion' },
  // v0.5 Navigation
  { key: 'side-nav', entry: 'src/entries/side-nav.ts', globalName: 'ForgeSideNav' },
]

rmSync(distDir, { recursive: true, force: true })
mkdirSync(distDir, { recursive: true })

// Shared zero-preflight utility & shadcn Perspective style class stylesheet
// served once per session at /res/forge-ui/forge-ui-utilities.css
copyFileSync(
  resolve(root, 'src/shared/utilities.css'),
  resolve(distDir, 'forge-ui-utilities.css'),
)

for (const item of entries) {
  console.log(`\n[forge-ui] Building bundle: ${item.key}`)
  await build({
    configFile: false,
    root,
    plugins: [react({ jsxRuntime: 'classic' })],
    resolve: {
      alias: {
        '@': resolve(root, 'src'),
      },
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      'process.env': JSON.stringify({}),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      cssCodeSplit: false,
      lib: {
        entry: resolve(root, item.entry),
        name: item.globalName,
        formats: ['umd'],
        fileName: () => `forge-ui-${item.key}.js`,
      },
      rollupOptions: {
        external: ['react', 'react-dom', '@inductiveautomation/perspective-client'],
        output: {
          globals: {
            react: 'React',
            'react-dom': 'ReactDOM',
            '@inductiveautomation/perspective-client': 'PerspectiveClient',
          },
          assetFileNames: (assetInfo) => {
            if (assetInfo.name && assetInfo.name.endsWith('.css')) {
              return `forge-ui-${item.key}.css`
            }
            return `assets/[name]-[hash][extname]`
          },
        },
      },
    },
  })
}

console.log(`\n[forge-ui] All ${entries.length} component bundles + utilities CSS built successfully.`)
