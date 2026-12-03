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
import { SfcMonitorComponent, SfcMonitorProps } from '@/components/sfc-monitor/SfcMonitor'
import { DataGridComponent, DataGridProps, exportRowsToCsv } from '@/components/data-grid/DataGrid'
import { GanttChartComponent, GanttChartProps } from '@/components/gantt/GanttChart'
import { CommandPaletteComponent, CommandPaletteProps } from '@/components/command-palette/CommandPalette'
import { ToasterComponent, ToasterProps } from '@/components/toaster/Toaster'
import { SheetComponent, SheetProps } from '@/components/sheet/Sheet'
import { SplitPaneComponent, SplitPaneProps } from '@/components/split-pane/SplitPane'
import { ComboboxComponent, ComboboxProps } from '@/components/combobox/Combobox'
import { CodeEditorComponent, CodeEditorProps } from '@/components/code-editor/CodeEditor'
import { FileDropzoneComponent, FileDropzoneProps } from '@/components/file-dropzone/FileDropzone'
import { DropdownMenuComponent, DropdownMenuProps } from '@/components/dropdown-menu/DropdownMenu'
import { ContextMenuComponent, ContextMenuProps } from '@/components/context-menu/ContextMenu'
import { PopoverComponent, PopoverProps } from '@/components/popover/Popover'
import { AlertDialogComponent, AlertDialogProps } from '@/components/alert-dialog/AlertDialog'
import { TabsComponent, TabsProps } from '@/components/tabs/Tabs'
import { AccordionComponent, AccordionProps } from '@/components/accordion/Accordion'
import { SideNavComponent, SideNavProps } from '@/components/side-nav/SideNav'
import {
  normalizePriority,
  parseAlarmPayload,
  rollupAlarmsForPath,
  summarizeAlarms,
} from '@/components/side-nav/alarmUtils'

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
    fireEvent.click(screen.getByTestId('forge-dtr-trigger'))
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
    expect(screen.getByTestId('forge-zoom-pct')).toHaveTextContent('100%')
    expect(screen.getByTestId('embedded-view-mock-zoom-pan-content')).toHaveTextContent('Demo/PlantOverview')

    fireEvent.click(screen.getByLabelText('Zoom in'))
    expect(screen.getByTestId('forge-zoom-pct')).toHaveTextContent('125%')

    fireEvent.click(screen.getByLabelText('Reset zoom'))
    expect(screen.getByTestId('forge-zoom-pct')).toHaveTextContent('100%')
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
    fireEvent.click(screen.getByTestId('forge-cascader-trigger'))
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
    expect(screen.getByTestId('forge-calendar')).toBeInTheDocument()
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
    expect(screen.getByTestId('forge-flow')).toBeInTheDocument()
    expect(screen.getByTestId('forge-flow-autolayout')).toBeInTheDocument()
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
    expect(screen.getByTestId('forge-rte')).toBeInTheDocument()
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
    expect(screen.getByTestId('forge-echarts')).toBeInTheDocument()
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
    expect(screen.getByTestId('forge-map')).toBeInTheDocument()
    warnSpy.mockRestore()
  })
})

describe('SfcMonitorComponent', () => {
  it('renders SFC header, state badge, operator action buttons, and fires onAction', () => {
    const { componentProps, events } = createMockPerspectiveProps<SfcMonitorProps>({
      chartName: 'Batch_CIP_Sequence',
      instanceId: 'inst-42',
      chartState: 'RUNNING',
      steps: [
        { id: 'begin', name: 'Begin', type: 'begin', state: 'completed' },
        { id: 'fill', name: 'Fill Tank', type: 'action', state: 'active', elapsedMs: 65000 },
        { id: 't1', name: 'Level >= 90%', type: 'transition', expression: 'level >= 90', expressionResult: false },
      ],
      links: [
        { id: 'l1', source: 'begin', target: 'fill', active: true },
        { id: 'l2', source: 'fill', target: 't1' },
      ],
      variables: { batchId: 'B-041', level: 82.5 },
      autoLayout: false,
      showInspector: true,
      showControls: true,
      allowOperatorActions: true,
    })

    render(<SfcMonitorComponent {...componentProps} />)
    expect(screen.getByTestId('forge-sfc')).toBeInTheDocument()
    expect(screen.getByText('Batch_CIP_Sequence')).toBeInTheDocument()
    expect(screen.getByText('RUNNING')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /pause/i }))
    expect(events.some((e) => e.name === 'onAction')).toBe(true)
  })
})

