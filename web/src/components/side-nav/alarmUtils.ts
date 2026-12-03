export type AlarmPriority = 'p1' | 'p2' | 'p3' | 'p4' | 'diagnostic'
export type AlarmAggregationMode = 'rollup' | 'exact'
export type AlarmPriorityScale = 'named' | 'isa' | 'ignition'

export interface AlarmState {
  priority: AlarmPriority
  count: number
  unack?: boolean
}

export interface AlarmRecord {
  path: string
  priority: AlarmPriority
  count: number
  unack: boolean
}

export interface AlarmSummaryCounts {
  p1: number
  p2: number
  p3: number
  p4: number
  diagnostic: number
  total: number
}

export interface ParsedAlarmPayload {
  records: AlarmRecord[]
  explicitSummary: AlarmSummaryCounts | null
}

export interface HierarchyDisplay {
  label?: string
  level?: 'L1' | 'L2' | string
  view: string
  params?: Record<string, unknown>
}

export interface HierarchyLink {
  id?: string
  label: string
  subtitle?: string
  icon?: string
  keywords?: string[]
  disabled?: boolean
  display: HierarchyDisplay
}

export interface HierarchySection {
  id?: string
  title: string
  layout?: 'list' | 'grid'
  collapsed?: boolean
  items: Array<HierarchyNode | HierarchyLink>
}

export interface HierarchyNode {
  id: string
  kind: 'plant' | 'area' | 'service' | 'unit' | 'em' | 'cm' | string
  label: string
  subtitle?: string
  path?: string
  icon?: string
  keywords?: string[]
  disabled?: boolean
  display?: HierarchyDisplay
  sections?: HierarchySection[]
}

export interface HierarchyRootPayload {
  version?: string
  root?: HierarchyNode
  plant?: HierarchyNode
}

const PRIORITY_RANK: Record<AlarmPriority, number> = {
  p1: 1,
  p2: 2,
  p3: 3,
  p4: 4,
  diagnostic: 5,
}

/**
 * Normalizes an alarm priority value.
 *
 * Named strings (`p1`..`p4`, `critical`/`high`/`medium`/`low`, `diagnostic`/`diag`/`d`)
 * are always accepted unambiguously.
 *
 * Bare numeric values (`0`..`5`) are only accepted when `scale` is explicitly configured
 * (`"isa"`: 1=P1..4=P4, 5=D; `"ignition"`: 4=P1 Critical..1=P4 Low, 0=Diagnostic) so that
 * Ignition's numeric priority scale (where 1 is Low and 4 is Critical) is never silently inverted.
 */
export function normalizePriority(
  raw: string | number | undefined | null,
  scale: AlarmPriorityScale = 'named',
): AlarmPriority | null {
  if (raw === undefined || raw === null) return null
  const v = String(raw).trim().toLowerCase()
  if (!v) return null

  if (v === 'p1' || v === 'critical' || v === 'urgent') return 'p1'
  if (v === 'p2' || v === 'high') return 'p2'
  if (v === 'p3' || v === 'medium') return 'p3'
  if (v === 'p4' || v === 'low') return 'p4'
  if (v === 'diagnostic' || v === 'diag' || v === 'd') return 'diagnostic'

  if (scale === 'isa') {
    if (v === '1') return 'p1'
    if (v === '2') return 'p2'
    if (v === '3') return 'p3'
    if (v === '4') return 'p4'
    if (v === '5' || v === '0') return 'diagnostic'
  } else if (scale === 'ignition') {
    if (v === '4') return 'p1'
    if (v === '3') return 'p2'
    if (v === '2') return 'p3'
    if (v === '1') return 'p4'
    if (v === '0') return 'diagnostic'
  }

  return null
}

export function isHigherPriority(a: AlarmPriority, b: AlarmPriority): boolean {
  return PRIORITY_RANK[a] < PRIORITY_RANK[b]
}

function parseUnack(rec: Record<string, unknown>): boolean {
  if (typeof rec.unack === 'boolean') return rec.unack
  if (typeof rec.unacknowledged === 'boolean') return rec.unacknowledged
  if (typeof rec.state === 'string') {
    const s = rec.state.trim().toLowerCase()
    return s === 'unack' || s.startsWith('unack')
  }
  return false
}

function parseCount(rawCount: unknown): number {
  if (rawCount === undefined || rawCount === null || rawCount === '') return 1
  const n = Number(rawCount)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.floor(n)
}

