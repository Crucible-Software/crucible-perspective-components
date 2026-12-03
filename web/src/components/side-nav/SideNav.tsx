import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  Activity,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Code2,
  Compass,
  Cpu,
  Database,
  Droplets,
  Factory,
  FileText,
  Flame,
  FlaskConical,
  Gauge,
  Home,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
  Settings,
  ShieldAlert,
  Sliders,
  Thermometer,
  Truck,
  Users,
  Workflow,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import '@/shared/theme.css'
import './side-nav.css'
import { ForgeBridgeDelegate, useForgeBridge } from '@/shared/jsBridge'
import { AlarmMark } from './AlarmMark'
import {
  AlarmPriority,
  AlarmRecord,
  AlarmState,
  findStackForTarget,
  flattenHierarchyForSearch,
  HierarchyLink,
  HierarchyNode,
  HierarchyRootPayload,
  isHierarchyNode,
  mergeAlarmStates,
  normalizeAlarms,
  normalizePriority,
  resolveRootNode,
  rollupAlarmsForPath,
  SearchableEntry,
  summarizeAlarms,
} from './alarmUtils'

export const SIDE_NAV_COMPONENT_TYPE = 'forge.ui.side-nav'

export interface SideNavItemSpec {
  id: string
  label: string
  subtitle?: string
  icon?: string
  iconColor?: string
  url?: string
  view?: string
  params?: Record<string, unknown>
  path?: string
  badge?: string | number
  badgeVariant?: 'default' | 'pill' | 'warning' | 'danger'
  level?: 'L1' | 'L2' | string
  alarm?: { priority: AlarmPriority | string; count?: number; unack?: boolean }
  keywords?: string[]
  disabled?: boolean
  children?: SideNavItemSpec[]
}

export interface SideNavSectionSpec {
  id: string
  title: string
  icon?: string
  defaultCollapsed?: boolean
  items: SideNavItemSpec[]
}

export interface SideNavFooterItemSpec {
  id: string
  label: string
  icon?: string
  iconColor?: string
  url?: string
  disabled?: boolean
}

export interface SideNavIconStyleSpec {
  show?: boolean
  size?: number
  strokeWidth?: number
  color?: string
  activeColor?: string
  container?: 'none' | 'subtle' | 'tinted' | 'outlined'
  radius?: string
}

export interface SideNavClassNamesSpec {
  header?: string
  search?: string
  sectionHead?: string
  item?: string
  activeItem?: string
  icon?: string
  badge?: string
  footer?: string
}

export interface SideNavProps {
  mode: 'sections' | 'drilldown'
  title: string
  siteCode: string
  showHeader?: boolean
  brandIcon?: string
  brandLogoUrl?: string
  brandIconStyle?: 'tinted' | 'solid' | 'outlined' | 'plain' | 'none'
  activeStyle?: 'left-bar' | 'pill' | 'filled' | 'outline'
  surface?: 'default' | 'subtle' | 'elevated' | 'inverted'
  iconStyle?: SideNavIconStyleSpec
  classNames?: SideNavClassNamesSpec
  activeItemId: string
  activePath: string
  autoMatchUrl: boolean
  collapsed: boolean
  collapsible: boolean
  collapseBreakpoint: number
  expandedWidth: string
  railWidth: string
  searchable: boolean
  searchPlaceholder: string
  searchHotkey: string
  showAlarmSummary: boolean
  motion: 'smooth' | 'none'
  touchTargetPx: number
  storageKey: string
  sections: SideNavSectionSpec[]
  hierarchy: HierarchyRootPayload | HierarchyNode | Record<string, unknown>
  alarms: Record<string, unknown> | AlarmRecord[]
  footerItems: SideNavFooterItemSpec[]
}

const ICON_MAP: Record<string, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  dashboard: LayoutDashboard,
  factory: Factory,
  plant: Factory,
  'clipboard-list': ClipboardList,
  clipboard: ClipboardList,
  calendar: Calendar,
  layers: Layers,
  wrench: Wrench,
  maintenance: Wrench,
  'shield-alert': ShieldAlert,
  alarms: ShieldAlert,
  package: Package,
  inventory: Package,
  'bar-chart-3': BarChart3,
  reporting: BarChart3,
  settings: Settings,
  admin: Settings,
  users: Users,
  gauge: Gauge,
  calibration: Gauge,
  'flask-conical': FlaskConical,
  quality: FlaskConical,
  sliders: Sliders,
  cpu: Cpu,
  thermometer: Thermometer,
  activity: Activity,
  'file-text': FileText,
  home: Home,
  code: Code2,
  truck: Truck,
  shipping: Truck,
  'check-circle': CheckCircle2,
  workflow: Workflow,
  sfc: Workflow,
  database: Database,
  historian: Database,
  server: Server,
  gateway: Server,
  bell: Bell,
  compass: Compass,
  droplets: Droplets,
  cip: Droplets,
  flame: Flame,
  zap: Zap,
  energy: Zap,
}

/**
 * Expands a space-separated list of Forge `fg-*` utilities or Ignition Designer
 * Style Classes so both direct selectors (`.fg-*`) and Perspective-prefixed
 * selectors (`.psc-*`) match seamlessly.
 */
function expandPerspectiveClasses(raw?: string): string {
  if (!raw || !raw.trim()) return ''
  const out: string[] = []
  for (const token of raw.trim().split(/\s+/)) {
    if (!token) continue
    out.push(token)
    if (!token.startsWith('psc-')) {
      out.push(`psc-${token}`)
    }
  }
  return out.join(' ')
}

