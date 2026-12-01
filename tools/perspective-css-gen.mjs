#!/usr/bin/env node
/**
 * Forge Perspective CSS Generator (Zero-Preflight Utility, Tailwind v4 & SCSS Bridge)
 *
 * Modes:
 *   1. Scan (default): scans Perspective `view.json` files for `fg-*` classes in `style.classes`
 *      and emits a purged, offline-safe Perspective `stylesheet.css` (`.psc-fg-*` + `.fg-*`).
 *   2. --full: emits the entire zero-preflight `fg-*` + shadcn Perspective Style Class kit.
 *   3. --rewrite-psc <input.css> <output-stylesheet.css>: takes ANY compiled CSS output from
 *      Tailwind CSS v4 (zero-preflight, `prefix(fg)`) or Sass/SCSS and rewrites `.fg-*` / `.fg\:*`
 *      selectors so Ignition Perspective's automatic `.psc-` prefix matches seamlessly!
 *
 * Usage:
 *   node tools/perspective-css-gen.mjs <views-dir> <output-stylesheet.css>
 *   node tools/perspective-css-gen.mjs --full <output-stylesheet.css>
 *   node tools/perspective-css-gen.mjs --rewrite-psc <compiled-tailwind-or-scss.css> <output-stylesheet.css>
 */
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'fs'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FULL_UTILITIES_PATH = resolve(__dirname, '../web/src/shared/utilities.css')

const SPACING = {
  0: '0px', 1: '4px', 2: '8px', 3: '12px', 4: '16px',
  5: '20px', 6: '24px', 8: '32px', 10: '40px', 12: '48px',
}