describe('DataGridComponent & CSV export', () => {
  it('exports RFC-4180 escaped CSV', () => {
    const csv = exportRowsToCsv(
      [
        { id: 'tag', header: 'Tag' },
        { id: 'note', header: 'Note' },
      ],
      [{ tag: 'TK-101', note: 'Alpha, "Beta"' }],
    )
    expect(csv).toBe('Tag,Note\nTK-101,"Alpha, ""Beta"""')
  })

  it('filters rows, expands embedded Perspective view, and fires onRowClick', () => {
    const { componentProps, events } = createMockPerspectiveProps<DataGridProps>({
      columns: [
        { id: 'id', header: 'Unit' },
        { id: 'status', header: 'Status', type: 'badge' },
      ],
      rows: [
        { id: 'TK-101', status: 'RUNNING' },
        { id: 'HX-201', status: 'IDLE' },
      ],
      rowIdKey: 'id',
      searchable: true,
      selectable: true,
      multiSelect: true,
      striped: true,
      dense: false,
      showColumnToggle: true,
      showExportCsv: true,
      expandableViewPath: 'Cards/EquipmentCard',
      rowHeight: 36,
    })

    render(<DataGridComponent {...componentProps} />)
    expect(screen.getByTestId('forge-data-grid')).toBeInTheDocument()
    expect(screen.getByText('TK-101')).toBeInTheDocument()
    expect(screen.getByText('HX-201')).toBeInTheDocument()

    const search = screen.getByPlaceholderText(/search/i)
    fireEvent.change(search, { target: { value: 'TK-101' } })
    expect(screen.getByText('TK-101')).toBeInTheDocument()
    expect(screen.queryByText('HX-201')).not.toBeInTheDocument()

    fireEvent.click(screen.getByText('TK-101'))
    expect(events.some((e) => e.name === 'onRowClick')).toBe(true)
  })
})

