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
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const CONTEXT_MENU_COMPONENT_TYPE = 'crucible.ui.context-menu'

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

  useCrucibleBridge(store, () => ({
    getLastAction: () => lastActionRef.current,
  }))

  return (
    <div {...emit({ classes: ['crucible-root'] })} data-testid="crucible-context-menu">
      <ContextMenu.Root
        onOpenChange={(open) => componentEvents.fireComponentEvent('onOpenChange', { open })}
      >
        <ContextMenu.Trigger
          disabled={Boolean(props.disabled)}
          className="crucible-context-trigger"
          data-testid="crucible-context-trigger"
        >
          {props.viewPath ? (
            <EmbeddedPerspectiveView
              store={store}
              viewPath={props.viewPath}
              viewParams={props.viewParams}
              slotId="context-menu-body"
            />
          ) : (
            <div className="crucible-context-placeholder">
              <div className="crucible-context-placeholder-title">
                {props.placeholderTitle || 'Right-click for equipment actions'}
              </div>
              <div className="crucible-context-placeholder-sub">
                {props.placeholderSubtitle || 'Configure viewPath to wrap any live Perspective View'}
              </div>
            </div>
          )}
        </ContextMenu.Trigger>

        <ContextMenu.Portal>
          <ContextMenu.Content
            className="crucible-root crucible-context-content"
            data-testid="crucible-context-content"
          >
            {grouped.map(([groupName, groupList], groupIdx) => (
              <React.Fragment key={groupName || `group-${groupIdx}`}>
                {groupIdx > 0 && <ContextMenu.Separator className="crucible-context-separator" />}
                {groupName && (
                  <ContextMenu.Label className="crucible-context-label">
                    {groupName}
                  </ContextMenu.Label>
                )}
                {groupList.map((item) => (
                  <ContextMenu.Item
                    key={item.id}
                    disabled={Boolean(item.disabled)}
                    className={`crucible-context-item ${item.destructive ? 'is-destructive' : ''}`}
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
                    {item.shortcut && <span className="crucible-context-shortcut">{item.shortcut}</span>}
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
    return new CrucibleBridgeDelegate(component)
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
