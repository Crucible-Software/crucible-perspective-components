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
  { key: 'datetime-range', entry: 'src/entries/datetime-range.ts', globalName: 'CrucibleDateTimeRange' },
  { key: 'flow-diagram', entry: 'src/entries/flow-diagram.ts', globalName: 'CrucibleFlowDiagram' },
  { key: 'zoom-pan', entry: 'src/entries/zoom-pan.ts', globalName: 'CrucibleZoomPan' },
  { key: 'calendar', entry: 'src/entries/calendar.ts', globalName: 'CrucibleCalendar' },
  { key: 'cascader', entry: 'src/entries/cascader.ts', globalName: 'CrucibleCascader' },
  { key: 'echarts', entry: 'src/entries/echarts.ts', globalName: 'CrucibleECharts' },
  { key: 'rich-text', entry: 'src/entries/rich-text.ts', globalName: 'CrucibleRichText' },
  { key: 'map', entry: 'src/entries/map.ts', globalName: 'CrucibleMap' },
  // v0.2 Industrial + shadcn Overlay Pack + Productivity
  { key: 'sfc-monitor', entry: 'src/entries/sfc-monitor.ts', globalName: 'CrucibleSfcMonitor' },
  { key: 'data-grid', entry: 'src/entries/data-grid.ts', globalName: 'CrucibleDataGrid' },
  { key: 'gantt', entry: 'src/entries/gantt.ts', globalName: 'CrucibleGantt' },
  { key: 'command-palette', entry: 'src/entries/command-palette.ts', globalName: 'CrucibleCommandPalette' },
  { key: 'toaster', entry: 'src/entries/toaster.ts', globalName: 'CrucibleToaster' },
  { key: 'sheet', entry: 'src/entries/sheet.ts', globalName: 'CrucibleSheet' },
  { key: 'split-pane', entry: 'src/entries/split-pane.ts', globalName: 'CrucibleSplitPane' },
  { key: 'combobox', entry: 'src/entries/combobox.ts', globalName: 'CrucibleCombobox' },
  { key: 'code-editor', entry: 'src/entries/code-editor.ts', globalName: 'CrucibleCodeEditor' },
  { key: 'file-dropzone', entry: 'src/entries/file-dropzone.ts', globalName: 'CrucibleFileDropzone' },
  // v0.3 shadcn Pack 2 (Menus, Overlays, Containers)
  { key: 'dropdown-menu', entry: 'src/entries/dropdown-menu.ts', globalName: 'CrucibleDropdownMenu' },
  { key: 'context-menu', entry: 'src/entries/context-menu.ts', globalName: 'CrucibleContextMenu' },
  { key: 'popover', entry: 'src/entries/popover.ts', globalName: 'CruciblePopover' },
  { key: 'alert-dialog', entry: 'src/entries/alert-dialog.ts', globalName: 'CrucibleAlertDialog' },
  { key: 'tabs', entry: 'src/entries/tabs.ts', globalName: 'CrucibleTabs' },
  { key: 'accordion', entry: 'src/entries/accordion.ts', globalName: 'CrucibleAccordion' },
]

rmSync(distDir, { recursive: true, force: true })
mkdirSync(distDir, { recursive: true })

// Shared zero-preflight utility & shadcn Perspective style class stylesheet
// served once per session at /res/crucible-ui/crucible-ui-utilities.css
copyFileSync(
  resolve(root, 'src/shared/utilities.css'),
  resolve(distDir, 'crucible-ui-utilities.css'),
)

for (const item of entries) {
  console.log(`\n[crucible-ui] Building bundle: ${item.key}`)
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
        fileName: () => `crucible-ui-${item.key}.js`,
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
              return `crucible-ui-${item.key}.css`
            }
            return `assets/[name]-[hash][extname]`
          },
        },
      },
    },
  })
}

console.log(`\n[crucible-ui] All ${entries.length} component bundles + utilities CSS built successfully.`)
