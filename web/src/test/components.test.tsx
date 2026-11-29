import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { createMockPerspectiveProps } from '@/test/mockPerspective'
import {
  DateTimeRangePickerComponent,
  DateTimeRangePickerProps,
} from '@/components/datetime-range/DateTimeRangePicker'
import { ZoomPanComponent, ZoomPanProps } from '@/components/zoom-pan/ZoomPan'
import { CascaderComponent, CascaderProps } from '@/components/cascader/Cascader'
import {
  CalendarComponent,
  CalendarProps,
  expandCalendarEvents,
} from '@/components/calendar/Calendar'
import {
  RichTextEditorComponent,
  RichTextEditorProps,
} from '@/components/rich-text/RichTextEditor'
import { FlowDiagramComponent, FlowDiagramProps, layoutGraphWithElk } from '@/components/flow-diagram/FlowDiagram'
import { EChartsComponent, EChartsProps } from '@/components/echarts/ECharts'
import { MapComponent, MapProps } from '@/components/map/Map'

describe('DateTimeRangePickerComponent', () => {
  it('opens popover, applies a preset, writes UTC epoch ms, and fires onChange', () => {
    const { componentProps, writes, events } = createMockPerspectiveProps<DateTimeRangePickerProps>({
      startMs: null,
      endMs: null,
      showTime: true,
      presets: [{ id: 'shift-8h', label: 'Last 8 Hours', relativeMs: 28_800_000 }],
      minMs: null,
      maxMs: null,
      clearable: true,
      disabled: false,
      placeholder: 'Pick range',
    })

    render(<DateTimeRangePickerComponent {...componentProps} />)
    fireEvent.click(screen.getByTestId('crucible-dtr-trigger'))
    fireEvent.click(screen.getByText('Last 8 Hours'))

    expect(writes.find((w) => w.path === 'startMs')?.value).toBeTypeOf('number')
    expect(writes.find((w) => w.path === 'endMs')?.value).toBeTypeOf('number')
    expect(events).toHaveLength(1)
    expect(events[0].name).toBe('onChange')
    const payload = events[0].payload as { startMs: number; endMs: number; presetId: string; cleared: boolean }
    expect(payload.presetId).toBe('shift-8h')
    expect(payload.cleared).toBe(false)
    expect(payload.endMs - payload.startMs).toBe(28_800_000)
  })
})

