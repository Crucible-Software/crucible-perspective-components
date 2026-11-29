import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { rmSync, mkdirSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '..')
const distDir = resolve(root, 'dist')

/**
 * Per-component UMD bundles so Ignition Perspective lazy-loads ONLY the
 * JavaScript & CSS needed for components actually present on a View.
 * Each bundle externalizes React, ReactDOM, and PerspectiveClient to window globals.
 */
const entries = [
  { key: 'datetime-range', entry: 'src/entries/datetime-range.ts', globalName: 'CrucibleDateTimeRange' },
  { key: 'flow-diagram', entry: 'src/entries/flow-diagram.ts', globalName: 'CrucibleFlowDiagram' },
  { key: 'zoom-pan', entry: 'src/entries/zoom-pan.ts', globalName: 'CrucibleZoomPan' },
  { key: 'calendar', entry: 'src/entries/calendar.ts', globalName: 'CrucibleCalendar' },
  { key: 'cascader', entry: 'src/entries/cascader.ts', globalName: 'CrucibleCascader' },
  { key: 'echarts', entry: 'src/entries/echarts.ts', globalName: 'CrucibleECharts' },
  { key: 'rich-text', entry: 'src/entries/rich-text.ts', globalName: 'CrucibleRichText' },
  { key: 'map', entry: 'src/entries/map.ts', globalName: 'CrucibleMap' },
]

rmSync(distDir, { recursive: true, force: true })
mkdirSync(distDir, { recursive: true })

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

console.log('\n[crucible-ui] All 8 component bundles built successfully.')