function parseSummaryObject(raw: unknown): AlarmSummaryCounts | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Record<string, unknown>
  const p1 = Math.max(0, Number(obj.p1 ?? obj.critical ?? 0) || 0)
  const p2 = Math.max(0, Number(obj.p2 ?? obj.high ?? 0) || 0)
  const p3 = Math.max(0, Number(obj.p3 ?? obj.medium ?? 0) || 0)
  const p4 = Math.max(0, Number(obj.p4 ?? obj.low ?? 0) || 0)
  const diagnostic = Math.max(0, Number(obj.diagnostic ?? obj.diag ?? obj.d ?? 0) || 0)
  const total = p1 + p2 + p3 + p4 + diagnostic
  return { p1, p2, p3, p4, diagnostic, total }
}

function parseArrayRecords(items: unknown[], scale: AlarmPriorityScale): AlarmRecord[] {
  const out: AlarmRecord[] = []
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const rawPath = typeof rec.path === 'string' ? rec.path : typeof rec.source === 'string' ? rec.source : ''
    if (!rawPath.trim()) continue
    const pri = normalizePriority((rec.priority ?? rec.highestPriority) as string | number | undefined, scale)
    const count = parseCount(rec.count)
    if (!pri || count <= 0) continue
    out.push({
      path: rawPath.trim(),
      priority: pri,
      count,
      unack: parseUnack(rec),
    })
  }
  return out
}

/**
 * Parses alarms from any of three consistent shapes:
 *  1. Array of records: `[{ path | source, priority, count?, unack? | state? }]`
 *  2. Wrapper object: `{ alarms: [...], summary?: { p1, p2, p3, p4, diagnostic } }`
 *  3. Keyed map: `{ "<path>": { priority | highestPriority, count?, unack? | state? } }`
 *
 * All formats drop unknown priorities and `count <= 0` identically.
 */
export function parseAlarmPayload(
  raw: Record<string, unknown> | unknown[] | null | undefined,
  scale: AlarmPriorityScale = 'named',
): ParsedAlarmPayload {
  if (!raw) return { records: [], explicitSummary: null }
  if (Array.isArray(raw)) {
    return { records: parseArrayRecords(raw, scale), explicitSummary: null }
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    const explicitSummary = parseSummaryObject(obj.summary)
    if (Array.isArray(obj.alarms)) {
      return {
        records: parseArrayRecords(obj.alarms, scale),
        explicitSummary,
      }
    }
    const out: AlarmRecord[] = []
    for (const [path, val] of Object.entries(obj)) {
      if (path === 'summary' || path === 'note' || !val || typeof val !== 'object' || Array.isArray(val)) {
        continue
      }
      const rec = val as Record<string, unknown>
      const pri = normalizePriority((rec.priority ?? rec.highestPriority) as string | number | undefined, scale)
      const count = parseCount(rec.count)
      if (!pri || count <= 0) continue
      out.push({
        path: path.trim(),
        priority: pri,
        count,
        unack: parseUnack(rec),
      })
    }
    return { records: out, explicitSummary }
  }
  return { records: [], explicitSummary: null }
}

export function normalizeAlarms(
  raw: Record<string, unknown> | unknown[] | null | undefined,
  scale: AlarmPriorityScale = 'named',
): AlarmRecord[] {
  return parseAlarmPayload(raw, scale).records
}

export function normalizeEquipmentPath(path: string): string {
  return path.trim().replace(/\/+$/, '')
}

export function pathMatchesPrefix(alarmPath: string, targetPath: string): boolean {
  if (!alarmPath || !targetPath) return false
  const a = normalizeEquipmentPath(alarmPath)
  const t = normalizeEquipmentPath(targetPath)
  return a === t || a.startsWith(`${t}/`)
}

/**
 * Resolves alarm state for an equipment path under the chosen counting contract:
 *  - `"rollup"` (default): rolls up leaf alarms matching `targetPath` or any strict descendant (`targetPath/...`).
 *  - `"exact"`: looks up ONLY entries keyed directly to `targetPath` (for gateway scripts that already pre-aggregated per menu path).
 *
 * Highest priority wins; `unack` is true if any matching alarm at the winning priority is unacknowledged.
 */
export function rollupAlarmsForPath(
  alarms: AlarmRecord[],
  targetPath: string | undefined,
  mode: AlarmAggregationMode = 'rollup',
): AlarmState | null {
  if (!targetPath || alarms.length === 0) return null
  const cleanTarget = normalizeEquipmentPath(targetPath)
  let totalCount = 0
  let highest: AlarmPriority | null = null
  let unackAtHighest = false

  for (const alm of alarms) {
    const cleanAlm = normalizeEquipmentPath(alm.path)
    const matched = mode === 'exact' ? cleanAlm === cleanTarget : pathMatchesPrefix(cleanAlm, cleanTarget)
    if (!matched) continue
    if (alm.count <= 0) continue
    totalCount += alm.count
    if (!highest || isHigherPriority(alm.priority, highest)) {
      highest = alm.priority
      unackAtHighest = Boolean(alm.unack)
    } else if (alm.priority === highest && alm.unack) {
      unackAtHighest = true
    }
  }

  if (!highest || totalCount <= 0) return null
  return { priority: highest, count: totalCount, unack: unackAtHighest }
}

