import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  Calendar as BigCalendar,
  dateFnsLocalizer,
  SlotInfo,
  View as CalendarView,
} from 'react-big-calendar'
import withDragAndDrop, {
  EventInteractionArgs,
} from 'react-big-calendar/lib/addons/dragAndDrop'
import { DndProvider } from 'react-dnd'
import { HTML5Backend } from 'react-dnd-html5-backend'
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  getDay,
  parse,
  startOfMonth,
  startOfWeek,
  subDays,
} from 'date-fns'
import { enUS } from 'date-fns/locale'
import { rrulestr } from 'rrule'
import '@/shared/theme.css'
import './calendar.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const CALENDAR_COMPONENT_TYPE = 'crucible.ui.calendar'

export interface CalendarEventInput {
  id: string
  title: string
  startMs: number
  endMs: number
  allDay?: boolean
  resourceId?: string | number
  color?: string
  rrule?: string
  exdates?: number[]
  meta?: Record<string, unknown>
}

export interface CalendarResource {
  id: string | number
  title: string
}

export interface CalendarProps {
  events: CalendarEventInput[]
  resources: CalendarResource[]
  view: CalendarView
  dateMs: number | null
  visibleStartMs: number | null
  visibleEndMs: number | null
  draggable: boolean
  resizable: boolean
  selectable: boolean
  stepMinutes: number
  maxRecurrenceInstances: number
}

interface ExpandedEvent {
  id: string
  seriesId: string
  title: string
  start: Date
  end: Date
  allDay?: boolean
  resourceId?: string | number
  color?: string
  isRecurring: boolean
  occurrenceStartMs: number
  meta?: Record<string, unknown>
}

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: () => startOfWeek(new Date(), { weekStartsOn: 0 }),
  getDay,
  locales: { 'en-US': enUS },
})

const DnDCalendar = withDragAndDrop<ExpandedEvent, CalendarResource>(BigCalendar)

function computeWindowBounds(date: Date, view: CalendarView): { start: Date; end: Date } {
  if (view === 'month') {
    return {
      start: subDays(startOfWeek(startOfMonth(date)), 1),
      end: addDays(endOfWeek(endOfMonth(date)), 1),
    }
  }
  if (view === 'day') {
    const s = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    return { start: s, end: addDays(s, 1) }
  }
  if (view === 'agenda') {
    const s = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    return { start: s, end: addDays(s, 31) }
  }
  return {
    start: startOfWeek(date),
    end: addDays(endOfWeek(date), 1),
  }
}

export function expandCalendarEvents(
  events: CalendarEventInput[],
  windowStart: Date,
  windowEnd: Date,
  maxInstances: number,
): ExpandedEvent[] {
  const out: ExpandedEvent[] = []
  const cap = Math.max(1, maxInstances || 500)

  for (const evt of events) {
    const duration = Math.max(60_000, evt.endMs - evt.startMs)
    if (!evt.rrule) {
      out.push({
        id: evt.id,
        seriesId: evt.id,
        title: evt.title,
        start: new Date(evt.startMs),
        end: new Date(evt.endMs),
        allDay: evt.allDay,
        resourceId: evt.resourceId,
        color: evt.color,
        isRecurring: false,
        occurrenceStartMs: evt.startMs,
        meta: evt.meta,
      })
      continue
    }

    try {
      const rule = rrulestr(evt.rrule, { dtstart: new Date(evt.startMs) })
      const excluded = new Set(evt.exdates ?? [])
      const hits = rule.between(windowStart, windowEnd, true).slice(0, cap)
      for (const dt of hits) {
        const occStart = dt.getTime()
        if (excluded.has(occStart)) continue
        out.push({
          id: `${evt.id}::${occStart}`,
          seriesId: evt.id,
          title: evt.title,
          start: new Date(occStart),
          end: new Date(occStart + duration),
          allDay: evt.allDay,
          resourceId: evt.resourceId,
          color: evt.color,
          isRecurring: true,
          occurrenceStartMs: occStart,
          meta: evt.meta,
        })
      }
    } catch {
      // Fallback to single base event if RRULE is malformed
      out.push({
        id: evt.id,
        seriesId: evt.id,
        title: evt.title,
        start: new Date(evt.startMs),
        end: new Date(evt.endMs),
        allDay: evt.allDay,
        resourceId: evt.resourceId,
        color: evt.color,
        isRecurring: false,
        occurrenceStartMs: evt.startMs,
        meta: evt.meta,
      })
    }
  }
  return out
}

