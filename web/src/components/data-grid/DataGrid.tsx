import React, { useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  RowSelectionState,
  SortingState,
  useReactTable,
  VisibilityState,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Columns3, Download } from 'lucide-react'
import '@/shared/theme.css'
import './data-grid.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const DATA_GRID_COMPONENT_TYPE = 'crucible.ui.data-grid'

export interface GridColumnSpec {
  id: string
  header: string
  accessorKey?: string
  width?: number
  sortable?: boolean
  editable?: boolean
  align?: 'left' | 'center' | 'right'
  type?: 'text' | 'number' | 'badge' | 'timestamp'
}

export interface DataGridProps {
  columns: GridColumnSpec[]
  rows: Record<string, unknown>[]
  rowIdKey: string
  searchable: boolean
  selectable: boolean
  multiSelect: boolean
  striped: boolean
  dense: boolean
  showColumnToggle: boolean
  showExportCsv: boolean
  expandableViewPath: string
  rowHeight: number
}

export function exportRowsToCsv(columns: GridColumnSpec[], rows: Record<string, unknown>[]): string {
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? '' : String(val)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = columns.map((c) => escape(c.header)).join(',')
  const body = rows.map((r) => columns.map((c) => escape(r[c.accessorKey || c.id])).join(','))
  return [header, ...body].join('\n')
}

function badgeClass(value: string): string {
  const v = value.toUpperCase()
  if (v.includes('RUN') || v.includes('OK') || v.includes('GOOD') || v.includes('ONLINE') || v.includes('COMPLET')) {
    return 'crucible-badge crucible-badge-success'
  }
  if (v.includes('WARN') || v.includes('HOLD') || v.includes('PAUS')) {
    return 'crucible-badge crucible-badge-warning'
  }
  if (v.includes('FAULT') || v.includes('ERR') || v.includes('ALARM') || v.includes('FAIL')) {
    return 'crucible-badge crucible-badge-danger'
  }
  return 'crucible-badge'
}

