#!/usr/bin/env node
/**
 * Crucible Perspective CSS Generator (Zero-Preflight Utility, Tailwind v4 & SCSS Bridge)
 *
 * Modes:
 *   1. Scan (default): scans Perspective `view.json` files for `cr-*` classes in `style.classes`
 *      and emits a purged, offline-safe Perspective `stylesheet.css` (`.psc-cr-*` + `.cr-*`).
 *   2. --full: emits the entire zero-preflight `cr-*` + shadcn Perspective Style Class kit.
 *   3. --rewrite-psc <input.css> <output-stylesheet.css>: takes ANY compiled CSS output from
 *      Tailwind CSS v4 (zero-preflight, `prefix(cr)`) or Sass/SCSS and rewrites `.cr-*` / `.cr\:*`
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
  'cr-flex': 'display: flex;',
  'cr-inline-flex': 'display: inline-flex;',
  'cr-grid': 'display: grid;',
  'cr-grid-cols-2': 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));',
  'cr-grid-cols-3': 'display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));',
  'cr-grid-cols-4': 'display: grid; grid-template-columns: repeat(4, minmax(0, 1fr));',
  'cr-hidden': 'display: none;',
  'cr-flex-col': 'flex-direction: column;',
  'cr-flex-row': 'flex-direction: row;',
  'cr-flex-wrap': 'flex-wrap: wrap;',
  'cr-flex-1': 'flex: 1 1 0%; min-width: 0; min-height: 0;',
  'cr-items-start': 'align-items: flex-start;',
  'cr-items-center': 'align-items: center;',
  'cr-items-end': 'align-items: flex-end;',
  'cr-justify-start': 'justify-content: flex-start;',
  'cr-justify-center': 'justify-content: center;',
  'cr-justify-between': 'justify-content: space-between;',
  'cr-justify-end': 'justify-content: flex-end;',
  'cr-w-full': 'width: 100%;',
  'cr-h-full': 'height: 100%;',
  'cr-overflow-auto': 'overflow: auto;',
  'cr-overflow-hidden': 'overflow: hidden;',
  'cr-rounded-sm': 'border-radius: 4px;',
  'cr-rounded': 'border-radius: 6px;',
  'cr-rounded-lg': 'border-radius: 10px;',
  'cr-rounded-full': 'border-radius: 9999px;',
  'cr-border': 'border: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'cr-border-b': 'border-bottom: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'cr-border-t': 'border-top: 1px solid var(--border, var(--neutral-30, #e2e8f0));',
  'cr-bg-surface': 'background: var(--neutral-20, #f8fafc);',
  'cr-bg-card': 'background: var(--neutral-10, #ffffff);',
  'cr-card': 'background: var(--neutral-10, #ffffff); color: var(--neutral-90, #0f172a); border: 1px solid var(--border, var(--neutral-30, #e2e8f0)); border-radius: 8px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06); box-sizing: border-box;',
  'cr-shadow-sm': 'box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);',
  'cr-shadow': 'box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);',
  'cr-text-xs': 'font-size: 11px; line-height: 1.4;',
  'cr-text-sm': 'font-size: 13px; line-height: 1.45;',
  'cr-text-base': 'font-size: 14px; line-height: 1.5;',
  'cr-text-lg': 'font-size: 18px; line-height: 1.35;',
  'cr-text-xl': 'font-size: 22px; line-height: 1.25;',
  'cr-text-2xl': 'font-size: 28px; line-height: 1.15; letter-spacing: -0.02em;',
  'cr-font-medium': 'font-weight: 500;',
  'cr-font-semibold': 'font-weight: 600;',
  'cr-font-bold': 'font-weight: 700;',
  'cr-font-mono': 'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;',
  'cr-tabular-nums': 'font-variant-numeric: tabular-nums;',
  'cr-uppercase': 'text-transform: uppercase; letter-spacing: 0.05em;',
  'cr-text-muted': 'color: var(--neutral-60, #64748b);',
  'cr-text-accent': 'color: var(--callToAction, #2563eb);',
  'cr-text-success': 'color: var(--qual-good, #15803d);',
  'cr-text-warning': 'color: var(--warning, #b45309);',
  'cr-text-danger': 'color: var(--error, #b91c1c);',
  'cr-truncate': 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
  'cr-badge': 'display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 9999px; font-size: 11px; font-weight: 600; line-height: 1.5; background: var(--neutral-20, #f1f5f9); color: var(--neutral-80, #334155); border: 1px solid var(--neutral-30, #e2e8f0); width: fit-content;',
  'cr-badge-primary': 'background: color-mix(in srgb, var(--callToAction, #2563eb) 14%, transparent); color: var(--callToAction, #1d4ed8); border-color: color-mix(in srgb, var(--callToAction, #2563eb) 32%, transparent);',
  'cr-badge-success': 'background: color-mix(in srgb, var(--qual-good, #16a34a) 16%, transparent); color: var(--qual-good, #15803d); border-color: color-mix(in srgb, var(--qual-good, #16a34a) 35%, transparent);',
  'cr-badge-warning': 'background: color-mix(in srgb, var(--warning, #d97706) 16%, transparent); color: var(--warning, #b45309); border-color: color-mix(in srgb, var(--warning, #d97706) 35%, transparent);',
  'cr-badge-danger': 'background: color-mix(in srgb, var(--error, #dc2626) 16%, transparent); color: var(--error, #b91c1c); border-color: color-mix(in srgb, var(--error, #dc2626) 35%, transparent);',
  'cr-btn': 'border-radius: 6px; font-size: 13px; font-weight: 500; padding: 6px 14px; border: 1px solid var(--border, var(--neutral-40, #cbd5e1)); background: var(--neutral-10, #ffffff); color: var(--neutral-90, #0f172a);',
  'cr-btn-primary': 'background: var(--callToAction, #2563eb); border-color: var(--callToAction, #2563eb); color: #ffffff;',
  'cr-btn-destructive': 'background: var(--error, #dc2626); border-color: var(--error, #dc2626); color: #ffffff;',
  'cr-btn-ghost': 'background: transparent; border-color: transparent; color: var(--neutral-90, #0f172a); box-shadow: none;',
  'cr-alert': 'padding: 10px 14px; border-radius: 8px; border: 1px solid var(--border, var(--neutral-40, #cbd5e1)); background: var(--neutral-20, #f8fafc); color: var(--neutral-90, #0f172a); font-size: 13px; box-sizing: border-box;',
  'cr-alert-info': 'background: color-mix(in srgb, var(--info, var(--callToAction, #2563eb)) 12%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--info, var(--callToAction, #2563eb)) 40%, transparent); color: var(--neutral-90, #0f172a);',
  'cr-alert-success': 'background: color-mix(in srgb, var(--qual-good, #16a34a) 12%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--qual-good, #16a34a) 40%, transparent); color: var(--neutral-90, #0f172a);',
  'cr-alert-warning': 'background: color-mix(in srgb, var(--warning, #d97706) 14%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--warning, #d97706) 45%, transparent); color: var(--neutral-90, #0f172a);',
  'cr-alert-danger': 'background: color-mix(in srgb, var(--error, #dc2626) 13%, var(--neutral-10, #ffffff)); border-color: color-mix(in srgb, var(--error, #dc2626) 42%, transparent); color: var(--neutral-90, #0f172a);',
  'cr-divider': 'height: 1px; width: 100%; background: var(--border, var(--neutral-30, #e2e8f0));',
}

function resolveRule(cls) {
  if (STATIC_RULES[cls]) return STATIC_RULES[cls]
  const m = cls.match(/^cr-(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap)-(\d+)$/)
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
      if (token.startsWith('cr-')) found.add(token)
    }
  }
  for (const val of Object.values(obj)) {
    extractClasses(val, found)
  }
}

/**
 * Rewrites selectors like `.cr-card` or Tailwind v4 `.cr\:flex` into
 * Perspective-compatible dual selectors `.psc-cr-card, .cr-card` / `.psc-cr\:flex, .cr\:flex`.
 */
export function rewriteForPerspectivePsc(cssText) {
  return cssText.replace(
    /(^|[},;\n]\s*)(\.(?:cr-|cr\\:)[^\s,{;]+)/g,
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
  console.log(`Wrote full zero-preflight Crucible utility stylesheet to ${outFile}`)
  process.exit(0)
}

if (args[0] === '--rewrite-psc' && args[1] && args[2]) {
  const inFile = resolve(args[1])
  const outFile = resolve(args[2])
  const raw = readFileSync(inFile, 'utf8')
  const header = '/* Rewritten for Ignition Perspective (.psc-*) by crucible-perspective-components/tools/perspective-css-gen.mjs */\n'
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
  '/* Generated by crucible-perspective-components/tools/perspective-css-gen.mjs',
  ' * Zero-preflight, Perspective-safe utility classes (cr-*)',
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
console.log(`Generated ${outFile} (${emitted} utility rules from ${used.size} cr-* tokens)`)