const STATIC_RULES = {
  'fg-flex': 'display: flex;',
  'fg-inline-flex': 'display: inline-flex;',
  'fg-grid': 'display: grid;',
  'fg-grid-cols-2': 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));',
  'fg-grid-cols-3': 'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));',
  'fg-grid-cols-4': 'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));',
  'fg-hidden': 'display: none;',
  'fg-flex-col': 'flex-direction: column;',
  'fg-flex-row': 'flex-direction: row;',
  'fg-flex-wrap': 'flex-wrap: wrap;',
  'fg-flex-1': 'flex: 1 1 0%; min-width: 0; min-height: 0;',
  'fg-items-start': 'align-items: flex-start;',
  'fg-items-center': 'align-items: center;',
  'fg-items-end': 'align-items: flex-end;',
  'fg-justify-start': 'justify-content: flex-start;',
  'fg-justify-center': 'justify-content: center;',
  'fg-justify-between': 'justify-content: space-between;',
  'fg-justify-end': 'justify-content: flex-end;',
  'fg-w-full': 'width: 100%;',
  'fg-h-full': 'height: 100%;',
  'fg-overflow-auto': 'overflow: auto;',
  'fg-overflow-hidden': 'overflow: hidden;',
  'fg-rounded-sm': 'border-radius: 4px;',
  'fg-rounded': 'border-radius: 6px;',
  'fg-rounded-lg': 'border-radius: 10px;',
  'fg-rounded-full': 'border-radius: 9999px;',
  'fg-border': 'border: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'fg-border-b': 'border-bottom: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'fg-border-t': 'border-top: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'fg-bg-surface': 'background: var(--neutral-20, #f8fafc);',
  'fg-bg-card': 'background: var(--neutral-10, #ffffff);',
  'fg-card': 'background: var(--neutral-10, #ffffff); color: var(--neutral-90, #0f172a); border: 1px solid var(--border, var(--neutral-30, #e2e8f0)); border-radius: 8px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06); box-sizing: border-box;',
  'fg-shadow-sm': 'box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);',
  'fg-shadow': 'box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);',
  'fg-text-xs': 'font-size: 11px; line-height: 1.4;',
  'fg-text-sm': 'font-size: 13px; line-height: 1.45;',
  'fg-text-base': 'font-size: 14px; line-height: 1.5;',
  'fg-text-lg': 'font-size: 18px; line-height: 1.35;',
  'fg-text-xl': 'font-size: 22px; line-height: 1.25;',
  'fg-text-2xl': 'font-size: 28px; line-height: 1.15; letter-spacing: -0.02em;',
  'fg-font-medium': 'font-weight: 500;',
  'fg-font-semibold': 'font-weight: 600;',
  'fg-font-bold': 'font-weight: 700;',
  'fg-font-mono': 'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;',
  'fg-tabular-nums': 'font-variant-numeric: tabular-nums;',
  'fg-uppercase': 'text-transform: uppercase; letter-spacing: 0.05em;',
  'fg-text-muted': 'color: var(--neutral-60, #64748b);',
  'fg-text-accent': 'color: var(--callToAction, #2563eb);',
  'fg-text-success': 'color: var(--qual-good, #15803d);',
  'fg-text-warning': 'color: var(--warning, #b45309);',
  'fg-text-danger': 'color: var(--error, #b91c1c);',
  'fg-truncate': 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
  'fg-badge': 'display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 9999px; font-size: 11px; font-weight: 600; line-height: 1.5; background: var(--neutral-20, #f1f5f9); color: var(--neutral-80, #334155); border: 1px solid var(--neutral-30, #e2e8f0); width: fit-content;',
  'fg-badge-primary': 'background: color-mix(in srgb, var(--callToAction, #2563eb) 14%, transparent); color: var(--callToAction, #1d4ed8); border-color: color-mix(in srgb, var(--callToAction, #2563eb) 32%, transparent);',
  'fg-badge-success': 'background: color-mix(in srgb, var(--qual-good, #16a34a) 16%, transparent); color: var(--qual-good, #15803d); border-color: color-mix(in srgb, var(--qual-good, #16a34a) 35%, transparent);',
  'fg-badge-warning': 'background: color-mix(in srgb, var(--warning, #d97706) 16%, transparent); color: var(--warning, #b45309); border-color: color-mix(in srgb, var(--warning, #d97706) 35%, transparent);',
  'fg-badge-danger': 'background: color-mix(in srgb, var(--error, #dc2626) 16%, transparent); color: var(--error, #b91c1c); border-color: color-mix(in srgb, var(--error, #dc2626) 35%, transparent);',
  'fg-btn': 'border-radius: 6px; font-size: 13px; font-weight: 500; padding: 6px 14px; border: 1px solid var(--border, var(--neutral-40, #cbd5e1)); background: var(--neutral-10, #ffffff); color: var(--neutral-90, #0f172a);',
  'fg-btn-primary': 'background: var(--callToAction, #2563eb); border-color: var(--callToAction, #2563eb); color: #ffffff;',
  'fg-btn-destructive': 'background: var(--error, #dc2626); border-color: var(--error, #dc2626); color: #ffffff;',
  'fg-btn-ghost': 'background: transparent; border-color: transparent; color: var(--neutral-90, #0f172a); box-shadow: none;',
  'fg-alert': 'padding: 10px 14px; border-radius: 8px; border: 1px solid var(--border, var(--neutral-40, #cbd5e1)); background: var(--neutral-20, #f8fafc); color: var(--neutral-90, #0f172a); font-size: 13px; box-sizing: border-box;',
  'fg-alert-info': 'background: color-mix(in srgb, var(--info, var(--callToAction, #2563eb)) 12%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--info, var(--callToAction, #2563eb)) 40%, transparent); color: var(--neutral-90, #0f172a);',
  'fg-alert-success': 'background: color-mix(in srgb, var(--qual-good, #16a34a) 12%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--qual-good, #16a34a) 40%, transparent); color: var(--neutral-90, #0f172a);',
  'fg-alert-warning': 'background: color-mix(in srgb, var(--warning, #d97706) 14%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--warning, #d97706) 45%, transparent); color: var(--neutral-90, #0f172a);',
  'fg-alert-danger': 'background: color-mix(in srgb, var(--error, #dc2626) 13%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--error, #dc2626) 42%, transparent); color: var(--neutral-90, #0f172a);',
  'fg-divider': 'height: 1px; width: 100%; background: var(--border, var(--neutral-30, #e2e8f0));',
}