export function mergeAlarmStates(states: Array<AlarmState | null | undefined>): AlarmState | null {
  let total = 0
  let highest: AlarmPriority | null = null
  let unackAtHighest = false
  for (const st of states) {
    if (!st || st.count <= 0) continue
    total += st.count
    if (!highest || isHigherPriority(st.priority, highest)) {
      highest = st.priority
      unackAtHighest = Boolean(st.unack)
    } else if (st.priority === highest && st.unack) {
      unackAtHighest = true
    }
  }
  if (!highest || total <= 0) return null
  return { priority: highest, count: total, unack: unackAtHighest }
}

/**
 * Computes alarm summary counts for the header strip.
 * - Uses `explicitSummary` directly when provided on the alarm payload.
 * - In `"exact"` mode with a `rootPath`, reads only exact `rootPath` records (preventing double-counting of pre-rolled-up area/unit entries).
 * - In `"rollup"` mode, sums all leaf alarm records.
 */
export function summarizeAlarms(
  alarms: AlarmRecord[],
  options?: {
    mode?: AlarmAggregationMode
    rootPath?: string
    explicitSummary?: AlarmSummaryCounts | null
  },
): AlarmSummaryCounts {
  if (options?.explicitSummary) return options.explicitSummary
  const counts: AlarmSummaryCounts = { p1: 0, p2: 0, p3: 0, p4: 0, diagnostic: 0, total: 0 }
  const mode = options?.mode ?? 'rollup'
  const cleanRoot = options?.rootPath ? normalizeEquipmentPath(options.rootPath) : ''

  for (const alm of alarms) {
    if (alm.count <= 0) continue
    if (mode === 'exact' && cleanRoot && normalizeEquipmentPath(alm.path) !== cleanRoot) {
      continue
    }
    counts[alm.priority] += alm.count
    counts.total += alm.count
  }
  return counts
}

export function isHierarchyNode(item: HierarchyNode | HierarchyLink): item is HierarchyNode {
  return 'kind' in item && typeof item.kind === 'string'
}

export function resolveRootNode(payload: HierarchyRootPayload | HierarchyNode | null | undefined): HierarchyNode | null {
  if (!payload || typeof payload !== 'object') return null
  if ('kind' in payload && typeof payload.kind === 'string') return payload as HierarchyNode
  if ('root' in payload && payload.root) return payload.root
  if ('plant' in payload && payload.plant) return payload.plant
  return null
}

export function formatKindLabel(kind: string): string {
  const k = kind.trim().toLowerCase()
  if (k === 'plant') return 'Plant'
  if (k === 'area') return 'Area'
  if (k === 'service') return 'Service'
  if (k === 'unit') return 'Unit'
  if (k === 'em') return 'EM'
  if (k === 'cm') return 'CM'
  return k ? k.charAt(0).toUpperCase() + k.slice(1) : ''
}

export function displayMatchesActive(
  display: HierarchyDisplay | undefined,
  activeView: string,
  activeParams?: Record<string, unknown>,
): boolean {
  if (!display || !activeView) return false
  if (display.view !== activeView) return false
  const targetParams = display.params ?? {}
  const keys = Object.keys(targetParams)
  if (keys.length === 0) return true
  if (!activeParams || typeof activeParams !== 'object') return false
  return keys.every((k) => String(activeParams[k] ?? '') === String(targetParams[k] ?? ''))
}

export function sectionContainsActive(
  section: HierarchySection,
  activePath: string,
  activeView: string,
  activeParams?: Record<string, unknown>,
): boolean {
  const cleanActive = activePath ? normalizeEquipmentPath(activePath) : ''
  const checkItems = (items: Array<HierarchyNode | HierarchyLink>): boolean => {
    for (const item of items) {
      if (isHierarchyNode(item)) {
        if (cleanActive && item.path && normalizeEquipmentPath(item.path) === cleanActive) {
          return true
        }
        if (displayMatchesActive(item.display, activeView, activeParams)) {
          return true
        }
        for (const sub of item.sections ?? []) {
          if (checkItems(sub.items ?? [])) return true
        }
      } else if (displayMatchesActive(item.display, activeView, activeParams)) {
        return true
      }
    }
    return false
  }
  return checkItems(section.items ?? [])
}

