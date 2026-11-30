import React, { useEffect, useMemo, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as Dialog from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import '@/shared/theme.css'
import './command-palette.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const COMMAND_PALETTE_COMPONENT_TYPE = 'crucible.ui.command-palette'

export interface CommandItemSpec {
  id: string
  label: string
  group?: string
  subtitle?: string
  shortcut?: string
  keywords?: string[]
  disabled?: boolean
  meta?: Record<string, unknown>
}

export interface CommandPaletteProps {
  open: boolean
  items: CommandItemSpec[]
  placeholder: string
  emptyText: string
  hotkey: string
  enableHotkey: boolean
  showTriggerButton: boolean
  triggerLabel: string
}

export function CommandPaletteComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<CommandPaletteProps>) {
  const [open, setOpen] = useState(Boolean(props.open))

  useEffect(() => {
    setOpen(Boolean(props.open))
  }, [props.open])

  const updateOpen = (next: boolean) => {
    setOpen(next)
    store?.props.write('open', next)
    componentEvents.fireComponentEvent('onOpenChange', { open: next })
  }

  useEffect(() => {
    if (!props.enableHotkey || !props.hotkey) return
    const key = props.hotkey.toLowerCase()
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === key) {
        e.preventDefault()
        updateOpen(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.enableHotkey, props.hotkey, open])

  useCrucibleBridge(store, () => ({
    open: () => updateOpen(true),
    close: () => updateOpen(false),
    toggle: () => updateOpen(!open),
    isOpen: () => open,
  }))

  const grouped = useMemo(() => {
    const map = new Map<string, CommandItemSpec[]>()
    for (const item of props.items ?? []) {
      const g = item.group || 'Commands'
      if (!map.has(g)) map.set(g, [])
      map.get(g)!.push(item)
    }
    return [...map.entries()]
  }, [props.items])

  return (
    <div {...emit({ classes: ['crucible-root'] })} data-testid="crucible-command-palette">
      {props.showTriggerButton && (
        <button
          type="button"
          className="crucible-btn"
          data-testid="crucible-cmdk-trigger"
          onClick={() => updateOpen(true)}
        >
          <Search size={13} />
          <span>{props.triggerLabel || 'Command Palette'}</span>
        </button>
      )}

      <Dialog.Root open={open} onOpenChange={updateOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="crucible-cmdk-overlay" />
          <Dialog.Content className="crucible-cmdk-dialog" aria-label="Command palette">
            <Dialog.Title style={{ display: 'none' }}>Command Palette</Dialog.Title>
            <Command label="Command Palette">
              <div className="crucible-cmdk-input-wrap">
                <Search size={15} color="var(--crucible-text-muted)" />
                <Command.Input
                  className="crucible-cmdk-input"
                  placeholder={props.placeholder || 'Jump to screen, equipment, or command...'}
                  autoFocus
                />
              </div>
              <Command.List className="crucible-cmdk-list">
                <Command.Empty className="crucible-cmdk-empty">
                  {props.emptyText || 'No matching commands.'}
                </Command.Empty>
                {grouped.map(([groupName, groupItems]) => (
                  <Command.Group key={groupName} heading={groupName} className="crucible-cmdk-group">
                    {groupItems.map((item) => (
                      <Command.Item
                        key={item.id}
                        value={`${item.label} ${item.subtitle ?? ''} ${(item.keywords ?? []).join(' ')}`}
                        disabled={Boolean(item.disabled)}
                        className="crucible-cmdk-item"
                        onSelect={() => {
                          componentEvents.fireComponentEvent('onSelect', {
                            id: item.id,
                            label: item.label,
                            group: item.group ?? null,
                            meta: item.meta ?? {},
                          })
                          updateOpen(false)
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: 500 }}>{item.label}</span>
                          {item.subtitle && (
                            <span style={{ fontSize: 11, color: 'var(--crucible-text-muted)' }}>
                              {item.subtitle}
                            </span>
                          )}
                        </div>
                        {item.shortcut && <kbd className="crucible-cmdk-kbd">{item.shortcut}</kbd>}
                      </Command.Item>
                    ))}
                  </Command.Group>
                ))}
              </Command.List>
            </Command>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

export class CommandPaletteMeta implements ComponentMeta {
  getComponentType(): string {
    return COMMAND_PALETTE_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return CommandPaletteComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 200, height: 36 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): CommandPaletteProps {
    return {
      open: tree.readBoolean('open', false),
      items: (tree.readArray('items', []) as unknown as CommandItemSpec[]) ?? [],
      placeholder: tree.readString('placeholder', 'Jump to screen, equipment, or command...'),
      emptyText: tree.readString('emptyText', 'No matching commands.'),
      hotkey: tree.readString('hotkey', 'k'),
      enableHotkey: tree.readBoolean('enableHotkey', true),
      showTriggerButton: tree.readBoolean('showTriggerButton', true),
      triggerLabel: tree.readString('triggerLabel', 'Command Palette'),
    }
  }
}