function resolveRule(cls) {
  if (STATIC_RULES[cls]) return STATIC_RULES[cls]
  const m = cls.match(/^fg-(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap)-(\d+)$/)
  if (!m) return null
  const [, prop, scale] = m
  const val = SPACING[scale]
  if (!val) return null
  const map = {
    p: `padding: ${val};`,
    px: `padding-left: ${val}; padding-right: ${val};`,
    py: `padding-top: ${val}; padding-bottom: ${val};`,
    pt: `padding-top: ${val};`,
    pr: `padding-right: ${val};`,
    pb: `padding-bottom: ${val};`,
    pl: `padding-left: ${val};`,
    m: `margin: ${val};`,
    mx: `margin-left: ${val}; margin-right: ${val};`,
    my: `margin-top: ${val}; margin-bottom: ${val};`,
    mt: `margin-top: ${val};`,
    mr: `margin-right: ${val};`,
    mb: `margin-bottom: ${val};`,
    ml: `margin-left: ${val};`,
    gap: `gap: ${val};`,
  }
  return map[prop] ?? null
}

function walkViewFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) walkViewFiles(full, out)
    else if (entry === 'view.json') out.push(full)
  }
  return out
}

function extractClasses(obj, found) {
  if (!obj || typeof obj !== 'object') return
  if (Array.isArray(obj)) {
    for (const item of obj) extractClasses(item, found)
    return
  }
  if (typeof obj.classes === 'string') {
    for (const token of obj.classes.split(/\s+/)) {
      if (token.startsWith('fg-')) found.add(token)
    }
  }
  for (const val of Object.values(obj)) {
    extractClasses(val, found)
  }
}

/**
 * Rewrites selectors like `.fg-card` or Tailwind v4 `.fg\:flex` into
 * Perspective-compatible dual selectors `.psc-fg-card, .fg-card` / `.psc-fg\:flex, .fg\:flex`.
 */
export function rewriteForPerspectivePsc(cssText) {
  return cssText.replace(
    /(^|[},;\n]\s*)(\.(?:fg-|fg\\:)[^\s,{;]+)/g,
    (match, prefix, selector) => {
      if (selector.startsWith('.psc-')) return match
      const pscSelector = `.psc-${selector.slice(1)}`
      return `${prefix}${pscSelector}, ${selector}`
    },
  )
}

const args = process.argv.slice(2)

if (args[0] === '--full' && args[1]) {
  const outFile = resolve(args[1])
  const fullCss = readFileSync(FULL_UTILITIES_PATH, 'utf8')
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, fullCss, 'utf8')
  console.log(`Wrote full zero-preflight Forge utility stylesheet to ${outFile}`)
  process.exit(0)
}

if (args[0] === '--rewrite-psc' && args[1] && args[2]) {
  const inFile = resolve(args[1])
  const outFile = resolve(args[2])
  const raw = readFileSync(inFile, 'utf8')
  const header = '/* Rewritten for Ignition Perspective (.psc-*) by forge-ui-kit/tools/perspective-css-gen.mjs */\n'
  const out = header + rewriteForPerspectivePsc(raw)
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, out, 'utf8')
  console.log(`Rewrote ${inFile} -> ${outFile} with Perspective .psc- selectors`)
  process.exit(0)
}

const [viewsDirArg, outFileArg] = args
if (!viewsDirArg || !outFileArg) {
  console.error(
    'Usage:\n' +
      '  node tools/perspective-css-gen.mjs <views-dir> <output-stylesheet.css>\n' +
      '  node tools/perspective-css-gen.mjs --full <output-stylesheet.css>\n' +
      '  node tools/perspective-css-gen.mjs --rewrite-psc <compiled-css> <output-stylesheet.css>',
  )
  process.exit(1)
}

const viewsDir = resolve(viewsDirArg)
const outFile = resolve(outFileArg)
const used = new Set()

for (const file of walkViewFiles(viewsDir)) {
  const json = JSON.parse(readFileSync(file, 'utf8'))
  extractClasses(json, used)
}

const lines = [
  '/* Generated by forge-ui-kit/tools/perspective-css-gen.mjs',
  ' * Zero-preflight, Perspective-safe utility classes (fg-*)',
  ' */',
]

let emitted = 0
for (const cls of [...used].sort()) {
  const decl = resolveRule(cls)
  if (decl) {
    lines.push(`.psc-${cls}, .${cls} { ${decl} }`)
    emitted++
  }
}

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, `${lines.join('\n')}\n`, 'utf8')
console.log(`Generated ${outFile} (${emitted} utility rules from ${used.size} fg-* tokens)`)