function renderIcon(name?: string, size = 16, strokeWidth = 1.75): React.ReactNode {
  if (!name) return null
  const trimmed = name.trim()
  if (!trimmed) return null

  // 1. Image or SVG URL (e.g., /system/images/..., https://..., data:image/...)
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:image/')
  ) {
    return (
      <img
        src={trimmed}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        style={{ width: size, height: size, objectFit: 'contain' }}
      />
    )
  }

  // 2. Ignition Perspective native icon library path (e.g., material/tune, ignition/tag)
  const slashIdx = trimmed.indexOf('/')
  if (slashIdx > 0 && slashIdx < trimmed.length - 1) {
    const library = trimmed.slice(0, slashIdx)
    const iconId = trimmed.slice(slashIdx + 1)
    const href = `/data/perspective/icons/${library}.svg#${iconId}`
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        aria-hidden="true"
        data-ignition-icon={trimmed}
      >
        <use href={href} xlinkHref={href} />
      </svg>
    )
  }

  // 3. Built-in Lucide icon map
  const IconComp = ICON_MAP[trimmed.toLowerCase()] ?? LayoutDashboard
  return <IconComp size={size} strokeWidth={strokeWidth} />
}

function dotColorForPriority(priority: AlarmPriority): string {
  switch (priority) {
    case 'p1':
      return 'var(--hmi-alarm-p1, var(--error, #dc2626))'
    case 'p2':
      return 'var(--hmi-alarm-p2, #f97316)'
    case 'p3':
      return 'var(--hmi-alarm-p3, var(--warning, #eab308))'
    case 'p4':
      return 'var(--hmi-alarm-p4, #c026d3)'
    default:
      return 'var(--hmi-alarm-diagnostic, var(--info, #38bdf8))'
  }
}

function resolveItemAlarm(item: SideNavItemSpec, alarms: AlarmRecord[]): AlarmState | null {
  if (item.alarm) {
    const pri = normalizePriority(item.alarm.priority)
    if (pri) {
      return {
        priority: pri,
        count: Math.max(1, Number(item.alarm.count ?? 1)),
        unack: Boolean(item.alarm.unack),
      }
    }
  }
  const own = rollupAlarmsForPath(alarms, item.path)
  if (!item.children?.length) return own
  return mergeAlarmStates([own, ...item.children.map((c) => resolveItemAlarm(c, alarms))])
}