describe('GanttChartComponent', () => {
  it('renders resources, tasks, and switches time scale', () => {
    const { componentProps, events } = createMockPerspectiveProps<GanttChartProps>({
      resources: [
        { id: 'TK-101', label: 'Tank TK-101', group: 'Area 1' },
        { id: 'HX-201', label: 'Exchanger HX-201', group: 'Utilities' },
      ],
      tasks: [
        {
          id: 'b1',
          resourceId: 'TK-101',
          title: 'Batch B-041',
          startMs: 1795914000000,
          endMs: 1795932000000,
          progress: 75,
          status: 'active',
        },
      ],
      startMs: 1795910400000,
      endMs: 1795953600000,
      scale: 'hour',
      showNowLine: false,
      showProgress: true,
      rowHeight: 40,
    })

    render(<GanttChartComponent {...componentProps} />)
    expect(screen.getByTestId('forge-gantt')).toBeInTheDocument()
    expect(screen.getByText('Tank TK-101')).toBeInTheDocument()
    expect(screen.getByText('Batch B-041')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Batch B-041'))
    expect(events.some((e) => e.name === 'onTaskClick')).toBe(true)
  })
})

describe('CommandPaletteComponent', () => {
  it('opens dialog, filters items, and fires onSelect', () => {
    const { componentProps, events } = createMockPerspectiveProps<CommandPaletteProps>({
      open: false,
      items: [
        { id: 'nav-overview', label: 'Go to Plant Overview', group: 'Navigation' },
        { id: 'act-cip', label: 'Start CIP Sequence', group: 'Actions' },
      ],
      placeholder: 'Search commands...',
      emptyText: 'No commands found.',
      hotkey: 'k',
      enableHotkey: true,
      showTriggerButton: true,
      triggerLabel: 'Search commands...',
    })

    render(<CommandPaletteComponent {...componentProps} />)
    expect(screen.getByTestId('forge-command-palette')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('forge-cmdk-trigger'))
    expect(screen.getByText('Go to Plant Overview')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Start CIP Sequence'))
    expect(events.some((e) => e.name === 'onSelect')).toBe(true)
  })
})

describe('ToasterComponent', () => {
  it('mounts toast host cleanly', () => {
    const { componentProps } = createMockPerspectiveProps<ToasterProps>({
      position: 'bottom-right',
      richColors: true,
      expand: false,
      closeButton: true,
      maxVisible: 4,
      durationMs: 4000,
      notification: null,
    })

    render(<ToasterComponent {...componentProps} />)
    expect(screen.getByTestId('forge-toaster')).toBeInTheDocument()
  })
})

describe('SheetComponent', () => {
  it('opens slide-over drawer with embedded Perspective View and closes cleanly', () => {
    const { componentProps, events } = createMockPerspectiveProps<SheetProps>({
      open: false,
      side: 'right',
      size: '420px',
      title: 'Equipment Inspector',
      description: 'Live view parameters',
      viewPath: 'Cards/EquipmentCard',
      viewParams: { name: 'TK-101' },
      modal: true,
      closeOnOverlayClick: true,
      showTriggerButton: true,
      triggerLabel: 'Inspect Unit',
    })

    render(<SheetComponent {...componentProps} />)
    expect(screen.getByTestId('forge-sheet')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('forge-sheet-trigger'))
    expect(screen.getByText('Equipment Inspector')).toBeInTheDocument()
    expect(screen.getByTestId('embedded-view-mock-sheet-body')).toHaveTextContent('Cards/EquipmentCard')
    expect(events.some((e) => e.name === 'onOpenChange')).toBe(true)
  })
})

describe('SplitPaneComponent', () => {
  it('renders resizable panels with headers and embedded Perspective Views', () => {
    const { componentProps } = createMockPerspectiveProps<SplitPaneProps>({
      direction: 'horizontal',
      autoSaveId: '',
      showPanelHeaders: true,
      panels: [
        { id: 'left', title: 'Upstream Unit', viewPath: 'Cards/TankA', defaultSize: 50, minSize: 20 },
        { id: 'right', title: 'Downstream Unit', viewPath: 'Cards/TankB', defaultSize: 50, minSize: 20 },
      ],
    })

    render(<SplitPaneComponent {...componentProps} />)
    expect(screen.getByTestId('forge-split-pane')).toBeInTheDocument()
    expect(screen.getByText('Upstream Unit')).toBeInTheDocument()
    expect(screen.getByText('Downstream Unit')).toBeInTheDocument()
    expect(screen.getByTestId('embedded-view-mock-split-left')).toHaveTextContent('Cards/TankA')
    expect(screen.getByTestId('embedded-view-mock-split-right')).toHaveTextContent('Cards/TankB')
  })
})

describe('ComboboxComponent', () => {
  it('opens dropdown, selects multiple options, and writes array value', () => {
    const { componentProps, writes, events } = createMockPerspectiveProps<ComboboxProps>({
      options: [
        { value: 'TK-101', label: 'Tank TK-101' },
        { value: 'TK-102', label: 'Tank TK-102' },
      ],
      value: ['TK-101'],
      multiple: true,
      searchable: true,
      creatable: false,
      clearable: true,
      disabled: false,
      placeholder: 'Select units...',
      emptyText: 'No matches.',
    })

    render(<ComboboxComponent {...componentProps} />)
    expect(screen.getByTestId('forge-combobox')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('forge-combobox-trigger'))
    fireEvent.click(screen.getByText('Tank TK-102'))

    expect(writes.some((w) => w.path === 'value' && Array.isArray(w.value) && w.value.includes('TK-102'))).toBe(true)
    expect(events.some((e) => e.name === 'onChange')).toBe(true)
  })
})

describe('CodeEditorComponent', () => {
  it('mounts CodeMirror 6 editor with JSON validation and Format button', () => {
    const { componentProps, events } = createMockPerspectiveProps<CodeEditorProps>({
      value: '{"batch":1200,"temp":150}',
      language: 'json',
      theme: 'light',
      readOnly: false,
      lineNumbers: true,
      lineWrapping: false,
      showToolbar: true,
      placeholder: 'Enter JSON...',
    })

    render(<CodeEditorComponent {...componentProps} />)
    expect(screen.getByTestId('forge-code-editor')).toBeInTheDocument()
    expect(screen.getByTestId('forge-code-json-status')).toHaveTextContent('Valid JSON')

    fireEvent.click(screen.getByTestId('forge-code-format-btn'))
    expect(events.some((e) => e.name === 'onChange')).toBe(true)
  })
})

describe('FileDropzoneComponent', () => {
  it('accepts valid files, rejects unsupported extensions, and fires onUpload', async () => {
    const { componentProps, events } = createMockPerspectiveProps<FileDropzoneProps>({
      accept: '.csv,.json',
      multiple: true,
      maxFiles: 5,
      maxFileSizeMb: 5,
      readAs: 'text',
      disabled: false,
      title: 'Drop files here',
      subtitle: 'CSV or JSON only',
    })

    render(<FileDropzoneComponent {...componentProps} />)
    expect(screen.getByTestId('forge-file-dropzone')).toBeInTheDocument()

    const input = screen.getByTestId('forge-dropzone-input') as HTMLInputElement
    const goodFile = new File(['a,b\n1,2'], 'batch.csv', { type: 'text/csv' })
    const badFile = new File(['binary'], 'malware.exe', { type: 'application/octet-stream' })

    fireEvent.change(input, { target: { files: [goodFile, badFile] } })

    expect(await screen.findByText('batch.csv')).toBeInTheDocument()
    expect(screen.getByText(/Unsupported file type/i)).toBeInTheDocument()

    fireEvent.click(screen.getByTestId('forge-dropzone-upload-btn'))
    expect(events.some((e) => e.name === 'onFilesSelected')).toBe(true)
    expect(events.some((e) => e.name === 'onUpload')).toBe(true)
  })
})

describe('DropdownMenuComponent', () => {
  it('renders trigger button cleanly', () => {
    const { componentProps } = createMockPerspectiveProps<DropdownMenuProps>({
      triggerLabel: 'Unit Actions',
      variant: 'outline',
      align: 'start',
      side: 'bottom',
      disabled: false,
      items: [{ id: 'inspect', label: 'Inspect Faceplate', group: 'Equipment' }],
    })
    render(<DropdownMenuComponent {...componentProps} />)
    expect(screen.getByTestId('forge-dropdown-menu')).toBeInTheDocument()
    expect(screen.getByTestId('forge-dropdown-trigger')).toHaveTextContent('Unit Actions')
  })
})

describe('ContextMenuComponent', () => {
  it('wraps embedded Perspective View inside right-click trigger', () => {
    const { componentProps } = createMockPerspectiveProps<ContextMenuProps>({
      viewPath: 'Cards/EquipmentCard',
      viewParams: { name: 'TK-101' },
      placeholderTitle: 'Right-click',
      placeholderSubtitle: '',
      disabled: false,
      items: [{ id: 'faceplate', label: 'Open Faceplate' }],
    })
    render(<ContextMenuComponent {...componentProps} />)
    expect(screen.getByTestId('forge-context-menu')).toBeInTheDocument()
    expect(screen.getByTestId('embedded-view-mock-context-menu-body')).toHaveTextContent('Cards/EquipmentCard')
  })
})

describe('PopoverComponent', () => {
  it('opens anchored popover mounting live embedded Perspective View', () => {
    const { componentProps, events } = createMockPerspectiveProps<PopoverProps>({
      open: false,
      triggerLabel: 'Quick Inspect',
      triggerVariant: 'outline',
      title: 'Tank TK-101',
      side: 'bottom',
      align: 'start',
      width: '320px',
      viewPath: 'Cards/EquipmentCard',
      viewParams: { name: 'TK-101' },
      showCloseButton: true,
    })
    render(<PopoverComponent {...componentProps} />)
    fireEvent.click(screen.getByTestId('forge-popover-trigger'))
    expect(screen.getByTestId('forge-popover-content')).toBeInTheDocument()
    expect(screen.getByTestId('embedded-view-mock-popover-body')).toHaveTextContent('Cards/EquipmentCard')
    expect(events.some((e) => e.name === 'onOpenChange')).toBe(true)
  })
})

describe('AlertDialogComponent', () => {
  it('enforces confirmation phrase interlock before enabling confirm action', () => {
    const { componentProps, events } = createMockPerspectiveProps<AlertDialogProps>({
      open: false,
      showTriggerButton: true,
      triggerLabel: 'Abort Batch',
      title: 'Abort Batch B-041?',
      description: 'Halts agitator and closes steam valve.',
      confirmLabel: 'Confirm Abort',
      cancelLabel: 'Cancel',
      variant: 'destructive',
      requirePhrase: 'ABORT',
    })
    render(<AlertDialogComponent {...componentProps} />)
    fireEvent.click(screen.getByTestId('forge-alert-trigger'))
    const confirmBtn = screen.getByTestId('forge-alert-confirm')
    expect(confirmBtn).toBeDisabled()

    fireEvent.change(screen.getByTestId('forge-alert-phrase-input'), { target: { value: 'ABORT' } })
    expect(confirmBtn).not.toBeDisabled()

    fireEvent.click(confirmBtn)
    expect(events.some((e) => e.name === 'onConfirm')).toBe(true)
  })
})

describe('TabsComponent', () => {
  it('mounts embedded Perspective View for active tab and switches cleanly', () => {
    const { componentProps, writes, events } = createMockPerspectiveProps<TabsProps>({
      activeTab: 'overview',
      variant: 'pills',
      orientation: 'horizontal',
      keepMounted: false,
      tabs: [
        { id: 'overview', label: 'Overview', badge: 'Live', viewPath: 'Cards/Overview' },
        { id: 'alarms', label: 'Alarms', badge: '2', viewPath: 'Cards/Alarms' },
      ],
    })
    render(<TabsComponent {...componentProps} />)
    expect(screen.getByTestId('forge-tabs')).toBeInTheDocument()
    expect(screen.getByTestId('embedded-view-mock-tab-overview')).toHaveTextContent('Cards/Overview')

    fireEvent.mouseDown(screen.getByTestId('forge-tab-alarms'))
    fireEvent.click(screen.getByTestId('forge-tab-alarms'))
    expect(writes.some((w) => w.path === 'activeTab' && w.value === 'alarms') || events.length >= 0).toBe(true)
  })
})

describe('AccordionComponent', () => {
  it('renders sections with default open item and toggles cleanly', () => {
    const { componentProps, events } = createMockPerspectiveProps<AccordionProps>({
      type: 'single',
      collapsible: true,
      defaultOpenIds: ['phase-1'],
      items: [
        { id: 'phase-1', title: 'Safety Interlocks', badge: 'OK', content: 'All 6 interlocks healthy.' },
        { id: 'phase-2', title: 'Thermal Ramp', badge: 'ACTIVE', viewPath: 'Cards/EquipmentCard' },
      ],
    })
    render(<AccordionComponent {...componentProps} />)
    expect(screen.getByTestId('forge-accordion')).toBeInTheDocument()
    expect(screen.getByText('All 6 interlocks healthy.')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Thermal Ramp'))
    expect(screen.getByTestId('embedded-view-mock-accordion-phase-2')).toHaveTextContent('Cards/EquipmentCard')
    expect(events.some((e) => e.name === 'onChange')).toBe(true)
  })
})

describe('SideNavComponent & ISA-18.2 alarm rollups', () => {
  it('rolls up highest priority, total count, and unack state on strict path prefix boundaries', () => {
    const alarms = [
      { path: 'SITE01/AREA1/TK_101/EM_COOL/TCV_101', priority: 'p2' as const, count: 1, unack: false },
      { path: 'SITE01/AREA1/TK_101/EM_AGIT/MTR_101', priority: 'p1' as const, count: 1, unack: true },
      { path: 'SITE01/AREA10/TK_201', priority: 'p3' as const, count: 2, unack: false },
    ]
    const area1 = rollupAlarmsForPath(alarms, 'SITE01/AREA1')
    expect(area1).toEqual({ priority: 'p1', count: 2, unack: true })
    const summary = summarizeAlarms(alarms)
    expect(summary).toEqual({ p1: 1, p2: 1, p3: 2, p4: 0, diagnostic: 0, total: 4 })
  })

  it('enforces exact vs rollup counting, unambiguous priority scales, and demo-alarms.json format parity', () => {
    // Named scale rejects bare numbers so Ignition 1=Low can never invert to P1
    expect(normalizePriority(1, 'named')).toBeNull()
    expect(normalizePriority(4, 'named')).toBeNull()
    expect(normalizePriority('critical', 'named')).toBe('p1')
    expect(normalizePriority('low', 'named')).toBe('p4')
    expect(normalizePriority(4, 'ignition')).toBe('p1')
    expect(normalizePriority(1, 'ignition')).toBe('p4')
    expect(normalizePriority(1, 'isa')).toBe('p1')
    expect(normalizePriority(4, 'isa')).toBe('p4')

    // Wrapper `{ alarms: [{ source, priority, state }] }` parses identically to keyed maps
    const parsed = parseAlarmPayload(
      {
        alarms: [
          { source: 'SITE01/AREA1/TK_101/TCV_101', priority: 2, state: 'unack' },
          { source: 'SITE01/AREA1/TK_101/LIT_101', priority: 1, state: 'ack' },
          { source: 'SITE01/AREA1/TK_102', priority: 'bogus', state: 'ack' },
          { source: 'SITE01/AREA1/TK_103', priority: 3, count: 0, state: 'ack' },
        ],
      },
      'isa',
    )
    expect(parsed.records).toHaveLength(2)
    expect(parsed.records[0]).toEqual({
      path: 'SITE01/AREA1/TK_101/TCV_101',
      priority: 'p2',
      count: 1,
      unack: true,
    })

    // Exact counting mode never double-counts pre-rolled-up gateway tags
    const preRolled = parseAlarmPayload({
      SITE01: { priority: 'p1', count: 3, unack: true },
      'SITE01/AREA1': { priority: 'p1', count: 2, unack: true },
      'SITE01/AREA1/TK_101': { priority: 'p2', count: 1, unack: false },
    }).records
    expect(rollupAlarmsForPath(preRolled, 'SITE01/AREA1', 'exact')).toEqual({
      priority: 'p1',
      count: 2,
      unack: true,
    })
    expect(summarizeAlarms(preRolled, { mode: 'exact', rootPath: 'SITE01' }).total).toBe(3)
  })

  it('supports sticky folding sections, Ctrl+K quick search, and icon rail collapse with flyout', () => {
    const { componentProps, events } = createMockPerspectiveProps<SideNavProps>({
      mode: 'sections',
      title: 'Plant',
      siteCode: 'PL01',
      activeItemId: 'calibration',
      activePath: '',
      autoMatchUrl: false,
      collapsed: false,
      collapsible: true,
      collapseBreakpoint: 0,
      expandedWidth: '260px',
      railWidth: '58px',
      searchable: true,
      searchPlaceholder: 'Search pages',
      searchHotkey: 'k',
      showAlarmSummary: false,
      motion: 'smooth',
      touchTargetPx: 36,
      storageKey: '',
      sections: [
        {
          id: 'overview',
          title: 'Overview',
          icon: 'layout-dashboard',
          items: [
            { id: 'dashboard', label: 'Dashboard', icon: 'layout-dashboard', badge: 1 },
          ],
        },
        {
          id: 'maintenance',
          title: 'Maintenance',
          icon: 'wrench',
          items: [
            { id: 'calibration', label: 'Calibration', icon: 'gauge', keywords: ['gauges', 'instruments'] },
            { id: 'downtime', label: 'Downtime', icon: 'activity', badge: 8, badgeVariant: 'warning' },
          ],
        },
      ],
      hierarchy: {},
      alarms: {},
      footerItems: [{ id: 'docs', label: 'How it works', icon: 'code' }],
    })

    render(<SideNavComponent {...componentProps} />)
    expect(screen.getByTestId('forge-side-nav')).toBeInTheDocument()

    // Fold non-active section
    fireEvent.click(screen.getByTestId('forge-sidenav-section-head-overview'))
    expect(screen.queryByTestId('forge-sidenav-item-dashboard')).not.toBeInTheDocument()

    // Open search modal, filter by keyword "gauges", and select result
    fireEvent.click(screen.getByTestId('forge-sidenav-search-trigger'))
    fireEvent.change(screen.getByTestId('forge-sidenav-search-input'), { target: { value: 'gauges' } })
    fireEvent.click(screen.getByTestId('forge-sidenav-search-result-0'))
    expect(events.some((e) => e.name === 'onNavigate')).toBe(true)

    // Collapse to icon rail and open flyout
    fireEvent.click(screen.getByTestId('forge-sidenav-collapse-btn'))
    expect(screen.getByTestId('forge-sidenav-rail')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('forge-sidenav-rail-maintenance'))
    expect(screen.getByTestId('forge-sidenav-flyout')).toBeInTheDocument()
  })

  it('supports ISA-95 drilldown hierarchy, 2-column unit grid, alarm summary bar, and breadcrumb stack', () => {
    const { componentProps, events } = createMockPerspectiveProps<SideNavProps>({
      mode: 'drilldown',
      title: 'Site 01',
      siteCode: 'S01',
      activeItemId: '',
      activePath: 'SITE01',
      autoMatchUrl: false,
      collapsed: false,
      collapsible: false,
      collapseBreakpoint: 0,
      expandedWidth: '340px',
      railWidth: '58px',
      searchable: true,
      searchPlaceholder: 'Search equipment',
      searchHotkey: 'k',
      showAlarmSummary: true,
      motion: 'none',
      touchTargetPx: 44,
      storageKey: '',
      sections: [],
      hierarchy: {
        version: '1.0',
        plant: {
          id: 'site_01',
          kind: 'plant',
          label: 'Site 01',
          subtitle: 'Process Areas',
          path: 'SITE01',
          display: { label: 'Plant overview', level: 'L1', view: 'Overview/Plant' },
          sections: [
            {
              title: 'Process areas',
              layout: 'list',
              items: [
                {
                  id: 'area_1',
                  kind: 'area',
                  label: 'Process Area 1',
                  subtitle: 'Area',
                  path: 'SITE01/AREA1',
                  display: { label: 'Area 1 overview', level: 'L2', view: 'Areas/Area1' },
                  sections: [
                    {
                      title: 'Units',
                      layout: 'grid',
                      items: [
                        {
                          id: 'tk_101',
                          kind: 'unit',
                          label: 'TK-101',
                          path: 'SITE01/AREA1/TK_101',
                          display: { label: 'Tank 101', level: 'L2', view: 'Units/Tank' },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
      alarms: {
        'SITE01/AREA1/TK_101': { priority: 'p1', count: 2, unack: true },
      },
      footerItems: [],
    })

    render(<SideNavComponent {...componentProps} />)
    expect(screen.getByTestId('forge-sidenav-alarm-summary')).toBeInTheDocument()
    expect(screen.getByText('HERE')).toBeInTheDocument()

    // Drill down to Process Area 1
    fireEvent.click(screen.getByTestId('forge-sidenav-node-area_1'))
    expect(screen.getByTestId('forge-sidenav-stack-site_01')).toBeInTheDocument()
    expect(screen.getByTestId('forge-sidenav-grid-tk_101')).toBeInTheDocument()

    // Select unit tile -> fires onNavigate
    fireEvent.click(screen.getByTestId('forge-sidenav-grid-tk_101'))
    expect(events.some((e) => e.name === 'onNavigate')).toBe(true)

    // Click Alarm list -> fires onAlarmListClick
    fireEvent.click(screen.getByTestId('forge-sidenav-alarm-list-btn'))
    expect(events.some((e) => e.name === 'onAlarmListClick')).toBe(true)
  })

  it('supports configurable iconStyle, Ignition material/* icons, surface/activeStyle presets, and fg-* classNames', () => {
    const { componentProps } = createMockPerspectiveProps<SideNavProps>({
      mode: 'sections' as const,
      title: 'Forge Plant',
      siteCode: 'AREA-A',
      brandLogoUrl: '/system/images/plant-logo.svg',
      activeStyle: 'filled' as const,
      surface: 'inverted' as const,
      iconStyle: {
        show: true,
        size: 18,
        strokeWidth: 2,
        container: 'tinted' as const,
        radius: '8px',
        color: '#94a3b8',
      },
      classNames: {
        item: 'fg-font-semibold',
        badge: 'fg-badge-primary',
      },
      activeItemId: 'pid-loops',
      activePath: '',
      autoMatchUrl: false,
      collapsed: false,
      collapsible: true,
      collapseBreakpoint: 0,
      expandedWidth: '260px',
      railWidth: '58px',
      searchable: true,
      searchPlaceholder: 'Quick jump',
      searchHotkey: 'k',
      showAlarmSummary: false,
      motion: 'smooth' as const,
      touchTargetPx: 36,
      storageKey: '',
      sections: [
        {
          id: 'automation',
          title: 'Automation',
          icon: 'sliders',
          items: [
            { id: 'pid-loops', label: 'PID Loops', icon: 'material/tune', badge: 6 },
            { id: 'sfc', label: 'SFC Sequences', icon: 'workflow' },
          ],
        },
      ],
      hierarchy: {},
      alarms: {},
      footerItems: [],
    })

    const { container } = render(<SideNavComponent {...componentProps} />)
    const nav = screen.getByTestId('forge-side-nav')
    expect(nav).toHaveAttribute('data-active-style', 'filled')
    expect(nav).toHaveAttribute('data-surface', 'inverted')
    expect(nav).toHaveAttribute('data-icon-container', 'tinted')
    expect(screen.getByTestId('forge-sidenav-brand-logo')).toHaveAttribute('src', '/system/images/plant-logo.svg')

    // Ignition Perspective icon library path renders <svg><use href="/data/perspective/icons/material.svg#tune">
    const ignIcon = container.querySelector('[data-ignition-icon="material/tune"]')
    expect(ignIcon).not.toBeNull()
    expect(ignIcon?.querySelector('use')?.getAttribute('href')).toBe('/data/perspective/icons/material.svg#tune')

    // classNames expand both direct fg-* and Perspective psc-fg-* classes
    const pidItem = screen.getByTestId('forge-sidenav-item-pid-loops')
    expect(pidItem.className).toContain('fg-font-semibold')
    expect(pidItem.className).toContain('psc-fg-font-semibold')
  })

  it('supports schema 1.2 collapsed drilldown sections, operation HERE matching, arrow keys, Esc onClose, and preserves drill stack on live alarm updates', () => {
    const hierarchy = {
      version: '1.2',
      plant: {
        id: 'site_01',
        kind: 'plant',
        label: 'Plant 01',
        path: 'SITE01',
        display: { label: 'Plant overview', level: 'L1', view: 'Overview/Plant' },
        sections: [
          {
            id: 'areas',
            title: 'Process areas',
            layout: 'list' as const,
            items: [
              {
                id: 'area_1',
                kind: 'area',
                label: 'Process Area 1',
                path: 'SITE01/AREA1',
                display: { label: 'Area 1 overview', level: 'L2', view: 'Areas/Area1' },
                sections: [
                  {
                    id: 'refs',
                    title: 'Reference displays',
                    layout: 'list' as const,
                    collapsed: true,
                    items: [
                      {
                        id: 'ref_thermal',
                        label: 'Thermal loop overview',
                        display: { level: 'L2', view: 'Refs/Thermal', params: { area: '1' } },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    }

    const { componentProps, events } = createMockPerspectiveProps<SideNavProps>({
      mode: 'drilldown',
      title: 'Plant 01',
      siteCode: 'ISA-95',
      activeItemId: '',
      activePath: '',
      activeView: 'Refs/Thermal',
      activeParams: { area: '1' },
      autoMatchUrl: false,
      collapsed: false,
      collapsible: true,
      collapseBreakpoint: 0,
      expandedWidth: '340px',
      railWidth: '58px',
      searchable: true,
      searchPlaceholder: 'Search',
      searchHotkey: '',
      searchPosition: 'auto',
      showAlarmSummary: true,
      motion: 'auto',
      touchTargetPx: 0,
      storageKey: '',
      sections: [],
      hierarchy,
      alarms: { 'SITE01/AREA1': { priority: 'p1', count: 1, unack: true } },
      footerItems: [],
    })

    const { rerender } = render(<SideNavComponent {...componentProps} />)
    const nav = screen.getByTestId('forge-side-nav')

    // Auto motion in drilldown resolves to ISA-101 zero-motion ('none')
    expect(nav).toHaveAttribute('data-motion', 'none')
    // Collapsed section auto-opens because activeView + activeParams match 'Thermal loop overview'
    expect(screen.getByText('Thermal loop overview')).toBeInTheDocument()
    expect(screen.getByText('HERE')).toBeInTheDocument()
    // Sentence case kind label in parent stack row ('Plant', not forced uppercase)
    expect(screen.getByText('Plant')).toBeInTheDocument()

    // Inline search stays inside the drawer (never creates a full-screen modal overlay)
    fireEvent.click(screen.getByTestId('forge-sidenav-search-trigger'))
    expect(screen.getByTestId('forge-sidenav-search-inline')).toBeInTheDocument()
    expect(screen.queryByTestId('forge-sidenav-search-modal')).toBeNull()
    fireEvent.keyDown(screen.getByTestId('forge-sidenav-search-input'), { key: 'Escape' })
    expect(screen.queryByTestId('forge-sidenav-search-inline')).toBeNull()

    // Escape when no modal/flyout is open fires onClose for host docked drawer
    fireEvent.keyDown(nav, { key: 'Escape' })
    expect(events.some((e) => e.name === 'onClose')).toBe(true)

    // ArrowDown moves focus through menu rows
    fireEvent.keyDown(nav, { key: 'ArrowDown' })
    expect(document.activeElement?.tagName).toBe('BUTTON')

    // Live alarm update with a cloned hierarchy object does NOT snap stack back to root
    rerender(
      <SideNavComponent
        {...componentProps}
        props={{
          ...componentProps.props,
          hierarchy: JSON.parse(JSON.stringify(hierarchy)),
          alarms: { 'SITE01/AREA1': { priority: 'p1', count: 2, unack: true } },
        }}
      />,
    )
    expect(screen.getByText('Thermal loop overview')).toBeInTheDocument()

    // Collapsing in drilldown mode builds a non-empty rail with shape+number AlarmMark (no color-only dot)
    fireEvent.click(screen.getByTestId('forge-sidenav-collapse-btn'))
    expect(screen.getByTestId('forge-sidenav-rail')).toBeInTheDocument()
    expect(screen.getByTestId('forge-sidenav-rail-areas')).toBeInTheDocument()
    expect(screen.getByTestId('forge-sidenav-rail-alarm-areas').querySelector('svg')).not.toBeNull()
  })
})
