export type AlarmPriority = 'p1' | 'p2' | 'p3' | 'p4' | 'diagnostic'

export interface AlarmState {
  priority: AlarmPriority
  count: number
  unack?: boolean
}

export interface AlarmRecord {
  path: string
  priority: AlarmPriority | string
  count?: number
  unack?: boolean
}

export interface AlarmSummaryCounts {
  p1: number
  p2: number
  p3: number
  p4: number
  diagnostic: number
  total: number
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

export function normalizePriority(raw: string | undefined | null): AlarmPriority | null {
  if (!raw) return null
  const v = String(raw).trim().toLowerCase()
  if (v === 'p1' || v === '1' || v === 'critical' || v === 'urgent') return 'p1'
  if (v === 'p2' || v === '2' || v === 'high') return 'p2'
  if (v === 'p3' || v === '3' || v === 'medium') return 'p3'
  if (v === 'p4' || v === '4' || v === 'low') return 'p4'
  if (v === 'diagnostic' || v === 'diag' || v === 'd' || v === '5') return 'diagnostic'
  return null
}

export function isHigherPriority(a: AlarmPriority, b: AlarmPriority): boolean {
  return PRIORITY_RANK[a] < PRIORITY_RANK[b]
}

export function normalizeAlarms(
  raw: Record<string, unknown> | AlarmRecord[] | null | undefined,
): AlarmRecord[] {
  if (!raw) return []
  if (Array.isArray(raw)) {
    return raw
      .filter((item): item is AlarmRecord => Boolean(item && typeof item.path === 'string'))
      .map((item) => ({
        path: item.path,
        priority: normalizePriority(item.priority) ?? 'diagnostic',
        count: typeof item.count === 'number' ? item.count : 1,
        unack: Boolean(item.unack),
      }))
  }
  if (typeof raw === 'object') {
    const out: AlarmRecord[] = []
    for (const [path, val] of Object.entries(raw)) {
      if (!val || typeof val !== 'object') continue
      const rec = val as Record<string, unknown>
      const pri = normalizePriority(String(rec.priority ?? rec.highestPriority ?? ''))
      const count = Number(rec.count ?? 1)
      if (pri && count > 0) {
        out.push({
          path,
          priority: pri,
          count,
          unack: Boolean(rec.unack ?? rec.unacknowledged),
        })
      }
    }
    return out
  }
  return []
}

export function pathMatchesPrefix(alarmPath: string, targetPath: string): boolean {
  if (!alarmPath || !targetPath) return false
  const a = alarmPath.replace(/\/+$/, '')
  const t = targetPath.replace(/\/+$/, '')
  return a === t || a.startsWith(`${t}/`)
}

/**
 * Rolls up active alarms for an equipment path (exact match or descendants).
 * Highest priority wins; unack is true if ANY alarm at the winning priority is unacknowledged.
 */
export function rollupAlarmsForPath(
  alarms: AlarmRecord[],
  targetPath: string | undefined,
): AlarmState | null {
  if (!targetPath || alarms.length === 0) return null
  let totalCount = 0
  let highest: AlarmPriority | null = null
  let unackAtHighest = false

  for (const alm of alarms) {
    if (!pathMatchesPrefix(alm.path, targetPath)) continue
    const pri = normalizePriority(alm.priority)
    if (!pri) continue
    const cnt = Math.max(1, Number(alm.count ?? 1))
    totalCount += cnt
    if (!highest || isHigherPriority(pri, highest)) {
      highest = pri
      unackAtHighest = Boolean(alm.unack)
    } else if (pri === highest && alm.unack) {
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

export function summarizeAlarms(alarms: AlarmRecord[]): AlarmSummaryCounts {
  const counts: AlarmSummaryCounts = { p1: 0, p2: 0, p3: 0, p4: 0, diagnostic: 0, total: 0 }
  for (const alm of alarms) {
    const pri = normalizePriority(alm.priority)
    if (!pri) continue
    const cnt = Math.max(1, Number(alm.count ?? 1))
    counts[pri] += cnt
    counts.total += cnt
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

/**
 * Finds the chain of ancestor nodes from root down to the deepest node matching targetPath (or id).
 * For leaf control modules (`kind === 'cm'`), stops at the owning parent node so the drawer opens
 * at the parent level containing that CM row.
 */
export function findStackForTarget(
  root: HierarchyNode | null,
  targetPathOrId: string,
): HierarchyNode[] {
  if (!root) return []
  if (!targetPathOrId) return [root]

  const matchExact = (node: HierarchyNode): HierarchyNode[] | null => {
    if (node.path === targetPathOrId || node.id === targetPathOrId) {
      return [node]
    }
    for (const sec of node.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (isHierarchyNode(item)) {
          if (item.kind === 'cm' && (item.path === targetPathOrId || item.id === targetPathOrId)) {
            return [node]
          }
          const sub = matchExact(item)
          if (sub) return [node, ...sub]
        }
      }
    }
    return null
  }

  return matchExact(root) ?? [root]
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
  parentTrail = '',
): SearchableEntry[] {
  if (!root) return []
  const out: SearchableEntry[] = []

  const visit = (node: HierarchyNode, trail: string) => {
    const groupLabel = trail || node.label
    if (node.display) {
      out.push({
        key: `node-display:${node.id}:${node.path ?? ''}`,
        id: node.id,
        label: node.display.label || node.label,
        subtitle: node.subtitle || trail || node.kind.toUpperCase(),
        group: groupLabel,
        path: node.path,
        view: node.display.view,
        params: node.display.params,
        level: node.display.level,
        kind: node.kind,
        keywords: [node.id, node.label, node.subtitle ?? '', node.path ?? '', ...(node.keywords ?? [])].filter(Boolean),
        disabled: node.disabled,
        drillable: node.kind !== 'cm' && Boolean(node.sections?.length),
        alarm: rollupAlarmsForPath(alarms, node.path),
      })
    }

    for (const sec of node.sections ?? []) {
      for (const item of sec.items ?? []) {
        if (isHierarchyNode(item)) {
          const nextTrail = trail ? `${trail} › ${node.label}` : node.label
          if (item.kind === 'cm' || !item.sections?.length) {
            out.push({
              key: `leaf:${item.id}:${item.path ?? ''}`,
              id: item.id,
              label: item.label,
              subtitle: item.subtitle || `${node.label} · ${sec.title}`,
              group: `${node.label} — ${sec.title}`,
              path: item.path,
              view: item.display?.view,
              params: item.display?.params,
              level: item.display?.level,
              kind: item.kind,
              keywords: [item.id, item.label, item.subtitle ?? '', item.path ?? '', sec.title, ...(item.keywords ?? [])].filter(Boolean),
              disabled: item.disabled,
              drillable: false,
              alarm: rollupAlarmsForPath(alarms, item.path),
            })
          } else {
            visit(item, nextTrail)
          }
        } else {
          out.push({
            key: `link:${node.id}:${sec.title}:${item.label}`,
            id: item.id || `${node.id}:${item.label}`,
            label: item.label,
            subtitle: item.subtitle || `${node.label} · ${sec.title}`,
            group: `${node.label} — ${sec.title}`,
            view: item.display.view,
            params: item.display.params,
            level: item.display.level,
            keywords: [item.label, item.subtitle ?? '', node.label, sec.title, ...(item.keywords ?? [])].filter(Boolean),
            disabled: item.disabled,
            drillable: false,
            alarm: null,
          })
        }
      }
    }
  }

  visit(root, parentTrail)
  return out
}
