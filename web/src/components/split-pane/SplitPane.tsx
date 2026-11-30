import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { Group, Layout, Panel, Separator, useGroupRef } from 'react-resizable-panels'
import '@/shared/theme.css'
import './split-pane.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const SPLIT_PANE_COMPONENT_TYPE = 'crucible.ui.split-pane'

export interface SplitPanePanelConfig {
  id: string
  title?: string
  viewPath?: string
  viewParams?: Record<string, unknown>
  defaultSize?: number | string
  minSize?: number | string
  maxSize?: number | string
  collapsible?: boolean
}

export interface SplitPaneProps {
  direction: 'horizontal' | 'vertical'
  panels: SplitPanePanelConfig[]
  autoSaveId: string
  showPanelHeaders: boolean
}

function toSizeString(value: number | string | undefined): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'number') return `${value}%`
  return value
}

function defaultSizesFor(panels: SplitPanePanelConfig[]): number[] {
  if (panels.length === 0) return []
  const fallback = 100 / panels.length
  return panels.map((p) => {
    if (typeof p.defaultSize === 'number') return p.defaultSize
    if (typeof p.defaultSize === 'string') {
      const parsed = parseFloat(p.defaultSize)
      if (!Number.isNaN(parsed)) return parsed
    }
    return fallback
  })
}

export function SplitPaneComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<SplitPaneProps>) {
  const orientation: 'horizontal' | 'vertical' =
    props.direction === 'vertical' ? 'vertical' : 'horizontal'

  const panels = useMemo<SplitPanePanelConfig[]>(() => {
    const raw = Array.isArray(props.panels) && props.panels.length > 0
      ? props.panels
      : [
          { id: 'left', title: 'Primary View', defaultSize: 50, minSize: 20 },
          { id: 'right', title: 'Detail View', defaultSize: 50, minSize: 20 },
        ]
    return raw.map((panel, idx) => ({
      ...panel,
      id: panel.id || `panel-${idx}`,
    }))
  }, [props.panels])

  const groupRef = useGroupRef()
  const storageKey = props.autoSaveId ? `crucible-split-pane:${props.autoSaveId}` : ''

  const [sizes, setSizes] = useState<number[]>(() => {
    if (storageKey && typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem(storageKey)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed) && parsed.length === panels.length) {
            return parsed.map((n) => Number(n))
          }
        }
      } catch {
        // Ignore storage read failures in restricted frames.
      }
    }
    return defaultSizesFor(panels)
  })

  const sizesRef = useRef<number[]>(sizes)
  sizesRef.current = sizes

  const defaultLayout = useMemo<Layout | undefined>(() => {
    if (sizes.length !== panels.length) return undefined
    const total = sizes.reduce((sum, n) => sum + (Number.isFinite(n) ? n : 0), 0)
    if (total <= 0) return undefined
    const layout: Layout = {}
    panels.forEach((p, idx) => {
      layout[p.id] = Math.round(((sizes[idx] / total) * 100) * 100) / 100
    })
    return layout
  }, [panels, sizes])

  useEffect(() => {
    if (sizesRef.current.length !== panels.length) {
      setSizes(defaultSizesFor(panels))
    }
  }, [panels])

  const handleLayoutChanged = useCallback(
    (layout: Layout) => {
      const next = panels.map((p, idx) => {
        const val = layout[p.id]
        return typeof val === 'number' && Number.isFinite(val)
          ? Math.round(val * 10) / 10
          : sizesRef.current[idx] ?? Math.round((100 / panels.length) * 10) / 10
      })
      setSizes(next)
      if (storageKey && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {
          // Ignore storage write failures.
        }
      }
      componentEvents.fireComponentEvent('onLayout', {
        sizes: next,
        layout,
      })
    },
    [componentEvents, panels, storageKey],
  )

  useCrucibleBridge(store, () => ({
    getSizes: () => {
      const currentLayout = groupRef.current?.getLayout?.()
      if (currentLayout) {
        return panels.map((p, idx) => currentLayout[p.id] ?? sizesRef.current[idx] ?? 0)
      }
      return sizesRef.current
    },
    setSizes: (args: Record<string, unknown>) => {
      const raw = args.sizes
      if (!Array.isArray(raw) || raw.length === 0) return sizesRef.current
      const nums = raw.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 0)
      if (nums.length !== panels.length) return sizesRef.current
      const total = nums.reduce((acc, n) => acc + n, 0)
      if (total <= 0) return sizesRef.current
      const normalized = nums.map((n) => (n / total) * 100)
      const nextLayout: Layout = {}
      panels.forEach((p, idx) => {
        nextLayout[p.id] = normalized[idx]
      })
      groupRef.current?.setLayout?.(nextLayout)
      setSizes(normalized.map((n) => Math.round(n * 10) / 10))
      return normalized
    },
  }))

  const showHeaders = props.showPanelHeaders !== false

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-split-pane'] })} data-testid="crucible-split-pane">
      <Group
        className="crucible-split-group"
        orientation={orientation}
        groupRef={groupRef}
        defaultLayout={defaultLayout}
        onLayoutChanged={handleLayoutChanged}
      >
        {panels.map((panel, idx) => {
          const currentPct = sizes[idx]
          return (
            <React.Fragment key={panel.id}>
              {idx > 0 && (
                <Separator
                  className={`crucible-split-separator crucible-split-separator-${orientation}`}
                  aria-label={`Resize ${panels[idx - 1]?.title || panels[idx - 1]?.id} and ${panel.title || panel.id}`}
                >
                  <span className="crucible-split-grip" />
                </Separator>
              )}
              <Panel
                id={panel.id}
                defaultSize={toSizeString(panel.defaultSize ?? 100 / panels.length)}
                minSize={toSizeString(panel.minSize ?? 15)}
                maxSize={toSizeString(panel.maxSize)}
                collapsible={Boolean(panel.collapsible)}
              >
                <div className="crucible-split-panel" data-panel-id={panel.id}>
                  {showHeaders && (
                    <div className="crucible-split-panel-header">
                      <span>{panel.title || panel.id}</span>
                      {typeof currentPct === 'number' && Number.isFinite(currentPct) && (
                        <span className="crucible-split-panel-size">{Math.round(currentPct)}%</span>
                      )}
                    </div>
                  )}
                  <div className="crucible-split-panel-body">
                    <EmbeddedPerspectiveView
                      store={store}
                      viewPath={panel.viewPath || ''}
                      viewParams={panel.viewParams}
                      slotId={`split-${panel.id}`}
                    />
                  </div>
                </div>
              </Panel>
            </React.Fragment>
          )
        })}
      </Group>
    </div>
  )
}

export class SplitPaneMeta implements ComponentMeta {
  getComponentType(): string {
    return SPLIT_PANE_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return SplitPaneComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 760, height: 320 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): SplitPaneProps {
    return {
      direction: (tree.readString('direction', 'horizontal') as 'horizontal' | 'vertical') ?? 'horizontal',
      panels: (tree.readArray('panels', []) as SplitPanePanelConfig[]) ?? [],
      autoSaveId: tree.readString('autoSaveId', ''),
      showPanelHeaders: tree.readBoolean('showPanelHeaders', true),
    }
  }
}