/**
 * Finds the chain of ancestor nodes from root down to the deepest node matching targetPath/id
 * (or matching activeView + activeParams for operation links).
 * For leaf control modules (`kind === 'cm'`), stops at the owning parent node so the drawer opens
 * at the parent level containing that CM row.
 */
export function findStackForTarget(
  root: HierarchyNode | null,
  targetPathOrId: string,
  activeView = '',
  activeParams?: Record<string, unknown>,
): HierarchyNode[] {
  if (!root) return []
  if (!targetPathOrId && !activeView) return [root]

  const cleanTarget = targetPathOrId ? normalizeEquipmentPath(targetPathOrId) : ''

  const matchNode = (node: HierarchyNode): HierarchyNode[] | null => {
    if (
      cleanTarget &&
      ((node.path && normalizeEquipmentPath(node.path) === cleanTarget) || node.id === cleanTarget)
    ) {
      return [node]
    }
    for (const sec of node.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (isHierarchyNode(item)) {
          if (
            item.kind === 'cm' &&
            cleanTarget &&
            ((item.path && normalizeEquipmentPath(item.path) === cleanTarget) || item.id === cleanTarget)
          ) {
            return [node]
          }
          const sub = matchNode(item)
          if (sub) return [node, ...sub]
        } else if (!cleanTarget && activeView && displayMatchesActive(item.display, activeView, activeParams)) {
          return [node]
        }
      }
    }
    if (!cleanTarget && activeView && displayMatchesActive(node.display, activeView, activeParams)) {
      return [node]
    }
    return null
  }

  return matchNode(root) ?? [root]
}

/**
 * Re-resolves a saved drill stack by node IDs against a refreshed hierarchy root,
 * preserving the operator's current drill level across unrelated prop updates.
 */
export function rehydrateStackByIds(root: HierarchyNode | null, ids: string[]): HierarchyNode[] | null {
  if (!root || ids.length === 0 || root.id !== ids[0]) return null
  const out: HierarchyNode[] = [root]
  let current = root
  for (let i = 1; i < ids.length; i += 1) {
    const want = ids[i]
    let found: HierarchyNode | null = null
    for (const sec of current.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (isHierarchyNode(item) && item.id === want) {
          found = item
          break
        }
      }
      if (found) break
    }
    if (!found) return null
    out.push(found)
    current = found
  }
  return out
}

export interface SearchableEntry {
  key: string
  id: string
  label: string
  subtitle?: string
  group: string
  path?: string
  url?: string
  view?: string
  params?: Record<string, unknown>
  level?: string
  kind?: string
  sectionId?: string
  keywords: string[]
  disabled?: boolean
  drillable?: boolean
  alarm?: AlarmState | null
}

export function flattenHierarchyForSearch(
  root: HierarchyNode | null,
  alarms: AlarmRecord[],
  aggregation: AlarmAggregationMode = 'rollup',
): SearchableEntry[] {
  if (!root) return []
  const out: SearchableEntry[] = []

  const visit = (node: HierarchyNode, parentLabel: string) => {
    const alarm = rollupAlarmsForPath(alarms, node.path, aggregation)
    const hasDrillChildren = Boolean(node.sections?.some((s) => s.items.length > 0)) && node.kind !== 'cm'
    if (node.display) {
      out.push({
        key: `node:${node.id}:${node.path ?? ''}`,
        id: node.id,
        label: node.label,
        subtitle: node.subtitle || parentLabel,
        group: formatKindLabel(node.kind),
        path: node.path,
        view: node.display.view,
        params: node.display.params,
        level: node.display.level,
        kind: node.kind,
        keywords: [
          node.label,
          node.subtitle ?? '',
          node.path ?? '',
          node.display.label ?? '',
          ...(node.keywords ?? []),
        ].filter(Boolean),
        disabled: node.disabled,
        drillable: hasDrillChildren,
        alarm,
      })
    }

    for (const sec of node.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (isHierarchyNode(item)) {
          visit(item, node.label)
        } else {
          out.push({
            key: `link:${node.id}:${item.id ?? item.label}`,
            id: item.id || `${node.id}:${item.label}`,
            label: item.label,
            subtitle: item.subtitle || `${node.label} · ${sec.title}`,
            group: sec.title,
            view: item.display.view,
            params: item.display.params,
            level: item.display.level,
            kind: 'link',
            keywords: [item.label, item.subtitle ?? '', node.label, sec.title, ...(item.keywords ?? [])].filter(
              Boolean,
            ),
            disabled: item.disabled,
          })
        }
      }
    }
  }

  visit(root, '')
  return out
}
