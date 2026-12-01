import React, { useMemo, useRef } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as ContextMenu from '@radix-ui/react-context-menu'
import '@/shared/theme.css'
import './context-menu.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { ForgeBridgeDelegate, useForgeBridge } from '@/shared/jsBridge'

export const CONTEXT_MENU_COMPONENT_TYPE = 'forge.ui.context-menu'

export interface ContextMenuItemSpec {
  id: string
  label: string
  group?: string
  shortcut?: string
  destructive?: boolean
  disabled?: boolean
  meta?: Record<string, unknown>
}

export interface ContextMenuProps {
  viewPath: string
  viewParams: Record<string, unknown>
  placeholderTitle: string
  placeholderSubtitle: string
  disabled: boolean
  items: ContextMenuItemSpec[]
}

function groupItems(items: ContextMenuItemSpec[]): Array<[string, ContextMenuItemSpec[]]> {
  const map = new Map<string, ContextMenuItemSpec[]>()
  for (const item of items) {
    const g = item.group || ''
    if (!map.has(g)) map.set(g, [])
    map.get(g)!.push(item)
  }
  return Array.from(map.entries())
}

export function ContextMenuComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<ContextMenuProps>) {
  const lastActionRef = useRef<Record<string, unknown> | null>(null)
  const items = Array.isArray(props.items) ? props.items : []
  const grouped = useMemo(() => groupItems(items), [items])

  useForgeBridge(store, () => ({
    getLastAction: () => lastActionRef.current,
  }))

  return (
    <div {...emit({ classes: ['forge-root'] })} data-testid="forge-context-menu">
      <ContextMenu.Root
        onOpenChange={(open) => componentEvents.fireComponentEvent('onOpenChange', { open })}
      >
        <ContextMenu.Trigger
          disabled={Boolean(props.disabled)}
          className="forge-context-trigger"
          data-testid="forge-context-trigger"
        >
          {props.viewPath ? (
            <EmbeddedPerspectiveView
              store={store}
              viewPath={props.viewPath}
              viewParams={props.viewParams}
              slotId="context-menu-body"
            />
          ) : (
            <div className="forge-context-placeholder">
              <div className="forge-context-placeholder-title">
                {props.placeholderTitle || 'Right-click for equipment actions'}
              </div>
              <div className="forge-context-placeholder-sub">
                {props.placeholderSubtitle || 'Configure viewPath to wrap any live Perspective View'}
              </div>
            </div>
          )}
        </ContextMenu.Trigger>

        <ContextMenu.Portal>
          <ContextMenu.Content
            className="forge-root forge-context-content"
            data-testid="forge-context-content"
          >
            {grouped.map(([groupName, groupList], groupIdx) => (
              <React.Fragment key={groupName || `group-${groupIdx}`}>
                {groupIdx > 0 && <ContextMenu.Separator className="forge-context-separator" />}
                {groupName && (
                  <ContextMenu.Label className="forge-context-label">
                    {groupName}
                  </ContextMenu.Label>
                )}
                {groupList.map((item) => (
                  <ContextMenu.Item
                    key={item.id}
                    disabled={Boolean(item.disabled)}
                    className={`forge-context-item ${item.destructive ? 'is-destructive' : ''}`}
                    onSelect={() => {
                      const payload = {
                        id: item.id,
                        label: item.label,
                        group: item.group ?? '',
                        destructive: Boolean(item.destructive),
                        meta: item.meta ?? {},
                      }
                      lastActionRef.current = payload
                      componentEvents.fireComponentEvent('onSelect', payload)
                    }}
                  >
                    <span>{item.label}</span>
                    {item.shortcut && <span className="forge-context-shortcut">{item.shortcut}</span>}
                  </ContextMenu.Item>
                ))}
              </React.Fragment>
            ))}
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>
    </div>
  )
}

export class ContextMenuMeta implements ComponentMeta {
  getComponentType(): string {
    return CONTEXT_MENU_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return ContextMenuComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 260, height: 110 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new ForgeBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): ContextMenuProps {
    return {
      viewPath: tree.readString('viewPath', ''),
      viewParams: (tree.read('viewParams', {}) as Record<string, unknown>) ?? {},
      placeholderTitle: tree.readString('placeholderTitle', 'Right-click for equipment actions'),
      placeholderSubtitle: tree.readString(
        'placeholderSubtitle',
        'Configure viewPath to wrap any live Perspective View',
      ),
      disabled: tree.readBoolean('disabled', false),
      items: (tree.readArray('items', []) as ContextMenuItemSpec[]) ?? [],
    }
  }
}
