import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react'
import '@/shared/theme.css'
import './cascader.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const CASCADER_COMPONENT_TYPE = 'crucible.ui.cascader'

export interface CascaderOption {
  value: string
  label: string
  disabled?: boolean
  children?: CascaderOption[]
}

export interface CascaderProps {
  options: CascaderOption[]
  value: string[] | string[][]
  multiple: boolean
  searchable: boolean
  changeOnSelect: boolean
  clearable: boolean
  disabled: boolean
  separator: string
  placeholder: string
}

interface FlatPath {
  values: string[]
  labels: string[]
  disabled: boolean
  isLeaf: boolean
}

function flattenOptions(
  options: CascaderOption[],
  parentVals: string[] = [],
  parentLabels: string[] = [],
  parentDisabled = false,
): FlatPath[] {
  const out: FlatPath[] = []
  for (const opt of options) {
    const vals = [...parentVals, opt.value]
    const labels = [...parentLabels, opt.label]
    const disabled = parentDisabled || Boolean(opt.disabled)
    const hasChildren = Array.isArray(opt.children) && opt.children.length > 0
    out.push({ values: vals, labels, disabled, isLeaf: !hasChildren })
    if (hasChildren) {
      out.push(...flattenOptions(opt.children!, vals, labels, disabled))
    }
  }
  return out
}

function pathKey(path: string[]): string {
  return path.join('\u0000')
}

function resolveLabels(options: CascaderOption[], path: string[]): string[] {
  const labels: string[] = []
  let level = options
  for (const seg of path) {
    const found = level.find((o) => o.value === seg)
    if (!found) {
      labels.push(seg)
      break
    }
    labels.push(found.label)
    level = found.children ?? []
  }
  return labels
}

function normalizeSelectedPaths(value: string[] | string[][], multiple: boolean): string[][] {
  if (!Array.isArray(value) || value.length === 0) return []
  if (multiple) {
    if (Array.isArray(value[0])) return value as string[][]
    return [value as string[]]
  }
  if (Array.isArray(value[0])) return [value[0] as string[]]
  return [value as string[]]
}

