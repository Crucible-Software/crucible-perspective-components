import React, { useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { format } from 'date-fns'
import '@/shared/theme.css'
import './gantt.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const GANTT_COMPONENT_TYPE = 'crucible.ui.gantt'

export interface GanttResource {
  id: string
  label: string
  group?: string
}

export interface GanttTask {
  id: string
  resourceId: string
  title: string
  startMs: number
  endMs: number
  progress?: number
  status?: 'planned' | 'active' | 'completed' | 'delayed' | 'faulted'
  color?: string
  meta?: Record<string, unknown>
}

export type GanttScale = 'hour' | 'day' | 'week'

export interface GanttChartProps {
  resources: GanttResource[]
  tasks: GanttTask[]
  startMs: number | null
  endMs: number | null
  scale: GanttScale
  showNowLine: boolean
  showProgress: boolean
  rowHeight: number
}

const SCALE_STEP_MS: Record<GanttScale, number> = {
  hour: 3600_000,
  day: 86_400_000,
  week: 7 * 86_400_000,
}

export function GanttChartComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<GanttChartProps>) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [scale, setScale] = useState<GanttScale>(props.scale || 'day')

  const tasks = useMemo(() => (Array.isArray(props.tasks) ? props.tasks : []), [props.tasks])
  const resources = useMemo(
    () => (Array.isArray(props.resources) ? props.resources : []),
    [props.resources],
  )

  const { windowStart, windowEnd } = useMemo(() => {
    if (typeof props.startMs === 'number' && typeof props.endMs === 'number' && props.endMs > props.startMs) {
      return { windowStart: props.startMs, windowEnd: props.endMs }
    }
    if (tasks.length > 0) {
      const minT = Math.min(...tasks.map((t) => t.startMs))
      const maxT = Math.max(...tasks.map((t) => t.endMs))
      const pad = SCALE_STEP_MS[scale]
      return { windowStart: minT - pad, windowEnd: maxT + pad }
    }
    const now = Date.now()
    return { windowStart: now - 6 * SCALE_STEP_MS[scale], windowEnd: now + 6 * SCALE_STEP_MS[scale] }
  }, [props.startMs, props.endMs, tasks, scale])

  const spanMs = Math.max(1, windowEnd - windowStart)

  const ticks = useMemo(() => {
    const step = SCALE_STEP_MS[scale]
    const list: Array<{ ts: number; pct: number; label: string }> = []
    const first = Math.ceil(windowStart / step) * step
    for (let ts = first; ts <= windowEnd && list.length < 48; ts += step) {
      const pct = ((ts - windowStart) / spanMs) * 100
      const label =
        scale === 'hour'
          ? format(new Date(ts), 'HH:mm')
          : scale === 'day'
            ? format(new Date(ts), 'MMM d')
            : format(new Date(ts), 'MMM d')
      list.push({ ts, pct, label })
    }
    return list
  }, [windowStart, windowEnd, spanMs, scale])

  const handleScaleChange = (next: GanttScale) => {
    setScale(next)
    store?.props.write('scale', next)
    componentEvents.fireComponentEvent('onScaleChange', { scale: next })
  }

  useCrucibleBridge(store, () => ({
    setScale: (a: { scale?: GanttScale } = {}) => {
      if (a.scale === 'hour' || a.scale === 'day' || a.scale === 'week') {
        handleScaleChange(a.scale)
      }
    },
    scrollToTime: (a: { timestampMs?: number } = {}) => {
      if (typeof a.timestampMs !== 'number' || !scrollRef.current) return
      const ratio = Math.max(0, Math.min(1, (a.timestampMs - windowStart) / spanMs))
      scrollRef.current.scrollLeft = ratio * scrollRef.current.scrollWidth
    },
    getVisibleTasks: () => tasks.filter((t) => t.endMs >= windowStart && t.startMs <= windowEnd),
  }))

  const nowPct = ((Date.now() - windowStart) / spanMs) * 100
  const showNow = props.showNowLine && nowPct >= 0 && nowPct <= 100

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-gantt'] })} data-testid="crucible-gantt">
      <div className="crucible-gantt-toolbar">
        <span style={{ fontWeight: 700 }}>
          {format(new Date(windowStart), 'MMM d, HH:mm')} → {format(new Date(windowEnd), 'MMM d, HH:mm')}
        </span>
        <div className="crucible-gantt-scales">
          {(['hour', 'day', 'week'] as GanttScale[]).map((s) => (
            <button
              key={s}
              type="button"
              className={`crucible-btn ${scale === s ? 'crucible-btn-primary' : ''}`}
              onClick={() => handleScaleChange(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div ref={scrollRef} className="crucible-gantt-scroll">
        <div className="crucible-gantt-grid">
          <div className="crucible-gantt-header">
            <div className="crucible-gantt-res-col">Resource</div>
            <div className="crucible-gantt-timeline">
              {ticks.map((t) => (
                <div key={t.ts} className="crucible-gantt-tick" style={{ left: `${t.pct}%` }}>
                  {t.label}
                </div>
              ))}
            </div>
          </div>

          {resources.map((res) => {
            const rowTasks = tasks.filter((t) => t.resourceId === res.id)
            return (
              <div key={res.id} className="crucible-gantt-row" style={{ height: props.rowHeight || 44 }}>
                <div className="crucible-gantt-res-col">
                  <span>{res.label}</span>
                  {res.group && (
                    <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--crucible-text-muted)' }}>
                      {res.group}
                    </span>
                  )}
                </div>
                <div
                  className="crucible-gantt-lane"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect()
                    const pct = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0
                    const ts = Math.round(windowStart + pct * spanMs)
                    componentEvents.fireComponentEvent('onSlotClick', {
                      resourceId: res.id,
                      timestampMs: ts,
                    })
                  }}
                >
                  {showNow && <div className="crucible-gantt-now" style={{ left: `${nowPct}%` }} />}
                  {rowTasks.map((task) => {
                    const leftPct = Math.max(0, ((task.startMs - windowStart) / spanMs) * 100)
                    const rightPct = Math.min(100, ((task.endMs - windowStart) / spanMs) * 100)
                    const widthPct = Math.max(1.5, rightPct - leftPct)
                    return (
                      <div
                        key={task.id}
                        className={`crucible-gantt-bar status-${task.status || 'active'}`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: task.color || undefined,
                        }}
                        title={`${task.title} (${task.progress ?? 0}%)`}
                        onClick={(e) => {
                          e.stopPropagation()
                          componentEvents.fireComponentEvent('onTaskClick', {
                            id: task.id,
                            resourceId: task.resourceId,
                            title: task.title,
                            startMs: task.startMs,
                            endMs: task.endMs,
                            progress: task.progress ?? 0,
                            status: task.status ?? 'active',
                            meta: task.meta ?? {},
                          })
                        }}
                      >
                        {props.showProgress && typeof task.progress === 'number' && (
                          <div className="crucible-gantt-progress" style={{ width: `${Math.min(100, Math.max(0, task.progress))}%` }} />
                        )}
                        <span style={{ position: 'relative', zIndex: 1 }}>{task.title}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export class GanttChartMeta implements ComponentMeta {
  getComponentType(): string {
    return GANTT_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return GanttChartComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 760, height: 280 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): GanttChartProps {
    const startRaw = tree.read('startMs', null)
    const endRaw = tree.read('endMs', null)
    const scaleRaw = tree.readString('scale', 'day')
    return {
      resources: (tree.readArray('resources', []) as unknown as GanttResource[]) ?? [],
      tasks: (tree.readArray('tasks', []) as unknown as GanttTask[]) ?? [],
      startMs: typeof startRaw === 'number' ? startRaw : null,
      endMs: typeof endRaw === 'number' ? endRaw : null,
      scale: scaleRaw === 'hour' || scaleRaw === 'week' ? scaleRaw : 'day',
      showNowLine: tree.readBoolean('showNowLine', true),
      showProgress: tree.readBoolean('showProgress', true),
      rowHeight: tree.readNumber('rowHeight', 44),
    }
  }
}
