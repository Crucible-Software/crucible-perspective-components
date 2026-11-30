import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react'
import '@/shared/theme.css'
import './datetime-range.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const DATETIME_RANGE_COMPONENT_TYPE = 'crucible.ui.datetime-range-picker'

export interface DateRangePreset {
  id: string
  label: string
  relativeMs?: number
  startMs?: number
  endMs?: number
}

export interface DateTimeRangePickerProps {
  startMs: number | null
  endMs: number | null
  showTime: boolean
  presets: DateRangePreset[]
  minMs: number | null
  maxMs: number | null
  clearable: boolean
  disabled: boolean
  placeholder: string
}

const DEFAULT_PRESETS: DateRangePreset[] = [
  { id: 'last-1h', label: 'Last 1 Hour', relativeMs: 3600_000 },
  { id: 'last-8h', label: 'Last 8 Hours (Shift)', relativeMs: 28_800_000 },
  { id: 'last-24h', label: 'Last 24 Hours', relativeMs: 86_400_000 },
  { id: 'last-7d', label: 'Last 7 Days', relativeMs: 604_800_000 },
]

function parseTimeStr(ms: number | null, fallback: string): string {
  if (ms === null || !Number.isFinite(ms)) return fallback
  return format(new Date(ms), 'HH:mm')
}

function applyTimeToDate(date: Date, hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  const next = new Date(date.getTime())
  next.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0)
  return next.getTime()
}

