import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { Check, ChevronsUpDown, Plus, X } from 'lucide-react'
import '@/shared/theme.css'
import './combobox.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const COMBOBOX_COMPONENT_TYPE = 'crucible.ui.combobox'

export interface ComboboxOption {
  value: string
  label: string
  group?: string
  subtitle?: string
  disabled?: boolean
}

export interface ComboboxProps {
  options: ComboboxOption[]
  value: string | string[] | null
  multiple: boolean
  searchable: boolean
  creatable: boolean
  clearable: boolean
  disabled: boolean
  placeholder: string
  emptyText: string
}

function normalizeSelected(value: string | string[] | null, multiple: boolean): string[] {
  if (value === null || value === undefined || value === '') return []
  if (Array.isArray(value)) return multiple ? value : value.slice(0, 1)
  return [String(value)]
}

export function ComboboxComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<ComboboxProps>) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [localOptions, setLocalOptions] = useState<ComboboxOption[]>(() => props.options ?? [])

  useEffect(() => {
    setLocalOptions(props.options ?? [])
  }, [props.options])

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const selected = useMemo(
    () => normalizeSelected(props.value, props.multiple),
    [props.value, props.multiple],
  )
  const selectedSet = useMemo(() => new Set(selected), [selected])

  const optionMap = useMemo(() => {
    const m = new Map<string, ComboboxOption>()
    for (const o of localOptions) m.set(o.value, o)
    return m
  }, [localOptions])

  const commitValues = (next: string[]) => {
    const outVal = props.multiple ? next : (next[0] ?? null)
    const selectedOptions = next.map((v) => optionMap.get(v) ?? { value: v, label: v })
    store?.props.write('value', outVal)
    componentEvents.fireComponentEvent('onChange', {
      value: outVal,
      selectedOptions,
      cleared: next.length === 0,
    })
  }

  useCrucibleBridge(store, () => ({
    open: () => setOpen(true),
    close: () => setOpen(false),
    clear: () => commitValues([]),
    getValue: () => props.value,
  }))

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return localOptions
    return localOptions.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.subtitle ?? '').toLowerCase().includes(q),
    )
  }, [localOptions, query])

  const grouped = useMemo(() => {
    const map = new Map<string, ComboboxOption[]>()
    for (const opt of filtered) {
      const g = opt.group || ''
      if (!map.has(g)) map.set(g, [])
      map.get(g)!.push(opt)
    }
    return [...map.entries()]
  }, [filtered])

  const handleToggle = (val: string) => {
    if (props.multiple) {
      const next = selectedSet.has(val)
        ? selected.filter((v) => v !== val)
        : [...selected, val]
      commitValues(next)
    } else {
      commitValues([val])
      setOpen(false)
      setQuery('')
    }
  }

  const canCreate =
    props.creatable &&
    query.trim().length > 0 &&
    !localOptions.some((o) => o.value.toLowerCase() === query.trim().toLowerCase() || o.label.toLowerCase() === query.trim().toLowerCase())

  const handleCreate = () => {
    const trimmed = query.trim()
    if (!trimmed) return
    const created: ComboboxOption = { value: trimmed, label: trimmed }
    setLocalOptions((prev) => [...prev, created])
    componentEvents.fireComponentEvent('onCreateOption', created)
    handleToggle(trimmed)
    setQuery('')
  }

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-combobox'] })} ref={rootRef} data-testid="crucible-combobox">
      <button
        type="button"
        className="crucible-combobox-trigger"
        disabled={props.disabled}
        aria-expanded={open}
        data-testid="crucible-combobox-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="crucible-combobox-tags">
          {selected.length === 0 ? (
            <span style={{ color: 'var(--crucible-text-muted)' }}>{props.placeholder}</span>
          ) : props.multiple ? (
            selected.map((v) => (
              <span key={v} className="crucible-combobox-tag">
                {optionMap.get(v)?.label ?? v}
                <X
                  size={11}
                  onClick={(e) => {
                    e.stopPropagation()
                    commitValues(selected.filter((x) => x !== v))
                  }}
                />
              </span>
            ))
          ) : (
            <span>{optionMap.get(selected[0])?.label ?? selected[0]}</span>
          )}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {props.clearable && selected.length > 0 && !props.disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation()
                commitValues([])
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation()
                  commitValues([])
                }
              }}
            >
              <X size={14} />
            </span>
          )}
          <ChevronsUpDown size={14} />
        </span>
      </button>

      {open && (
        <div className="crucible-combobox-popover" role="listbox">
          {props.searchable && (
            <div className="crucible-combobox-search">
              <input
                type="text"
                className="crucible-input"
                placeholder="Search..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false)
                  if (e.key === 'Enter' && canCreate) handleCreate()
                }}
                autoFocus
              />
            </div>
          )}

          <div className="crucible-combobox-list">
            {canCreate && (
              <button type="button" className="crucible-combobox-item" onClick={handleCreate}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Plus size={13} /> Create &ldquo;{query.trim()}&rdquo;
                </span>
              </button>
            )}

            {filtered.length === 0 && !canCreate ? (
              <div style={{ padding: 12, textAlign: 'center', fontSize: 12, color: 'var(--crucible-text-muted)' }}>
                {props.emptyText || 'No results found.'}
              </div>
            ) : (
              grouped.map(([groupName, groupOpts]) => (
                <div key={groupName || '__default'}>
                  {groupName && <div className="crucible-combobox-group-label">{groupName}</div>}
                  {groupOpts.map((opt) => {
                    const isSel = selectedSet.has(opt.value)
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={Boolean(opt.disabled)}
                        className={`crucible-combobox-item ${isSel ? 'selected' : ''}`}
                        onClick={() => handleToggle(opt.value)}
                      >
                        <div>
                          <div>{opt.label}</div>
                          {opt.subtitle && (
                            <div style={{ fontSize: 11, color: 'var(--crucible-text-muted)' }}>
                              {opt.subtitle}
                            </div>
                          )}
                        </div>
                        {isSel && <Check size={14} />}
                      </button>
                    )
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export class ComboboxMeta implements ComponentMeta {
  getComponentType(): string {
    return COMBOBOX_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return ComboboxComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 280, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): ComboboxProps {
    const valRaw = tree.read('value', null)
    return {
      options: (tree.readArray('options', []) as unknown as ComboboxOption[]) ?? [],
      value:
        Array.isArray(valRaw)
          ? (valRaw as string[])
          : typeof valRaw === 'string'
            ? valRaw
            : null,
      multiple: tree.readBoolean('multiple', false),
      searchable: tree.readBoolean('searchable', true),
      creatable: tree.readBoolean('creatable', false),
      clearable: tree.readBoolean('clearable', true),
      disabled: tree.readBoolean('disabled', false),
      placeholder: tree.readString('placeholder', 'Select option...'),
      emptyText: tree.readString('emptyText', 'No results found.'),
    }
  }
}
