import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown } from 'lucide-react'
import '@/shared/theme.css'
import './dropdown-menu.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const DROPDOWN_MENU_COMPONENT_TYPE = 'crucible.ui.dropdown-menu'

export interface MenuItemSpec {
  id: string
  label: string
  group?: string
  shortcut?: string
  destructive?: boolean
  disabled?: boolean
  meta?: Record<string, unknown>
}

export interface DropdownMenuProps {
  triggerLabel: string
  variant: 'default' | 'primary' | 'outline' | 'ghost'
  align: 'start' | 'center' | 'end'
  side: 'bottom' | 'top' | 'right' | 'left'
  disabled: boolean
  items: MenuItemSpec[]
}

function groupItems(items: MenuItemSpec[]): Array<[string, MenuItemSpec[]]> {
  const map = new Map<string, MenuItemSpec[]>()
  for (const item of items) {
    const g = item.group || ''
    if (!map.has(g)) map.set(g, [])
    map.get(g)!.push(item)
  }
  return Array.from(map.entries())
}

export function DropdownMenuComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<DropdownMenuProps>) {
  const [open, setOpen] = useState(false)
  const openRef = useRef(open)
  openRef.current = open

  const items = Array.isArray(props.items) ? props.items : []
  const grouped = useMemo(() => groupItems(items), [items])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    componentEvents.fireComponentEvent('onOpenChange', { open: next })
  }

  useCrucibleBridge(store, () => ({
    open: () => {
      handleOpenChange(true)
      return true
    },
    close: () => {
      handleOpenChange(false)
      return true
    },
    isOpen: () => openRef.current,
  }))

  useEffect(() => {
    if (props.disabled && open) setOpen(false)
  }, [props.disabled, open])

  const variantClass =
    props.variant === 'primary'
      ? 'crucible-btn crucible-btn-primary'
      : props.variant === 'ghost'
        ? 'crucible-btn crucible-dropdown-btn-ghost'
        : 'crucible-btn'

  return (
    <div {...emit({ classes: ['crucible-root'] })} data-testid="crucible-dropdown-menu">
      <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
        <DropdownMenu.Trigger asChild disabled={Boolean(props.disabled)}>
          <button type="button" className={variantClass} data-testid="crucible-dropdown-trigger">
            <span>{props.triggerLabel || 'Actions'}</span>
            <ChevronDown size={14} />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="crucible-root crucible-dropdown-content"
            side={props.side || 'bottom'}
            align={props.align || 'start'}
            sideOffset={6}
            data-testid="crucible-dropdown-content"
          >
            {grouped.map(([groupName, groupList], groupIdx) => (
              <React.Fragment key={groupName || `group-${groupIdx}`}>
                {groupIdx > 0 && <DropdownMenu.Separator className="crucible-dropdown-separator" />}
                {groupName && (
                  <DropdownMenu.Label className="crucible-dropdown-label">
                    {groupName}
                  </DropdownMenu.Label>
                )}
                {groupList.map((item) => (
                  <DropdownMenu.Item
                    key={item.id}
                    disabled={Boolean(item.disabled)}
                    className={`crucible-dropdown-item ${item.destructive ? 'is-destructive' : ''}`}
                    onSelect={() => {
                      componentEvents.fireComponentEvent('onSelect', {
                        id: item.id,
                        label: item.label,
                        group: item.group ?? '',
                        destructive: Boolean(item.destructive),
                        meta: item.meta ?? {},
                      })
                    }}
                  >
                    <span>{item.label}</span>
                    {item.shortcut && <span className="crucible-dropdown-shortcut">{item.shortcut}</span>}
                  </DropdownMenu.Item>
                ))}
              </React.Fragment>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}

export class DropdownMenuMeta implements ComponentMeta {
  getComponentType(): string {
    return DROPDOWN_MENU_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return DropdownMenuComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 150, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): DropdownMenuProps {
    return {
      triggerLabel: tree.readString('triggerLabel', 'Actions'),
      variant: (tree.readString('variant', 'outline') as DropdownMenuProps['variant']) ?? 'outline',
      align: (tree.readString('align', 'start') as DropdownMenuProps['align']) ?? 'start',
      side: (tree.readString('side', 'bottom') as DropdownMenuProps['side']) ?? 'bottom',
      disabled: tree.readBoolean('disabled', false),
      items: (tree.readArray('items', []) as MenuItemSpec[]) ?? [],
    }
  }
}
