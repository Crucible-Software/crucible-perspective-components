#!/usr/bin/env node
/**
 * Build-time utility CSS generator for Ignition Perspective projects.
 *
 * Scans Perspective `view.json` files for `cr-*` utility classes used in `style.classes`
 * and emits a zero-preflight, offline-safe `stylesheet.css` containing ONLY the classes
 * referenced in the project (plus Crucible's Perspective theme token variables).
 *
 * Usage:
 *   node tools/perspective-css-gen.mjs <perspective-views-dir> <output-stylesheet.css>
 */
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'fs'
import { dirname, join, resolve } from 'path'

const SPACING = {
  0: '0px', 1: '4px', 2: '8px', 3: '12px', 4: '16px',
  5: '20px', 6: '24px', 8: '32px', 10: '40px', 12: '48px',
}

const STATIC_RULES = {
  'cr-flex': 'display: flex;',
  'cr-inline-flex': 'display: inline-flex;',
  'cr-grid': 'display: grid;',
  'cr-hidden': 'display: none;',
  'cr-flex-col': 'flex-direction: column;',
  'cr-flex-row': 'flex-direction: row;',
  'cr-flex-wrap': 'flex-wrap: wrap;',
  'cr-flex-1': 'flex: 1 1 0%;',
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
  'cr-border': 'border: 1px solid var(--border, var(--neutral-40, #cbd5e1));',
  'cr-border-b': 'border-bottom: 1px solid var(--border, var(--neutral-40, #cbd5e1));',
  'cr-bg-surface': 'background: var(--neutral-20, #f8fafc);',
  'cr-bg-card': 'background: var(--neutral-10, #ffffff);',
  'cr-card': 'background: var(--neutral-10, #ffffff); border: 1px solid var(--neutral-30, #e2e8f0); border-radius: 6px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);',
  'cr-shadow': 'box-shadow: 0 4px 16px rgba(15, 23, 42, 0.14);',
  'cr-text-xs': 'font-size: 11px; line-height: 1.4;',
  'cr-text-sm': 'font-size: 13px; line-height: 1.45;',
  'cr-text-base': 'font-size: 14px; line-height: 1.5;',
  'cr-text-lg': 'font-size: 18px; line-height: 1.35;',
  'cr-text-xl': 'font-size: 22px; line-height: 1.25;',
  'cr-font-medium': 'font-weight: 500;',
  'cr-font-semibold': 'font-weight: 600;',
  'cr-font-bold': 'font-weight: 700;',
  'cr-font-mono': 'font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;',
  'cr-text-muted': 'color: var(--neutral-60, #64748b);',
  'cr-text-accent': 'color: var(--callToAction, #2563eb);',
  'cr-text-success': 'color: var(--qual-good, #16a34a);',
  'cr-text-warning': 'color: var(--warning, #d97706);',
  'cr-text-danger': 'color: var(--error, #dc2626);',
  'cr-truncate': 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;',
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

const [, , viewsDirArg, outFileArg] = process.argv
if (!viewsDirArg || !outFileArg) {
  console.error('Usage: node tools/perspective-css-gen.mjs <views-dir> <output-stylesheet.css>')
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