export function SideNavComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<SideNavProps>) {
  const mode: 'sections' | 'drilldown' = props.mode === 'drilldown' ? 'drilldown' : 'sections'
  const sections = useMemo<SideNavSectionSpec[]>(
    () => (Array.isArray(props.sections) ? props.sections : []),
    [props.sections],
  )
  const footerItems = useMemo<SideNavFooterItemSpec[]>(
    () => (Array.isArray(props.footerItems) ? props.footerItems : []),
    [props.footerItems],
  )
  const alarms = useMemo(() => normalizeAlarms(props.alarms), [props.alarms])
  const alarmSummary = useMemo(() => summarizeAlarms(alarms), [alarms])
  const rootNode = useMemo(
    () => resolveRootNode(props.hierarchy as HierarchyRootPayload | HierarchyNode),
    [props.hierarchy],
  )

  const [collapsed, setCollapsed] = useState(Boolean(props.collapsed))
  const [activeItemId, setActiveItemId] = useState(props.activeItemId || '')
  const [activePath, setActivePath] = useState(props.activePath || '')
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '',
  )
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({})
  const [flyout, setFlyout] = useState<{
    section: SideNavSectionSpec
    top: number
    left: number
    pinned: boolean
  } | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [focusedIdx, setFocusedIdx] = useState(0)

  const foldedKey = props.storageKey ? `${props.storageKey}:folded` : ''
  const [foldedSections, setFoldedSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    for (const sec of sections) {
      if (sec.defaultCollapsed) initial[sec.id] = true
    }
    if (foldedKey && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(foldedKey)
        if (raw) {
          const parsed = JSON.parse(raw)
          if (parsed && typeof parsed === 'object') return { ...initial, ...parsed }
        }
      } catch {
        // Ignore storage read errors in restricted frames.
      }
    }
    return initial
  })

  // Drilldown navigation stack (root -> ... -> current node)
  const [stack, setStack] = useState<HierarchyNode[]>(() =>
    findStackForTarget(rootNode, props.activePath || props.activeItemId || ''),
  )

  useEffect(() => {
    setCollapsed(Boolean(props.collapsed))
  }, [props.collapsed])

  useEffect(() => {
    if (props.activeItemId !== undefined) setActiveItemId(props.activeItemId)
  }, [props.activeItemId])

  useEffect(() => {
    if (props.activePath !== undefined) setActivePath(props.activePath)
  }, [props.activePath])

  useEffect(() => {
    if (mode === 'drilldown' && rootNode) {
      setStack(findStackForTarget(rootNode, activePath || activeItemId))
    }
  }, [mode, rootNode, activePath, activeItemId])

  // Browser URL / Back-Forward sync
  useEffect(() => {
    if (!props.autoMatchUrl || typeof window === 'undefined') return
    const sync = () => setPathname(window.location.pathname)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [props.autoMatchUrl])

  // Responsive auto-collapse below collapseBreakpoint
  useEffect(() => {
    const bp = Number(props.collapseBreakpoint) || 0
    if (bp <= 0 || typeof window === 'undefined') return
    const check = () => {
      if (window.innerWidth < bp) setCollapsed(true)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [props.collapseBreakpoint])

  const isItemActive = useCallback(
    (item: SideNavItemSpec): boolean => {
      if (activeItemId && item.id === activeItemId) return true
      if (activePath && item.path && item.path === activePath) return true
      if (props.autoMatchUrl && item.url && pathname) {
        const cleanUrl = item.url.replace(/\/+$/, '') || '/'
        const cleanPath = pathname.replace(/\/+$/, '') || '/'
        if (cleanUrl === cleanPath || (cleanUrl !== '/' && cleanPath.endsWith(cleanUrl))) {
          return true
        }
      }
      return false
    },
    [activeItemId, activePath, pathname, props.autoMatchUrl],
  )

  // Always auto-open the section that contains the active page
  const activeSectionId = useMemo(() => {
    for (const sec of sections) {
      for (const item of sec.items ?? []) {
        if (isItemActive(item)) return sec.id
        if (item.children?.some((c) => isItemActive(c))) return sec.id
      }
    }
    return ''
  }, [sections, isItemActive])

  const persistFolded = useCallback(
    (next: Record<string, boolean>) => {
      setFoldedSections(next)
      if (foldedKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(foldedKey, JSON.stringify(next))
        } catch {
          // Ignore storage write failures.
        }
      }
    },
    [foldedKey],
  )

  const toggleSectionFold = useCallback(
    (sectionId: string) => {
      persistFolded({ ...foldedSections, [sectionId]: !foldedSections[sectionId] })
    },
    [foldedSections, persistFolded],
  )

  const setCollapsedState = useCallback(
    (next: boolean) => {
      setCollapsed(next)
      setFlyout(null)
      store?.props.write('collapsed', next)
      componentEvents.fireComponentEvent('onCollapseChange', { collapsed: next })
    },
    [componentEvents, store],
  )

  const emitNavigate = useCallback(
    (payload: {
      id: string
      label: string
      path?: string
      url?: string
      view?: string
      params?: Record<string, unknown>
      level?: string
      kind?: string
      sectionId?: string
    }) => {
      setActiveItemId(payload.id)
      if (payload.path) {
        setActivePath(payload.path)
        store?.props.write('activePath', payload.path)
      }
      store?.props.write('activeItemId', payload.id)
      setFlyout(null)
      setSearchOpen(false)
      componentEvents.fireComponentEvent('onNavigate', {
        id: payload.id,
        label: payload.label,
        path: payload.path ?? '',
        url: payload.url ?? '',
        view: payload.view ?? '',
        params: payload.params ?? {},
        level: payload.level ?? '',
        kind: payload.kind ?? '',
        sectionId: payload.sectionId ?? '',
      })
    },
    [componentEvents, store],
  )

  const drillIntoNode = useCallback(
    (node: HierarchyNode) => {
      setStack((prev) => {
        const next = [...prev, node]
        componentEvents.fireComponentEvent('onLevelChange', {
          id: node.id,
          path: node.path ?? '',
          kind: node.kind,
          label: node.label,
        })
        return next
      })
    },
    [componentEvents],
  )

  const drillToStackIndex = useCallback(
    (index: number) => {
      setStack((prev) => {
        const clamped = Math.max(0, Math.min(index, prev.length - 1))
        const next = prev.slice(0, clamped + 1)
        const target = next[next.length - 1]
        if (target) {
          componentEvents.fireComponentEvent('onLevelChange', {
            id: target.id,
            path: target.path ?? '',
            kind: target.kind,
            label: target.label,
          })
        }
        return next
      })
    },
    [componentEvents],
  )

  // Global Ctrl+K / Cmd+K search hotkey + Backspace drill-up in drilldown mode
  useEffect(() => {
    if (!props.searchable || typeof window === 'undefined') return
    const hotkey = (props.searchHotkey || 'k').toLowerCase()
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === hotkey) {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
        setSearchQuery('')
        setFocusedIdx(0)
      } else if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false)
        if (flyout) setFlyout(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [props.searchable, props.searchHotkey, searchOpen, flyout])

  // Build searchable catalog across active mode
  const allSearchItems = useMemo<SearchableEntry[]>(() => {
    if (mode === 'drilldown') {
      return flattenHierarchyForSearch(rootNode, alarms)
    }
    const list: SearchableEntry[] = []
    for (const sec of sections) {
      const pushItem = (item: SideNavItemSpec) => {
        list.push({
          key: `${sec.id}:${item.id}`,
          id: item.id,
          label: item.label,
          subtitle: item.subtitle || sec.title,
          group: sec.title,
          path: item.path,
          url: item.url,
          view: item.view,
          params: item.params,
          level: item.level,
          sectionId: sec.id,
          keywords: [item.label, item.subtitle ?? '', sec.title, item.path ?? '', ...(item.keywords ?? [])].filter(Boolean),
          disabled: item.disabled,
          alarm: resolveItemAlarm(item, alarms),
        })
        item.children?.forEach(pushItem)
      }
      sec.items?.forEach(pushItem)
    }
    return list
  }, [mode, rootNode, alarms, sections])

  const filteredSearch = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return allSearchItems.slice(0, 14)
    const tokens = q.split(/\s+/).filter(Boolean)
    return allSearchItems
      .filter((entry) => {
        const hay = `${entry.label} ${entry.subtitle ?? ''} ${entry.group} ${entry.keywords.join(' ')}`.toLowerCase()
        return tokens.every((t) => hay.includes(t))
      })
      .slice(0, 16)
  }, [allSearchItems, searchQuery])

  const stateRef = useRef({
    collapsed,
    activeItemId,
    activePath,
    foldedSections,
    stack,
  })
  stateRef.current = { collapsed, activeItemId, activePath, foldedSections, stack }

  useForgeBridge(store, () => ({
    collapse: () => {
      setCollapsedState(true)
      return true
    },
    expand: () => {
      setCollapsedState(false)
      return true
    },
    toggleCollapse: () => {
      setCollapsedState(!stateRef.current.collapsed)
      return !stateRef.current.collapsed
    },
    isCollapsed: () => stateRef.current.collapsed,
    openSearch: () => {
      setSearchOpen(true)
      setSearchQuery('')
      setFocusedIdx(0)
      return true
    },
    closeSearch: () => {
      setSearchOpen(false)
      return true
    },
    setActive: (args: Record<string, unknown>) => {
      const target = String(args.target ?? '')
      setActiveItemId(target)
      setActivePath(target)
      if (mode === 'drilldown' && rootNode) {
        setStack(findStackForTarget(rootNode, target))
      }
      return target
    },
    drillTo: (args: Record<string, unknown>) => {
      const p = String(args.path ?? '')
      if (rootNode) {
        const next = findStackForTarget(rootNode, p)
        setStack(next)
        return next.map((n) => n.path ?? n.id)
      }
      return []
    },
    drillUp: () => {
      if (stateRef.current.stack.length > 1) {
        drillToStackIndex(stateRef.current.stack.length - 2)
      }
      return true
    },
    drillRoot: () => {
      drillToStackIndex(0)
      return true
    },
    expandSection: (args: Record<string, unknown>) => {
      const id = String(args.sectionId ?? '')
      if (id) persistFolded({ ...stateRef.current.foldedSections, [id]: false })
      return id
    },
    collapseSection: (args: Record<string, unknown>) => {
      const id = String(args.sectionId ?? '')
      if (id) persistFolded({ ...stateRef.current.foldedSections, [id]: true })
      return id
    },
    getState: () => {
      const s = stateRef.current
      const cur = s.stack[s.stack.length - 1]
      return {
        collapsed: s.collapsed,
        activeItemId: s.activeItemId,
        activePath: s.activePath,
        currentNodePath: cur?.path ?? '',
        foldedSections: Object.keys(s.foldedSections).filter((k) => s.foldedSections[k]),
      }
    },
  }))

  const touchPx = Math.max(32, Number(props.touchTargetPx) || 36)
  const navWidth = collapsed ? props.railWidth || '58px' : props.expandedWidth || '260px'
  const currentNode = stack[stack.length - 1] ?? rootNode
  const parentStack = stack.slice(0, -1)

  const iconCfg = props.iconStyle ?? {}
  const showIcons = iconCfg.show !== false
  const iconSize = Math.max(12, Math.min(28, Number(iconCfg.size) || 16))
  const iconStrokeWidth = Math.max(1, Math.min(3, Number(iconCfg.strokeWidth) || 1.75))
  const iconContainer = iconCfg.container ?? 'none'
  const activeStyle = props.activeStyle ?? 'left-bar'
  const surface = props.surface ?? 'default'
  const brandIconStyle = props.brandIconStyle ?? 'tinted'
  const brandIconName = props.brandIcon !== undefined ? props.brandIcon : 'layers'
  const showHeader = props.showHeader !== false
  const cls = props.classNames ?? {}
  const slotHeaderCls = expandPerspectiveClasses(cls.header)
  const slotSearchCls = expandPerspectiveClasses(cls.search)
  const slotSectionHeadCls = expandPerspectiveClasses(cls.sectionHead)
  const slotItemCls = expandPerspectiveClasses(cls.item)
  const slotActiveItemCls = expandPerspectiveClasses(cls.activeItem)
  const slotIconCls = expandPerspectiveClasses(cls.icon)
  const slotBadgeCls = expandPerspectiveClasses(cls.badge)
  const slotFooterCls = expandPerspectiveClasses(cls.footer)

  const renderBadge = (item: SideNavItemSpec) => {
    if (item.badge === undefined || item.badge === null || item.badge === '') return null
    const variantClass =
      item.badgeVariant === 'warning'
        ? 'is-warning'
        : item.badgeVariant === 'danger'
          ? 'is-danger'
          : item.badgeVariant === 'pill'
            ? 'is-pill'
            : ''
    return (
      <span className={`forge-sidenav-badge ${variantClass} ${slotBadgeCls}`.trim()}>
        {String(item.badge)}
      </span>
    )
  }

  const renderBrandGraphic = (size = 16) => {
    if (props.brandLogoUrl) {
      return (
        <img
          src={props.brandLogoUrl}
          alt={props.title || 'Logo'}
          className="forge-sidenav-brand-logo"
          data-testid="forge-sidenav-brand-logo"
        />
      )
    }
    if (brandIconStyle === 'none' || !brandIconName) return null
    return (
      <span className="forge-sidenav-brand-icon" aria-hidden="true" data-testid="forge-sidenav-brand-icon">
        {renderIcon(brandIconName, size, iconStrokeWidth)}
      </span>
    )
  }

  const renderSectionItem = (item: SideNavItemSpec, sectionId: string) => {
    const active = isItemActive(item)
    const hasChildren = Boolean(item.children && item.children.length > 0)
    const childrenOpen = Boolean(expandedParents[item.id]) || Boolean(item.children?.some(isItemActive))
    const itemAlarm = resolveItemAlarm(item, alarms)

    return (
      <React.Fragment key={item.id}>
        <button
          type="button"
          disabled={Boolean(item.disabled)}
          className={`forge-sidenav-item ${slotItemCls} ${active ? `is-active ${slotActiveItemCls}` : ''}`.trim()}
          aria-current={active ? 'page' : undefined}
          data-testid={`forge-sidenav-item-${item.id}`}
          onClick={() => {
            if (hasChildren && !item.url && !item.view) {
              setExpandedParents((prev) => ({ ...prev, [item.id]: !childrenOpen }))
              return
            }
            if (hasChildren) {
              setExpandedParents((prev) => ({ ...prev, [item.id]: !childrenOpen }))
            }
            emitNavigate({
              id: item.id,
              label: item.label,
              path: item.path,
              url: item.url,
              view: item.view,
              params: item.params,
              level: item.level,
              sectionId,
            })
          }}
        >
          <span className="forge-sidenav-item-main">
            {showIcons && item.icon && (
              <span
                className={`forge-sidenav-item-icon ${slotIconCls}`.trim()}
                style={item.iconColor && !active ? { color: item.iconColor } : undefined}
              >
                {renderIcon(item.icon, iconSize, iconStrokeWidth)}
              </span>
            )}
            <span className="forge-sidenav-item-text">
              <span className="forge-sidenav-item-label">{item.label}</span>
              {item.subtitle && <span className="forge-sidenav-item-sub">{item.subtitle}</span>}
            </span>
          </span>
          <span className="forge-sidenav-item-right">
            {item.level && <span className="forge-sidenav-level-tag">{item.level}</span>}
            {itemAlarm && (
              <AlarmMark
                priority={itemAlarm.priority}
                count={itemAlarm.count}
                unack={itemAlarm.unack}
                compact
              />
            )}
            {renderBadge(item)}
            {hasChildren && (
              <ChevronRight
                size={14}
                style={{ transform: childrenOpen ? 'rotate(90deg)' : undefined }}
              />
            )}
          </span>
        </button>
        {hasChildren && childrenOpen && (
          <div className="forge-sidenav-children">
            {item.children!.map((child) => renderSectionItem(child, sectionId))}
          </div>
        )}
      </React.Fragment>
    )
  }

  const emitted = emit({ classes: ['forge-root', 'forge-sidenav', collapsed ? 'is-collapsed' : ''] })
  const navVars: Record<string, string> = {
    '--sn-row-height': `${touchPx}px`,
  }
  if (iconCfg.color) navVars['--sn-icon-color'] = iconCfg.color
  if (iconCfg.activeColor) navVars['--sn-icon-active-color'] = iconCfg.activeColor
  if (iconCfg.radius) navVars['--sn-icon-radius'] = iconCfg.radius

  return (
    <nav
      {...emitted}
      aria-label={`${props.title || 'Plant'} navigation`}
      data-testid="forge-side-nav"
      data-mode={mode}
      data-motion={props.motion === 'none' ? 'none' : 'smooth'}
      data-collapsed={collapsed ? 'true' : 'false'}
      data-active-style={activeStyle}
      data-surface={surface}
      data-brand-style={brandIconStyle}
      data-icon-container={iconContainer}
      style={{
        ...(emitted.style ?? {}),
        ...navVars,
        width: navWidth,
      }}
      onKeyDown={(e) => {
        if (
          mode === 'drilldown' &&
          e.key === 'Backspace' &&
          !searchOpen &&
          stack.length > 1 &&
          document.activeElement?.tagName !== 'INPUT'
        ) {
          e.preventDefault()
          drillToStackIndex(stack.length - 2)
        }
      }}
    >
      {/* Header */}
      {showHeader && (
        <div className={`forge-sidenav-header ${slotHeaderCls}`.trim()}>
          {!collapsed ? (
            <>
              <div className="forge-sidenav-brand">
                {renderBrandGraphic(16)}
                <span className="forge-sidenav-brand-title">{props.title || 'Plant'}</span>
                {props.siteCode && <span className="forge-sidenav-site-badge">{props.siteCode}</span>}
              </div>
              {props.collapsible !== false && (
                <button
                  type="button"
                  className="forge-sidenav-icon-btn"
                  aria-label="Collapse sidebar"
                  data-testid="forge-sidenav-collapse-btn"
                  onClick={() => setCollapsedState(true)}
                >
                  <PanelLeftClose size={16} strokeWidth={iconStrokeWidth} />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              className="forge-sidenav-brand-icon"
              style={{ cursor: 'pointer' }}
              aria-label="Expand sidebar"
              data-testid="forge-sidenav-expand-btn"
              onClick={() => setCollapsedState(false)}
            >
              {props.brandLogoUrl ? (
                <img src={props.brandLogoUrl} alt="" style={{ width: 18, height: 18, objectFit: 'contain' }} />
              ) : (
                renderIcon(brandIconName || 'panel-left', 16, iconStrokeWidth)
              )}
            </button>
          )}
        </div>
      )}

      {/* Search Trigger */}
      {props.searchable !== false && (
        <div className={`forge-sidenav-search-wrap ${slotSearchCls}`.trim()}>
          {!collapsed ? (
            <button
              type="button"
              className="forge-sidenav-search-trigger"
              data-testid="forge-sidenav-search-trigger"
              onClick={() => {
                setSearchOpen(true)
                setSearchQuery('')
                setFocusedIdx(0)
              }}
            >
              <span className="forge-sidenav-search-left">
                <Search size={14} />
                <span>{props.searchPlaceholder || 'Search pages'}</span>
              </span>
              <span className="forge-sidenav-kbd">
                Ctrl {(props.searchHotkey || 'K').toUpperCase()}
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="forge-sidenav-rail-btn"
              style={{ margin: '0 auto', display: 'flex' }}
              aria-label={props.searchPlaceholder || 'Search pages'}
              data-testid="forge-sidenav-search-trigger"
              onClick={() => {
                setSearchOpen(true)
                setSearchQuery('')
                setFocusedIdx(0)
              }}
            >
              <Search size={16} />
            </button>
          )}
        </div>
      )}

      {/* ISA-101 Alarm Summary Bar */}
      {!collapsed && props.showAlarmSummary && (
        <div className="forge-sidenav-alarm-summary" data-testid="forge-sidenav-alarm-summary">
          <div className="forge-sidenav-alarm-summary-counts">
            {(['p1', 'p2', 'p3', 'p4', 'diagnostic'] as AlarmPriority[]).map((pri) => (
              <AlarmMark key={pri} priority={pri} count={alarmSummary[pri]} compact />
            ))}
          </div>
          <button
            type="button"
            className="forge-sidenav-alarm-link"
            data-testid="forge-sidenav-alarm-list-btn"
            onClick={() =>
              componentEvents.fireComponentEvent('onAlarmListClick', {
                summary: alarmSummary,
              })
            }
          >
            <span>Alarm list</span>
            <ChevronRight size={13} />
          </button>
        </div>
      )}

      {/* Body */}
      <div className="forge-sidenav-body">
        {collapsed ? (
          /* Collapsed Icon Rail (one icon per section, hover/click opens flyout) */
          <div className="forge-sidenav-rail-list" data-testid="forge-sidenav-rail">
            {sections.map((sec) => {
              const secAlarm = mergeAlarmStates(sec.items.map((i) => resolveItemAlarm(i, alarms)))
              const isActiveSec = sec.id === activeSectionId
              return (
                <div key={sec.id} className="forge-sidenav-rail-item">
                  <button
                    type="button"
                    className={`forge-sidenav-rail-btn ${isActiveSec ? 'is-active' : ''}`}
                    aria-label={sec.title}
                    title={sec.title}
                    data-testid={`forge-sidenav-rail-${sec.id}`}
                    onMouseEnter={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      setFlyout((prev) =>
                        prev?.section.id === sec.id && prev.pinned
                          ? prev
                          : { section: sec, top: rect.top, left: rect.right + 8, pinned: false },
                      )
                    }}
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      setFlyout((prev) =>
                        prev?.section.id === sec.id && prev.pinned
                          ? null
                          : { section: sec, top: rect.top, left: rect.right + 8, pinned: true },
                      )
                    }}
                  >
                    {renderIcon(
                      sec.icon || sec.items[0]?.icon || 'layout-dashboard',
                      Math.max(17, iconSize),
                      iconStrokeWidth,
                    )}
                    {secAlarm && (
                      <span
                        className="forge-sidenav-rail-dot"
                        style={{ background: dotColorForPriority(secAlarm.priority) }}
                      />
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        ) : mode === 'drilldown' && currentNode ? (
          /* ISA-95 Drilldown Drawer Mode */
          <div data-testid="forge-sidenav-drilldown">
            {parentStack.length > 0 && (
              <div className="forge-sidenav-stack">
                {parentStack.map((ancestor, idx) => {
                  const ancAlarm = rollupAlarmsForPath(alarms, ancestor.path)
                  return (
                    <button
                      key={`${ancestor.id}-${idx}`}
                      type="button"
                      className="forge-sidenav-stack-row"
                      data-testid={`forge-sidenav-stack-${ancestor.id}`}
                      onClick={() => drillToStackIndex(idx)}
                    >
                      <span className="forge-sidenav-item-main">
                        <ChevronLeft size={14} />
                        <span className="forge-sidenav-stack-kind">{ancestor.kind}</span>
                        <span className="forge-sidenav-item-label">{ancestor.label}</span>
                      </span>
                      {ancAlarm && (
                        <AlarmMark
                          priority={ancAlarm.priority}
                          count={ancAlarm.count}
                          unack={ancAlarm.unack}
                          compact
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            <div className="forge-sidenav-level-head">
              <div className="forge-sidenav-level-title">{currentNode.label}</div>
              {currentNode.subtitle && (
                <div className="forge-sidenav-level-sub">{currentNode.subtitle}</div>
              )}
            </div>

            {/* First Row: current level's primary display */}
            {currentNode.display && (
              <div className="forge-sidenav-section-items" style={{ marginBottom: 6 }}>
                <button
                  type="button"
                  className={`forge-sidenav-item ${activePath === currentNode.path ? 'is-active' : ''}`}
                  data-testid={`forge-sidenav-display-${currentNode.id}`}
                  onClick={() =>
                    emitNavigate({
                      id: currentNode.id,
                      label: currentNode.display!.label || currentNode.label,
                      path: currentNode.path,
                      view: currentNode.display!.view,
                      params: currentNode.display!.params,
                      level: currentNode.display!.level,
                      kind: currentNode.kind,
                    })
                  }
                >
                  <span className="forge-sidenav-item-label">
                    {currentNode.display.label || `${currentNode.label} overview`}
                  </span>
                  <span className="forge-sidenav-item-right">
                    {activePath === currentNode.path && (
                      <span className="forge-sidenav-here-chip">HERE</span>
                    )}
                    {currentNode.display.level && (
                      <span className="forge-sidenav-level-tag">{currentNode.display.level}</span>
                    )}
                  </span>
                </button>
              </div>
            )}

            {/* Sections inside current drilldown level (list or 2-column grid) */}
            {(currentNode.sections ?? []).map((sec, sIdx) => (
              <div key={sec.id || `${currentNode.id}-sec-${sIdx}`} className="forge-sidenav-section">
                <div className="forge-sidenav-section-head" style={{ cursor: 'default' }}>
                  <span>{sec.title}</span>
                </div>
                {sec.layout === 'grid' ? (
                  <div className="forge-sidenav-grid">
                    {(sec.items ?? []).map((entry, idx) => {
                      const isNode = isHierarchyNode(entry)
                      const nodeAlarm = isNode ? rollupAlarmsForPath(alarms, entry.path) : null
                      const isHere = Boolean(isNode && entry.path && entry.path === activePath)
                      return (
                        <button
                          key={entry.id || `${sec.title}-${idx}`}
                          type="button"
                          disabled={Boolean(entry.disabled)}
                          className={`forge-sidenav-grid-tile ${isHere ? 'is-active' : ''}`}
                          data-testid={`forge-sidenav-grid-${entry.id || idx}`}
                          onClick={() => {
                            if (isNode && entry.kind !== 'cm' && entry.sections?.length) {
                              drillIntoNode(entry)
                            } else if (entry.display) {
                              emitNavigate({
                                id: entry.id || entry.label,
                                label: entry.label,
                                path: isNode ? entry.path : undefined,
                                view: entry.display.view,
                                params: entry.display.params,
                                level: entry.display.level,
                                kind: isNode ? entry.kind : 'link',
                              })
                            }
                          }}
                        >
                          <span className="forge-sidenav-item-label">{entry.label}</span>
                          <span className="forge-sidenav-item-right">
                            {nodeAlarm && (
                              <AlarmMark
                                priority={nodeAlarm.priority}
                                count={nodeAlarm.count}
                                unack={nodeAlarm.unack}
                                compact
                              />
                            )}
                            {isNode && entry.kind !== 'cm' && entry.sections?.length ? (
                              <ChevronRight size={13} />
                            ) : null}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="forge-sidenav-section-items">
                    {(sec.items ?? []).map((entry, idx) => {
                      const isNode = isHierarchyNode(entry)
                      const canDrill = Boolean(isNode && entry.kind !== 'cm' && entry.sections?.length)
                      const nodeAlarm = isNode ? rollupAlarmsForPath(alarms, entry.path) : null
                      const isHere = Boolean(isNode && entry.path && entry.path === activePath)
                      const display = entry.display
                      return (
                        <button
                          key={entry.id || `${sec.title}-${idx}`}
                          type="button"
                          disabled={Boolean(entry.disabled)}
                          className={`forge-sidenav-item ${isHere ? 'is-active' : ''}`}
                          data-testid={`forge-sidenav-node-${entry.id || idx}`}
                          onClick={() => {
                            if (canDrill && isNode) {
                              drillIntoNode(entry)
                            } else if (display) {
                              emitNavigate({
                                id: entry.id || entry.label,
                                label: entry.label,
                                path: isNode ? entry.path : undefined,
                                view: display.view,
                                params: display.params,
                                level: display.level,
                                kind: isNode ? entry.kind : 'link',
                              })
                            }
                          }}
                        >
                          <span className="forge-sidenav-item-text">
                            <span className="forge-sidenav-item-label">{entry.label}</span>
                            {entry.subtitle && (
                              <span className="forge-sidenav-item-sub">{entry.subtitle}</span>
                            )}
                          </span>
                          <span className="forge-sidenav-item-right">
                            {isHere && <span className="forge-sidenav-here-chip">HERE</span>}
                            {nodeAlarm && (
                              <AlarmMark
                                priority={nodeAlarm.priority}
                                count={nodeAlarm.count}
                                unack={nodeAlarm.unack}
                                compact
                              />
                            )}
                            {!canDrill && display?.level && (
                              <span className="forge-sidenav-level-tag">{display.level}</span>
                            )}
                            {canDrill && <ChevronRight size={14} />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* Classic Sticky Collapsible Sections Mode */
          sections.map((sec) => {
            const isFolded = Boolean(foldedSections[sec.id]) && sec.id !== activeSectionId
            return (
              <div key={sec.id} className="forge-sidenav-section" data-testid={`forge-sidenav-section-${sec.id}`}>
                <button
                  type="button"
                  className={`forge-sidenav-section-head ${slotSectionHeadCls}`.trim()}
                  aria-expanded={!isFolded}
                  data-testid={`forge-sidenav-section-head-${sec.id}`}
                  onClick={() => toggleSectionFold(sec.id)}
                >
                  <span>{sec.title}</span>
                  <ChevronDown
                    size={13}
                    style={{ transform: isFolded ? 'rotate(-90deg)' : undefined }}
                  />
                </button>
                {!isFolded && (
                  <div className="forge-sidenav-section-items">
                    {(sec.items ?? []).map((item) => renderSectionItem(item, sec.id))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Collapsed Rail Hover/Click Flyout */}
      {collapsed && flyout && (
        <div
          className="forge-root forge-sidenav-flyout"
          style={{ top: Math.max(8, Math.min(flyout.top, window.innerHeight - 280)), left: flyout.left }}
          data-testid="forge-sidenav-flyout"
          onMouseLeave={() => {
            if (!flyout.pinned) setFlyout(null)
          }}
        >
          <div className="forge-sidenav-flyout-title">{flyout.section.title}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {flyout.section.items.map((item) => renderSectionItem(item, flyout.section.id))}
          </div>
        </div>
      )}

      {/* Pinned Footer */}
      {(props.collapsible !== false || footerItems.length > 0) && (
        <div className={`forge-sidenav-footer ${slotFooterCls}`.trim()}>
          {props.collapsible !== false && (
            <button
              type="button"
              className={collapsed ? 'forge-sidenav-rail-btn' : `forge-sidenav-item ${slotItemCls}`.trim()}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand' : 'Collapse'}
              data-testid="forge-sidenav-footer-collapse"
              onClick={() => setCollapsedState(!collapsed)}
            >
              <span className="forge-sidenav-item-main" style={collapsed ? { justifyContent: 'center' } : undefined}>
                <span className={`forge-sidenav-item-icon ${slotIconCls}`.trim()}>
                  {collapsed ? (
                    <PanelLeftOpen size={iconSize} strokeWidth={iconStrokeWidth} />
                  ) : (
                    <PanelLeftClose size={iconSize} strokeWidth={iconStrokeWidth} />
                  )}
                </span>
                {!collapsed && <span className="forge-sidenav-item-label">Collapse</span>}
              </span>
            </button>
          )}
          {footerItems.map((fi) => (
            <button
              key={fi.id}
              type="button"
              disabled={Boolean(fi.disabled)}
              className={collapsed ? 'forge-sidenav-rail-btn' : `forge-sidenav-item ${slotItemCls}`.trim()}
              title={fi.label}
              data-testid={`forge-sidenav-footer-${fi.id}`}
              onClick={() =>
                componentEvents.fireComponentEvent('onFooterClick', {
                  id: fi.id,
                  label: fi.label,
                  url: fi.url ?? '',
                })
              }
            >
              <span className="forge-sidenav-item-main" style={collapsed ? { justifyContent: 'center' } : undefined}>
                {showIcons && fi.icon && (
                  <span
                    className={`forge-sidenav-item-icon ${slotIconCls}`.trim()}
                    style={fi.iconColor ? { color: fi.iconColor } : undefined}
                  >
                    {renderIcon(fi.icon, iconSize, iconStrokeWidth)}
                  </span>
                )}
                {!collapsed && <span className="forge-sidenav-item-label">{fi.label}</span>}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Built-in Ctrl+K / Cmd+K Quick Search Modal */}
      {searchOpen && (
        <div
          className="forge-sidenav-search-overlay"
          data-testid="forge-sidenav-search-modal"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="forge-sidenav-search-dialog"
            role="dialog"
            aria-label="Search navigation"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="forge-sidenav-search-input-row">
              <Search size={16} />
              <input
                type="text"
                autoFocus
                className="forge-sidenav-search-input"
                placeholder={`${props.searchPlaceholder || 'Search pages'}...`}
                value={searchQuery}
                data-testid="forge-sidenav-search-input"
                onChange={(e) => {
                  setSearchQuery(e.target.value)
                  setFocusedIdx(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setFocusedIdx((i) => Math.min(i + 1, Math.max(0, filteredSearch.length - 1)))
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setFocusedIdx((i) => Math.max(0, i - 1))
                  } else if (e.key === 'Enter' && filteredSearch[focusedIdx]) {
                    e.preventDefault()
                    const chosen = filteredSearch[focusedIdx]
                    if (!chosen.disabled) {
                      emitNavigate(chosen)
                    }
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    setSearchOpen(false)
                  }
                }}
              />
              <button
                type="button"
                className="forge-sidenav-icon-btn"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <div className="forge-sidenav-search-results">
              {filteredSearch.length === 0 ? (
                <div className="forge-sidenav-search-empty">No matching pages or equipment found.</div>
              ) : (
                filteredSearch.map((entry, idx) => (
                  <button
                    key={entry.key}
                    type="button"
                    disabled={Boolean(entry.disabled)}
                    className={`forge-sidenav-search-result ${idx === focusedIdx ? 'is-focused' : ''}`}
                    data-testid={`forge-sidenav-search-result-${idx}`}
                    onMouseEnter={() => setFocusedIdx(idx)}
                    onClick={() => emitNavigate(entry)}
                  >
                    <span className="forge-sidenav-item-text">
                      <span className="forge-sidenav-item-label">{entry.label}</span>
                      <span className="forge-sidenav-item-sub">
                        {entry.group}
                        {entry.subtitle && entry.subtitle !== entry.group ? ` · ${entry.subtitle}` : ''}
                      </span>
                    </span>
                    <span className="forge-sidenav-item-right">
                      {entry.alarm && (
                        <AlarmMark
                          priority={entry.alarm.priority}
                          count={entry.alarm.count}
                          unack={entry.alarm.unack}
                          compact
                        />
                      )}
                      {entry.level && <span className="forge-sidenav-level-tag">{entry.level}</span>}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}

export class SideNavMeta implements ComponentMeta {
  getComponentType(): string {
    return SIDE_NAV_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return SideNavComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 260, height: 640 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new ForgeBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): SideNavProps {
    return {
      mode: (tree.readString('mode', 'sections') as 'sections' | 'drilldown') ?? 'sections',
      title: tree.readString('title', 'Plant'),
      siteCode: tree.readString('siteCode', 'PL01'),
      showHeader: tree.readBoolean('showHeader', true),
      brandIcon: tree.readString('brandIcon', 'layers'),
      brandLogoUrl: tree.readString('brandLogoUrl', ''),
      brandIconStyle:
        (tree.readString('brandIconStyle', 'tinted') as SideNavProps['brandIconStyle']) ?? 'tinted',
      activeStyle:
        (tree.readString('activeStyle', 'left-bar') as SideNavProps['activeStyle']) ?? 'left-bar',
      surface: (tree.readString('surface', 'default') as SideNavProps['surface']) ?? 'default',
      iconStyle: (tree.read('iconStyle', {}) as SideNavIconStyleSpec) ?? {},
      classNames: (tree.read('classNames', {}) as SideNavClassNamesSpec) ?? {},
      activeItemId: tree.readString('activeItemId', ''),
      activePath: tree.readString('activePath', ''),
      autoMatchUrl: tree.readBoolean('autoMatchUrl', true),
      collapsed: tree.readBoolean('collapsed', false),
      collapsible: tree.readBoolean('collapsible', true),
      collapseBreakpoint: tree.readNumber('collapseBreakpoint', 0),
      expandedWidth: tree.readString('expandedWidth', '260px'),
      railWidth: tree.readString('railWidth', '58px'),
      searchable: tree.readBoolean('searchable', true),
      searchPlaceholder: tree.readString('searchPlaceholder', 'Search pages'),
      searchHotkey: tree.readString('searchHotkey', 'k'),
      showAlarmSummary: tree.readBoolean('showAlarmSummary', false),
      motion: (tree.readString('motion', 'smooth') as 'smooth' | 'none') ?? 'smooth',
      touchTargetPx: tree.readNumber('touchTargetPx', 36),
      storageKey: tree.readString('storageKey', 'forge-side-nav'),
      sections: (tree.readArray('sections', []) as SideNavSectionSpec[]) ?? [],
      hierarchy: (tree.read('hierarchy', {}) as Record<string, unknown>) ?? {},
      alarms: (tree.read('alarms', {}) as Record<string, unknown>) ?? {},
      footerItems: (tree.readArray('footerItems', []) as SideNavFooterItemSpec[]) ?? [],
    }
  }
}