describe('ZoomPanComponent', () => {
  it('zooms in and resets viewport with clean events', () => {
    const { componentProps, events } = createMockPerspectiveProps<ZoomPanProps>({
      viewPath: 'Demo/PlantOverview',
      viewParams: { line: 1 },
      minZoom: 0.25,
      maxZoom: 3,
      initialZoom: 1,
      zoomStep: 0.25,
      panEnabled: true,
      wheelZoomEnabled: true,
      showControls: true,
      disablePanSelector: 'button',
    })

    render(<ZoomPanComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-zoom-pct')).toHaveTextContent('100%')
    expect(screen.getByTestId('embedded-view-mock-zoom-pan-content')).toHaveTextContent('Demo/PlantOverview')

    fireEvent.click(screen.getByLabelText('Zoom in'))
    expect(screen.getByTestId('crucible-zoom-pct')).toHaveTextContent('125%')

    fireEvent.click(screen.getByLabelText('Reset zoom'))
    expect(screen.getByTestId('crucible-zoom-pct')).toHaveTextContent('100%')
    expect(events.map((e) => e.name)).toContain('onViewportChange')
    expect(events.map((e) => e.name)).toContain('onReset')
  })
})

describe('CascaderComponent', () => {
  it('navigates hierarchy and emits leaf path on selection', () => {
    const { componentProps, writes, events } = createMockPerspectiveProps<CascaderProps>({
      options: [
        {
          value: 'site-a',
          label: 'Site A',
          children: [
            {
              value: 'area-1',
              label: 'Process Area 1',
              children: [{ value: 'TK-101', label: 'Tank 101' }],
            },
          ],
        },
      ],
      value: [],
      multiple: false,
      searchable: true,
      changeOnSelect: false,
      clearable: true,
      disabled: false,
      separator: ' / ',
      placeholder: 'Select equipment',
    })

    render(<CascaderComponent {...componentProps} />)
    fireEvent.click(screen.getByTestId('crucible-cascader-trigger'))
    fireEvent.click(screen.getByText('Site A'))
    fireEvent.click(screen.getByText('Process Area 1'))
    fireEvent.click(screen.getByText('Tank 101'))

    expect(writes.find((w) => w.path === 'value')?.value).toEqual(['site-a', 'area-1', 'TK-101'])
    expect(events).toHaveLength(1)
    expect((events[0].payload as { leafValue: string }).leafValue).toBe('TK-101')
  })
})

describe('CalendarComponent & RRULE expansion', () => {
  it('expands bounded RRULE series with EXDATE exclusion', () => {
    const start = Date.UTC(2026, 10, 1, 8, 0, 0)
    const end = Date.UTC(2026, 10, 1, 10, 0, 0)
    const skip = Date.UTC(2026, 10, 3, 8, 0, 0)

    const expanded = expandCalendarEvents(
      [
        {
          id: 'cip-daily',
          title: 'Daily CIP',
          startMs: start,
          endMs: end,
          rrule: 'FREQ=DAILY;COUNT=5',
          exdates: [skip],
        },
      ],
      new Date(Date.UTC(2026, 10, 1, 0, 0, 0)),
      new Date(Date.UTC(2026, 10, 10, 0, 0, 0)),
      100,
    )

    expect(expanded).toHaveLength(4)
    expect(expanded.every((e) => e.isRecurring)).toBe(true)
    expect(expanded.some((e) => e.occurrenceStartMs === skip)).toBe(false)
  })

  it('mounts Calendar component and renders toolbar', () => {
    const { componentProps } = createMockPerspectiveProps<CalendarProps>({
      events: [],
      resources: [],
      view: 'month',
      dateMs: Date.UTC(2026, 10, 15, 12, 0, 0),
      visibleStartMs: null,
      visibleEndMs: null,
      draggable: true,
      resizable: true,
      selectable: true,
      stepMinutes: 30,
      maxRecurrenceInstances: 100,
    })
    render(<CalendarComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-calendar')).toBeInTheDocument()
    expect(screen.getByText('Today')).toBeInTheDocument()
  })
})

describe('FlowDiagramComponent & ELK layout', () => {
  it('computes non-overlapping positions with ELK', async () => {
    const laidOut = await layoutGraphWithElk(
      [
        { id: 'n1', position: { x: 0, y: 0 }, data: { label: 'A' } },
        { id: 'n2', position: { x: 0, y: 0 }, data: { label: 'B' } },
      ],
      [{ id: 'e1', source: 'n1', target: 'n2' }],
      { algorithm: 'layered', direction: 'RIGHT' },
    )
    expect(laidOut).toHaveLength(2)
    expect(laidOut[0].position.x).not.toEqual(laidOut[1].position.x)
  })

  it('renders FlowDiagram container and Auto Layout button', () => {
    const { componentProps } = createMockPerspectiveProps<FlowDiagramProps>({
      nodes: [{ id: 'n1', type: 'perspectiveView', position: { x: 0, y: 0 }, data: { viewPath: 'Cards/Tank' } }],
      edges: [],
      dataMode: 'props',
      editable: true,
      fitViewOnMount: false,
      showControls: true,
      showMiniMap: false,
      showBackground: true,
      onlyRenderVisibleElements: false,
      layout: {},
      performance: { lodZoomThreshold: 0.3 },
    })
    render(<FlowDiagramComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-flow')).toBeInTheDocument()
    expect(screen.getByTestId('crucible-flow-autolayout')).toBeInTheDocument()
  })
})

describe('RichTextEditorComponent', () => {
  it('mounts TipTap editor with toolbar and initial HTML', () => {
    const { componentProps } = createMockPerspectiveProps<RichTextEditorProps>({
      content: '<p>Tank 101 inspected</p>',
      placeholder: 'Notes...',
      readOnly: false,
      showToolbar: true,
      maxLength: 500,
    })
    render(<RichTextEditorComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-rte')).toBeInTheDocument()
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
    expect(screen.getByText('Tank 101 inspected')).toBeInTheDocument()
  })
})

describe('EChartsComponent', () => {
  it('mounts ECharts container with SVG renderer cleanly in jsdom', () => {
    const { componentProps } = createMockPerspectiveProps<EChartsProps>({
      option: {
        xAxis: { type: 'category', data: ['A', 'B'] },
        yAxis: { type: 'value' },
        series: [{ type: 'bar', data: [10, 20] }],
      },
      renderer: 'svg',
      theme: 'light',
      notMerge: true,
      lazyUpdate: false,
      useDirtyRect: false,
    })
    render(<EChartsComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-echarts')).toBeInTheDocument()
  })
})

describe('MapComponent', () => {
  it('falls back gracefully when WebGL is unavailable in jsdom', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { componentProps } = createMockPerspectiveProps<MapProps>({
      styleUrl: { version: 8, sources: {}, layers: [] },
      center: { lng: -98.5795, lat: 39.8283 },
      zoom: 14,
      pitch: 0,
      bearing: 0,
      markers: [],
      geoJsonLayers: [],
      showNavigationControl: true,
      showScaleControl: true,
      interactive: true,
    })
    render(<MapComponent {...componentProps} />)
    expect(screen.getByTestId('crucible-map')).toBeInTheDocument()
    warnSpy.mockRestore()
  })
})