export function CalendarComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<CalendarProps>) {
  const [currentDate, setCurrentDate] = useState<Date>(() =>
    props.dateMs ? new Date(props.dateMs) : new Date(),
  )
  const [currentView, setCurrentView] = useState<CalendarView>(props.view || 'week')

  useEffect(() => {
    if (props.dateMs) setCurrentDate(new Date(props.dateMs))
  }, [props.dateMs])

  useEffect(() => {
    if (props.view) setCurrentView(props.view)
  }, [props.view])

  const bounds = useMemo(
    () => computeWindowBounds(currentDate, currentView),
    [currentDate, currentView],
  )

  useEffect(() => {
    store?.props.write('visibleStartMs', bounds.start.getTime())
    store?.props.write('visibleEndMs', bounds.end.getTime())
  }, [bounds, store])

  const expandedEvents = useMemo(
    () =>
      expandCalendarEvents(
        Array.isArray(props.events) ? props.events : [],
        bounds.start,
        bounds.end,
        props.maxRecurrenceInstances,
      ),
    [props.events, bounds, props.maxRecurrenceInstances],
  )

  const fireRange = useCallback(
    (nextDate: Date, nextView: CalendarView) => {
      const nextBounds = computeWindowBounds(nextDate, nextView)
      store?.props.write('dateMs', nextDate.getTime())
      store?.props.write('view', nextView)
      store?.props.write('visibleStartMs', nextBounds.start.getTime())
      store?.props.write('visibleEndMs', nextBounds.end.getTime())
      componentEvents.fireComponentEvent('onRangeChange', {
        view: nextView,
        dateMs: nextDate.getTime(),
        visibleStartMs: nextBounds.start.getTime(),
        visibleEndMs: nextBounds.end.getTime(),
      })
    },
    [store, componentEvents],
  )

  useCrucibleBridge(store, () => ({
    navigate: (a: { dateMs?: number } = {}) => {
      if (typeof a.dateMs !== 'number') return
      const d = new Date(a.dateMs)
      setCurrentDate(d)
      fireRange(d, currentView)
    },
    setView: (a: { view?: CalendarView } = {}) => {
      if (!a.view) return
      setCurrentView(a.view)
      fireRange(currentDate, a.view)
    },
    getVisibleWindow: () => ({
      view: currentView,
      visibleStartMs: bounds.start.getTime(),
      visibleEndMs: bounds.end.getTime(),
    }),
    getExpandedEventCount: () => expandedEvents.length,
  }))

  const serializeEvent = (evt: ExpandedEvent) => ({
    id: evt.seriesId,
    instanceId: evt.id,
    title: evt.title,
    startMs: evt.start.getTime(),
    endMs: evt.end.getTime(),
    allDay: Boolean(evt.allDay),
    resourceId: evt.resourceId ?? null,
    isRecurring: evt.isRecurring,
    occurrenceStartMs: evt.occurrenceStartMs,
    meta: evt.meta ?? {},
  })

  const handleDropOrResize = (
    eventName: 'onEventMove' | 'onEventResize',
    args: EventInteractionArgs<ExpandedEvent>,
  ) => {
    const startMs = args.start instanceof Date ? args.start.getTime() : Number(args.start)
    const endMs = args.end instanceof Date ? args.end.getTime() : Number(args.end)
    componentEvents.fireComponentEvent(eventName, {
      ...serializeEvent(args.event),
      newStartMs: startMs,
      newEndMs: endMs,
      newResourceId: args.resourceId ?? args.event.resourceId ?? null,
    })
  }

  const resources = Array.isArray(props.resources) && props.resources.length > 0 ? props.resources : undefined

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-calendar'] })} data-testid="crucible-calendar">
      <DndProvider backend={HTML5Backend}>
        <DnDCalendar
          localizer={localizer}
          events={expandedEvents}
          resources={resources}
          resourceIdAccessor="id"
          resourceTitleAccessor="title"
          date={currentDate}
          view={currentView}
          step={props.stepMinutes || 30}
          selectable={props.selectable}
          resizable={props.resizable}
          draggableAccessor={() => props.draggable}
          onNavigate={(d) => {
            setCurrentDate(d)
            fireRange(d, currentView)
          }}
          onView={(v) => {
            setCurrentView(v)
            fireRange(currentDate, v)
          }}
          onSelectEvent={(evt) =>
            componentEvents.fireComponentEvent('onEventSelect', serializeEvent(evt))
          }
          onDoubleClickEvent={(evt) =>
            componentEvents.fireComponentEvent('onEventDoubleClick', serializeEvent(evt))
          }
          onEventDrop={(args) => handleDropOrResize('onEventMove', args)}
          onEventResize={(args) => handleDropOrResize('onEventResize', args)}
          onSelectSlot={(slot: SlotInfo) =>
            componentEvents.fireComponentEvent('onSlotSelect', {
              startMs: slot.start.getTime(),
              endMs: slot.end.getTime(),
              action: slot.action,
              resourceId: slot.resourceId ?? null,
            })
          }
          eventPropGetter={(evt) =>
            evt.color ? { style: { backgroundColor: evt.color } } : {}
          }
          style={{ height: '100%' }}
        />
      </DndProvider>
    </div>
  )
}

export class CalendarMeta implements ComponentMeta {
  getComponentType(): string {
    return CALENDAR_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return CalendarComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 760, height: 520 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): CalendarProps {
    const dateRaw = tree.read('dateMs', null)
    const vsRaw = tree.read('visibleStartMs', null)
    const veRaw = tree.read('visibleEndMs', null)
    return {
      events: (tree.readArray('events', []) as CalendarEventInput[]) ?? [],
      resources: (tree.readArray('resources', []) as CalendarResource[]) ?? [],
      view: (tree.readString('view', 'week') as CalendarView) || 'week',
      dateMs: typeof dateRaw === 'number' ? dateRaw : null,
      visibleStartMs: typeof vsRaw === 'number' ? vsRaw : null,
      visibleEndMs: typeof veRaw === 'number' ? veRaw : null,
      draggable: tree.readBoolean('draggable', true),
      resizable: tree.readBoolean('resizable', true),
      selectable: tree.readBoolean('selectable', true),
      stepMinutes: tree.readNumber('stepMinutes', 30),
      maxRecurrenceInstances: tree.readNumber('maxRecurrenceInstances', 500),
    }
  }
}