export function DateTimeRangePickerComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<DateTimeRangePickerProps>) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [leftMonth, setLeftMonth] = useState<Date>(() =>
    startOfMonth(props.startMs ? new Date(props.startMs) : new Date()),
  )
  const [draftStart, setDraftStart] = useState<number | null>(props.startMs)
  const [draftEnd, setDraftEnd] = useState<number | null>(props.endMs)
  const [startTime, setStartTime] = useState<string>(() => parseTimeStr(props.startMs, '00:00'))
  const [endTime, setEndTime] = useState<string>(() => parseTimeStr(props.endMs, '23:59'))
  const [activePreset, setActivePreset] = useState<string | null>(null)

  useEffect(() => {
    setDraftStart(props.startMs)
    setDraftEnd(props.endMs)
    setStartTime(parseTimeStr(props.startMs, '00:00'))
    setEndTime(parseTimeStr(props.endMs, '23:59'))
  }, [props.startMs, props.endMs])

  useEffect(() => {
    if (!open) return
    const onDocClick = (evt: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(evt.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const commitRange = (startMs: number | null, endMs: number | null, presetId: string | null) => {
    let s = startMs
    let e = endMs
    if (s !== null && e !== null && s > e) {
      ;[s, e] = [e, s]
    }
    store?.props.write('startMs', s)
    store?.props.write('endMs', e)
    componentEvents.fireComponentEvent('onChange', {
      startMs: s,
      endMs: e,
      presetId,
      cleared: s === null && e === null,
    })
    setActivePreset(presetId)
    setOpen(false)
  }

  useCrucibleBridge(store, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
    setRange: (a: { startMs?: number | null; endMs?: number | null } = {}) =>
      commitRange(
        typeof a.startMs === 'number' ? a.startMs : null,
        typeof a.endMs === 'number' ? a.endMs : null,
        null,
      ),
    getRange: () => ({ startMs: props.startMs, endMs: props.endMs }),
  }))

  const handleDayClick = (day: Date) => {
    setActivePreset(null)
    if (draftStart === null || (draftStart !== null && draftEnd !== null)) {
      const nextStart = props.showTime
        ? applyTimeToDate(day, startTime)
        : startOfDay(day).getTime()
      setDraftStart(nextStart)
      setDraftEnd(null)
    } else {
      const candidateEnd = props.showTime
        ? applyTimeToDate(day, endTime)
        : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999).getTime()
      if (candidateEnd < draftStart) {
        setDraftEnd(draftStart)
        setDraftStart(
          props.showTime ? applyTimeToDate(day, startTime) : startOfDay(day).getTime(),
        )
      } else {
        setDraftEnd(candidateEnd)
      }
    }
  }

  const handlePresetClick = (preset: DateRangePreset) => {
    const now = Date.now()
    if (typeof preset.startMs === 'number' && typeof preset.endMs === 'number') {
      commitRange(preset.startMs, preset.endMs, preset.id)
    } else if (typeof preset.relativeMs === 'number') {
      commitRange(now - preset.relativeMs, now, preset.id)
    }
  }

  const handleApply = () => {
    const s =
      draftStart !== null
        ? props.showTime
          ? applyTimeToDate(new Date(draftStart), startTime)
          : draftStart
        : null
    const e =
      draftEnd !== null
        ? props.showTime
          ? applyTimeToDate(new Date(draftEnd), endTime)
          : draftEnd
        : s
    commitRange(s, e, activePreset)
  }

  const displayLabel = useMemo(() => {
    if (props.startMs === null && props.endMs === null) return null
    const fmt = props.showTime ? 'yyyy-MM-dd HH:mm' : 'yyyy-MM-dd'
    const s = props.startMs !== null ? format(new Date(props.startMs), fmt) : '—'
    const e = props.endMs !== null ? format(new Date(props.endMs), fmt) : '—'
    return `${s}  →  ${e}`
  }, [props.startMs, props.endMs, props.showTime])

  const rightMonth = addMonths(leftMonth, 1)
  const presets = props.presets?.length ? props.presets : DEFAULT_PRESETS

  const renderMonth = (monthDate: Date, isLeft: boolean) => {
    const days = eachDayOfInterval({
      start: startOfWeek(startOfMonth(monthDate)),
      end: endOfWeek(endOfMonth(monthDate)),
    })

    return (
      <div className="crucible-dtr-month">
        <div className="crucible-dtr-month-header">
          {isLeft ? (
            <button
              type="button"
              className="crucible-btn crucible-btn-icon"
              aria-label="Previous month"
              onClick={() => setLeftMonth((m) => subMonths(m, 1))}
            >
              <ChevronLeft size={14} />
            </button>
          ) : (
            <span style={{ width: 28 }} />
          )}
          <span>{format(monthDate, 'MMMM yyyy')}</span>
          {!isLeft ? (
            <button
              type="button"
              className="crucible-btn crucible-btn-icon"
              aria-label="Next month"
              onClick={() => setLeftMonth((m) => addMonths(m, 1))}
            >
              <ChevronRight size={14} />
            </button>
          ) : (
            <span style={{ width: 28 }} />
          )}
        </div>
        <div className="crucible-dtr-weekdays">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
            <div key={w} className="crucible-dtr-weekday">
              {w}
            </div>
          ))}
        </div>
        <div className="crucible-dtr-days">
          {days.map((day) => {
            const outside = !isSameMonth(day, monthDate)
            const isStart = draftStart !== null && isSameDay(day, new Date(draftStart))
            const isEnd = draftEnd !== null && isSameDay(day, new Date(draftEnd))
            const inRange =
              draftStart !== null &&
              draftEnd !== null &&
              isAfter(startOfDay(day), startOfDay(new Date(draftStart))) &&
              isBefore(startOfDay(day), startOfDay(new Date(draftEnd)))
            const disabled =
              (props.minMs !== null && day.getTime() < startOfDay(new Date(props.minMs)).getTime()) ||
              (props.maxMs !== null && day.getTime() > new Date(props.maxMs).getTime())

            const cls = [
              'crucible-dtr-day',
              outside ? 'outside' : '',
              inRange ? 'in-range' : '',
              isStart || isEnd ? 'selected' : '',
            ]
              .filter(Boolean)
              .join(' ')

            return (
              <button
                key={day.toISOString()}
                type="button"
                className={cls}
                disabled={disabled}
                onClick={() => handleDayClick(day)}
              >
                {format(day, 'd')}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-dtr'] })} ref={rootRef}>
      <button
        type="button"
        className="crucible-dtr-trigger"
        disabled={props.disabled}
        aria-expanded={open}
        data-testid="crucible-dtr-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
          <CalendarIcon size={15} />
          {displayLabel ? (
            <span>{displayLabel}</span>
          ) : (
            <span className="crucible-dtr-placeholder">{props.placeholder}</span>
          )}
        </span>
        {props.clearable && displayLabel && !props.disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date range"
            className="crucible-dtr-clear"
            onClick={(e) => {
              e.stopPropagation()
              commitRange(null, null, null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation()
                commitRange(null, null, null)
              }
            }}
          >
            <X size={14} />
          </span>
        )}
      </button>

      {open && (
        <div className="crucible-dtr-popover" role="dialog" aria-label="Date range picker">
          <div className="crucible-dtr-presets">
            <div className="crucible-dtr-preset-title">Quick Ranges</div>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`crucible-dtr-preset-btn ${activePreset === preset.id ? 'active' : ''}`}
                onClick={() => handlePresetClick(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="crucible-dtr-body">
            <div className="crucible-dtr-calendars">
              {renderMonth(leftMonth, true)}
              {renderMonth(rightMonth, false)}
            </div>
            {props.showTime && (
              <div className="crucible-dtr-time-row">
                <label className="crucible-dtr-time-group">
                  <span>Start:</span>
                  <input
                    type="time"
                    className="crucible-input"
                    style={{ width: 105, padding: '3px 6px' }}
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </label>
                <label className="crucible-dtr-time-group">
                  <span>End:</span>
                  <input
                    type="time"
                    className="crucible-input"
                    style={{ width: 105, padding: '3px 6px' }}
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                  />
                </label>
              </div>
            )}
            <div className="crucible-dtr-footer">
              <button type="button" className="crucible-btn" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="crucible-btn crucible-btn-primary"
                disabled={draftStart === null}
                onClick={handleApply}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export class DateTimeRangePickerMeta implements ComponentMeta {
  getComponentType(): string {
    return DATETIME_RANGE_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return DateTimeRangePickerComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 320, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): DateTimeRangePickerProps {
    const startRaw = tree.read('startMs', null)
    const endRaw = tree.read('endMs', null)
    const minRaw = tree.read('minMs', null)
    const maxRaw = tree.read('maxMs', null)
    const rawPresets = tree.readArray('presets', []) as unknown as DateRangePreset[]
    return {
      startMs: typeof startRaw === 'number' ? startRaw : null,
      endMs: typeof endRaw === 'number' ? endRaw : null,
      showTime: tree.readBoolean('showTime', true),
      presets: rawPresets.length > 0 ? rawPresets : DEFAULT_PRESETS,
      minMs: typeof minRaw === 'number' ? minRaw : null,
      maxMs: typeof maxRaw === 'number' ? maxRaw : null,
      clearable: tree.readBoolean('clearable', true),
      disabled: tree.readBoolean('disabled', false),
      placeholder: tree.readString('placeholder', 'Select date/time range...'),
    }
  }
}