export function CascaderComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<CascaderProps>) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selectedPaths = useMemo(
    () => normalizeSelectedPaths(props.value, props.multiple),
    [props.value, props.multiple],
  )
  const [activePath, setActivePath] = useState<string[]>(() => selectedPaths[0] ?? [])

  useEffect(() => {
    if (selectedPaths[0]) {
      setActivePath(selectedPaths[0])
    }
  }, [selectedPaths])

  useEffect(() => {
    if (!open) return
    const onDocClick = (evt: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(evt.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const commitSelection = (nextPaths: string[][]) => {
    const cleared = nextPaths.length === 0
    if (props.multiple) {
      store?.props.write('value', nextPaths)
      componentEvents.fireComponentEvent('onChange', {
        value: nextPaths,
        leafValue: nextPaths.map((p) => p[p.length - 1] ?? null),
        selectedPath: nextPaths.map((p) => ({
          values: p,
          labels: resolveLabels(props.options, p),
        })),
        cleared,
      })
    } else {
      const single = nextPaths[0] ?? []
      store?.props.write('value', single)
      componentEvents.fireComponentEvent('onChange', {
        value: single,
        leafValue: single[single.length - 1] ?? null,
        selectedPath: resolveLabels(props.options, single).map((label, idx) => ({
          value: single[idx],
          label,
        })),
        cleared,
      })
    }
  }

  useCrucibleBridge(store, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
    clear: () => commitSelection([]),
    getValue: () => props.value,
  }))

  const columns = useMemo(() => {
    const cols: CascaderOption[][] = [props.options]
    let level = props.options
    for (const seg of activePath) {
      const found = level.find((o) => o.value === seg)
      if (found?.children && found.children.length > 0) {
        cols.push(found.children)
        level = found.children
      } else {
        break
      }
    }
    return cols
  }, [props.options, activePath])

  const flatMatches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return flattenOptions(props.options).filter((item) => {
      if (!props.changeOnSelect && !item.isLeaf) return false
      return item.labels.join(' ').toLowerCase().includes(q)
    })
  }, [props.options, query, props.changeOnSelect])

  const selectedKeys = useMemo(() => new Set(selectedPaths.map(pathKey)), [selectedPaths])

  const handleSelectPath = (path: string[], isLeaf: boolean) => {
    setActivePath(path)
    if (!isLeaf && !props.changeOnSelect) return

    if (props.multiple) {
      const key = pathKey(path)
      const exists = selectedKeys.has(key)
      const next = exists
        ? selectedPaths.filter((p) => pathKey(p) !== key)
        : [...selectedPaths, path]
      commitSelection(next)
    } else {
      commitSelection([path])
      if (isLeaf) {
        setOpen(false)
        setQuery('')
      }
    }
  }

  const removeTag = (path: string[], e: React.MouseEvent) => {
    e.stopPropagation()
    const key = pathKey(path)
    commitSelection(selectedPaths.filter((p) => pathKey(p) !== key))
  }

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-cascader'] })} ref={rootRef}>
      <button
        type="button"
        className="crucible-cascader-trigger"
        disabled={props.disabled}
        aria-expanded={open}
        data-testid="crucible-cascader-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="crucible-cascader-tags">
          {selectedPaths.length === 0 ? (
            <span style={{ color: 'var(--crucible-text-muted)' }}>{props.placeholder}</span>
          ) : props.multiple ? (
            selectedPaths.map((p) => (
              <span key={pathKey(p)} className="crucible-cascader-tag">
                {resolveLabels(props.options, p).join(props.separator)}
                <X size={12} onClick={(e) => removeTag(p, e)} />
              </span>
            ))
          ) : (
            <span>{resolveLabels(props.options, selectedPaths[0]).join(props.separator)}</span>
          )}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {props.clearable && selectedPaths.length > 0 && !props.disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation()
                commitSelection([])
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation()
                  commitSelection([])
                }
              }}
            >
              <X size={14} />
            </span>
          )}
          <ChevronDown size={15} />
        </span>
      </button>

      {open && (
        <div className="crucible-cascader-popover" role="listbox">
          {props.searchable && (
            <div className="crucible-cascader-search">
              <input
                type="text"
                className="crucible-input"
                placeholder="Filter hierarchy..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
              />
            </div>
          )}

          {query.trim() ? (
            <div className="crucible-cascader-search-results">
              {flatMatches.length === 0 ? (
                <div style={{ padding: 12, fontSize: 12, color: 'var(--crucible-text-muted)' }}>
                  No matching items
                </div>
              ) : (
                flatMatches.map((m) => {
                  const isSel = selectedKeys.has(pathKey(m.values))
                  return (
                    <button
                      key={pathKey(m.values)}
                      type="button"
                      disabled={m.disabled}
                      className={`crucible-cascader-item ${isSel ? 'active' : ''}`}
                      onClick={() => handleSelectPath(m.values, m.isLeaf)}
                    >
                      <span>{m.labels.join(props.separator)}</span>
                      {isSel && <Check size={14} />}
                    </button>
                  )
                })
              )}
            </div>
          ) : (
            <div className="crucible-cascader-columns">
              {columns.map((col, depth) => (
                <div key={depth} className="crucible-cascader-col">
                  {col.map((opt) => {
                    const hasChildren = Boolean(opt.children && opt.children.length > 0)
                    const candidatePath = [...activePath.slice(0, depth), opt.value]
                    const isActive = activePath[depth] === opt.value
                    const isSelected = selectedKeys.has(pathKey(candidatePath))
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={Boolean(opt.disabled)}
                        className={`crucible-cascader-item ${isActive || isSelected ? 'active' : ''}`}
                        onClick={() => handleSelectPath(candidatePath, !hasChildren)}
                      >
                        <span>{opt.label}</span>
                        {hasChildren ? (
                          <ChevronRight size={14} />
                        ) : isSelected ? (
                          <Check size={14} />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export class CascaderMeta implements ComponentMeta {
  getComponentType(): string {
    return CASCADER_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return CascaderComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 280, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): CascaderProps {
    return {
      options: (tree.readArray('options', []) as CascaderOption[]) ?? [],
      value: (tree.readArray('value', []) as string[] | string[][]) ?? [],
      multiple: tree.readBoolean('multiple', false),
      searchable: tree.readBoolean('searchable', true),
      changeOnSelect: tree.readBoolean('changeOnSelect', false),
      clearable: tree.readBoolean('clearable', true),
      disabled: tree.readBoolean('disabled', false),
      separator: tree.readString('separator', ' / '),
      placeholder: tree.readString('placeholder', 'Select equipment...'),
    }
  }
}