export function DataGridComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<DataGridProps>) {
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const [sorting, setSorting] = useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [colMenuOpen, setColMenuOpen] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({})
  const [editingCell, setEditingCell] = useState<{ rowId: string; colId: string; value: string } | null>(null)

  const data = useMemo(() => (Array.isArray(props.rows) ? props.rows : []), [props.rows])
  const colSpecs = useMemo(() => (Array.isArray(props.columns) ? props.columns : []), [props.columns])

  const columns = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    return colSpecs.map((col) => ({
      id: col.id,
      accessorKey: col.accessorKey || col.id,
      header: col.header,
      enableSorting: col.sortable !== false,
      size: col.width,
      meta: col,
    }))
  }, [colSpecs])

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, rowSelection, columnVisibility },
    getRowId: (row, index) => String(row[props.rowIdKey] ?? index),
    enableRowSelection: props.selectable,
    enableMultiRowSelection: props.multiSelect,
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater
      setSorting(next)
      componentEvents.fireComponentEvent('onSortChange', { sorting: next })
    },
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === 'function' ? updater(rowSelection) : updater
      setRowSelection(next)
      const selectedIds = Object.keys(next).filter((k) => next[k])
      const selectedRows = table
        .getRowModel()
        .rows.filter((r) => next[r.id])
        .map((r) => r.original)
      componentEvents.fireComponentEvent('onSelectionChange', {
        selectedRowIds: selectedIds,
        selectedRows,
      })
    },
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const filteredRows = table.getRowModel().rows
  const rowVirtualizer = useVirtualizer({
    count: filteredRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => props.rowHeight || 38,
    overscan: 8,
  })

  const visibleColSpecs = colSpecs.filter((c) => columnVisibility[c.id] !== false)

  useCrucibleBridge(store, () => ({
    getSelectedRows: () =>
      table
        .getRowModel()
        .rows.filter((r) => rowSelection[r.id])
        .map((r) => r.original),
    clearSelection: () => setRowSelection({}),
    setGlobalFilter: (a: { query?: string } = {}) => setGlobalFilter(a.query ?? ''),
    exportCsv: () => exportRowsToCsv(visibleColSpecs, filteredRows.map((r) => r.original)),
    scrollToRow: (a: { index?: number } = {}) => {
      if (typeof a.index === 'number') rowVirtualizer.scrollToIndex(a.index)
    },
  }))

  const handleDownloadCsv = () => {
    const csv = exportRowsToCsv(visibleColSpecs, filteredRows.map((r) => r.original))
    if (typeof Blob === 'undefined' || typeof URL === 'undefined') return
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'export.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const commitEdit = (rowIndex: number, rowId: string, colId: string, oldValue: unknown, rawNew: string, colType?: string) => {
    const parsed = colType === 'number' && rawNew !== '' && !Number.isNaN(Number(rawNew)) ? Number(rawNew) : rawNew
    setEditingCell(null)
    if (parsed !== oldValue) {
      componentEvents.fireComponentEvent('onCellEdit', {
        rowId,
        rowIndex,
        columnId: colId,
        oldValue,
        newValue: parsed,
      })
    }
  }

  const selectedCount = Object.values(rowSelection).filter(Boolean).length

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-grid'] })} data-testid="crucible-data-grid">
      {(props.searchable || props.showColumnToggle || props.showExportCsv) && (
        <div className="crucible-grid-toolbar">
          {props.searchable ? (
            <input
              type="text"
              className="crucible-input crucible-grid-search"
              placeholder="Search rows..."
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          ) : (
            <span />
          )}

          <div className="crucible-grid-actions">
            {props.showColumnToggle && (
              <>
                <button
                  type="button"
                  className="crucible-btn"
                  onClick={() => setColMenuOpen((o) => !o)}
                >
                  <Columns3 size={13} /> Columns
                </button>
                {colMenuOpen && (
                  <div className="crucible-grid-col-menu">
                    {table.getAllLeafColumns().map((col) => (
                      <label key={col.id} style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={col.getIsVisible()}
                          onChange={col.getToggleVisibilityHandler()}
                        />
                        <span>{String(col.columnDef.header)}</span>
                      </label>
                    ))}
                  </div>
                )}
              </>
            )}
            {props.showExportCsv && (
              <button type="button" className="crucible-btn" onClick={handleDownloadCsv}>
                <Download size={13} /> CSV
              </button>
            )}
          </div>
        </div>
      )}

      <div ref={scrollRef} className="crucible-grid-scroll">
        <table className={`crucible-grid-table ${props.dense ? 'dense' : ''}`}>
          <thead className="crucible-grid-thead">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {props.expandableViewPath && <th className="crucible-grid-th" style={{ width: 32 }} />}
                {props.selectable && (
                  <th className="crucible-grid-th" style={{ width: 34 }}>
                    {props.multiSelect && (
                      <input
                        type="checkbox"
                        aria-label="Select all rows"
                        checked={table.getIsAllRowsSelected()}
                        onChange={table.getToggleAllRowsSelectedHandler()}
                      />
                    )}
                  </th>
                )}
                {hg.headers.map((header) => {
                  const meta = header.column.columnDef.meta as GridColumnSpec | undefined
                  const sorted = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      className={`crucible-grid-th ${header.column.getCanSort() ? 'sortable' : ''}`}
                      style={{
                        width: meta?.width,
                        textAlign: meta?.align ?? 'left',
                      }}
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' && <ArrowUp size={12} />}
                        {sorted === 'desc' && <ArrowDown size={12} />}
                      </span>
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColSpecs.length + (props.selectable ? 1 : 0) + (props.expandableViewPath ? 1 : 0)}
                  style={{ padding: 20, textAlign: 'center', color: 'var(--crucible-text-muted)' }}
                >
                  No matching rows
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => {
                const isExpanded = Boolean(expandedRows[row.id])
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      className={`crucible-grid-tr ${props.striped ? 'striped' : ''} ${row.getIsSelected() ? 'selected' : ''}`}
                      onClick={() =>
                        componentEvents.fireComponentEvent('onRowClick', {
                          row: row.original,
                          rowIndex: row.index,
                          rowId: row.id,
                        })
                      }
                    >
                      {props.expandableViewPath && (
                        <td className="crucible-grid-td" style={{ width: 32 }}>
                          <button
                            type="button"
                            className="crucible-btn crucible-btn-icon"
                            aria-label="Expand row"
                            onClick={(e) => {
                              e.stopPropagation()
                              setExpandedRows((prev) => ({ ...prev, [row.id]: !prev[row.id] }))
                            }}
                          >
                            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                          </button>
                        </td>
                      )}
                      {props.selectable && (
                        <td className="crucible-grid-td" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select row ${row.id}`}
                            checked={row.getIsSelected()}
                            onChange={row.getToggleSelectedHandler()}
                          />
                        </td>
                      )}
                      {row.getVisibleCells().map((cell) => {
                        const meta = cell.column.columnDef.meta as GridColumnSpec | undefined
                        const rawVal = cell.getValue()
                        const isEditing =
                          editingCell?.rowId === row.id && editingCell?.colId === cell.column.id

                        return (
                          <td
                            key={cell.id}
                            className="crucible-grid-td"
                            style={{ textAlign: meta?.align ?? 'left' }}
                            onDoubleClick={(e) => {
                              if (!meta?.editable) return
                              e.stopPropagation()
                              setEditingCell({
                                rowId: row.id,
                                colId: cell.column.id,
                                value: rawVal === null || rawVal === undefined ? '' : String(rawVal),
                              })
                            }}
                          >
                            {isEditing && editingCell ? (
                              <input
                                type="text"
                                className="crucible-input"
                                style={{ padding: '2px 6px', fontSize: 12 }}
                                autoFocus
                                value={editingCell.value}
                                onChange={(e) =>
                                  setEditingCell((prev) => (prev ? { ...prev, value: e.target.value } : null))
                                }
                                onBlur={() =>
                                  commitEdit(row.index, row.id, cell.column.id, rawVal, editingCell.value, meta?.type)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    commitEdit(row.index, row.id, cell.column.id, rawVal, editingCell.value, meta?.type)
                                  } else if (e.key === 'Escape') {
                                    setEditingCell(null)
                                  }
                                }}
                              />
                            ) : meta?.type === 'badge' ? (
                              <span className={badgeClass(String(rawVal ?? ''))}>{String(rawVal ?? '')}</span>
                            ) : meta?.type === 'timestamp' && typeof rawVal === 'number' ? (
                              <span style={{ fontFamily: 'var(--crucible-font-mono)', fontSize: 12 }}>
                                {new Date(rawVal).toISOString().replace('T', ' ').slice(0, 19)}
                              </span>
                            ) : (
                              String(rawVal ?? '')
                            )}
                          </td>
                        )
                      })}
                    </tr>
                    {isExpanded && props.expandableViewPath && (
                      <tr>
                        <td
                          colSpan={visibleColSpecs.length + (props.selectable ? 1 : 0) + 1}
                          className="crucible-grid-expanded"
                        >
                          <div style={{ height: 120 }}>
                            <EmbeddedPerspectiveView
                              store={store}
                              viewPath={props.expandableViewPath}
                              viewParams={row.original}
                              slotId={`grid-row-${row.id}`}
                            />
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="crucible-grid-footer">
        <span>
          {filteredRows.length} of {data.length} rows
        </span>
        {props.selectable && <span>{selectedCount} selected</span>}
      </div>
    </div>
  )
}

export class DataGridMeta implements ComponentMeta {
  getComponentType(): string {
    return DATA_GRID_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return DataGridComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 720, height: 340 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): DataGridProps {
    return {
      columns: (tree.readArray('columns', []) as unknown as GridColumnSpec[]) ?? [],
      rows: (tree.readArray('rows', []) as unknown as Record<string, unknown>[]) ?? [],
      rowIdKey: tree.readString('rowIdKey', 'id'),
      searchable: tree.readBoolean('searchable', true),
      selectable: tree.readBoolean('selectable', true),
      multiSelect: tree.readBoolean('multiSelect', true),
      striped: tree.readBoolean('striped', true),
      dense: tree.readBoolean('dense', false),
      showColumnToggle: tree.readBoolean('showColumnToggle', true),
      showExportCsv: tree.readBoolean('showExportCsv', true),
      expandableViewPath: tree.readString('expandableViewPath', ''),
      rowHeight: tree.readNumber('rowHeight', 38),
    }
  }
}
