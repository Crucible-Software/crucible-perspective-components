import React, { useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as Accordion from '@radix-ui/react-accordion'
import { ChevronDown } from 'lucide-react'
import '@/shared/theme.css'
import './accordion.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const ACCORDION_COMPONENT_TYPE = 'crucible.ui.accordion'

export interface AccordionItemSpec {
  id: string
  title: string
  subtitle?: string
  badge?: string
  content?: string
  viewPath?: string
  viewParams?: Record<string, unknown>
  disabled?: boolean
}

export interface AccordionProps {
  type: 'single' | 'multiple'
  collapsible: boolean
  defaultOpenIds: string[]
  items: AccordionItemSpec[]
}

function badgeTone(badge: string): string {
  const b = badge.toUpperCase()
  if (b.includes('OK') || b.includes('PASS') || b.includes('COMPLET') || b.includes('ACTIVE') || b.includes('RUN')) {
    return 'crucible-badge crucible-badge-success'
  }
  if (b.includes('WARN') || b.includes('HOLD') || b.includes('PEND')) {
    return 'crucible-badge crucible-badge-warning'
  }
  if (b.includes('FAIL') || b.includes('FAULT') || b.includes('ALARM')) {
    return 'crucible-badge crucible-badge-danger'
  }
  return 'crucible-badge'
}

export function AccordionComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<AccordionProps>) {
  const items = useMemo<AccordionItemSpec[]>(() => {
    const raw = Array.isArray(props.items) ? props.items : []
    return raw.map((item, idx) => ({ ...item, id: item.id || `item-${idx}` }))
  }, [props.items])

  const initial = useMemo(() => {
    if (Array.isArray(props.defaultOpenIds) && props.defaultOpenIds.length > 0) {
      return props.defaultOpenIds.map(String)
    }
    return items[0] ? [items[0].id] : []
  }, [props.defaultOpenIds, items])

  const [openIds, setOpenIds] = useState<string[]>(initial)
  const openIdsRef = useRef<string[]>(openIds)
  openIdsRef.current = openIds

  const isMultiple = props.type === 'multiple'

  const updateOpen = (next: string[]) => {
    setOpenIds(next)
    componentEvents.fireComponentEvent('onChange', { openIds: next })
  }

  useCrucibleBridge(store, () => ({
    setOpenIds: (args: Record<string, unknown>) => {
      const ids = Array.isArray(args.ids) ? args.ids.map(String) : []
      updateOpen(isMultiple ? ids : ids.slice(0, 1))
      return ids
    },
    getOpenIds: () => openIdsRef.current,
    expandAll: () => {
      const all = items.map((i) => i.id)
      updateOpen(isMultiple ? all : all.slice(0, 1))
      return all
    },
    collapseAll: () => {
      updateOpen([])
      return []
    },
  }))

  const renderItems = () =>
    items.map((item) => (
      <Accordion.Item
        key={item.id}
        value={item.id}
        disabled={Boolean(item.disabled)}
        className="crucible-accordion-item"
        data-testid={`crucible-accordion-item-${item.id}`}
      >
        <Accordion.Header className="crucible-accordion-header">
          <Accordion.Trigger className="crucible-accordion-trigger">
            <div className="crucible-accordion-title-group">
              <span>{item.title}</span>
              {item.subtitle && <span className="crucible-accordion-subtitle">{item.subtitle}</span>}
            </div>
            <div className="crucible-accordion-right">
              {item.badge && <span className={badgeTone(item.badge)}>{item.badge}</span>}
              <ChevronDown size={15} className="crucible-accordion-chevron" />
            </div>
          </Accordion.Trigger>
        </Accordion.Header>
        <Accordion.Content className="crucible-accordion-content">
          {item.content && <div>{item.content}</div>}
          {item.viewPath && (
            <div className="crucible-accordion-view">
              <EmbeddedPerspectiveView
                store={store}
                viewPath={item.viewPath}
                viewParams={item.viewParams}
                slotId={`accordion-${item.id}`}
              />
            </div>
          )}
        </Accordion.Content>
      </Accordion.Item>
    ))

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-accordion'] })} data-testid="crucible-accordion">
      {isMultiple ? (
        <Accordion.Root type="multiple" value={openIds} onValueChange={updateOpen}>
          {renderItems()}
        </Accordion.Root>
      ) : (
        <Accordion.Root
          type="single"
          collapsible={props.collapsible !== false}
          value={openIds[0] ?? ''}
          onValueChange={(val) => updateOpen(val ? [val] : [])}
        >
          {renderItems()}
        </Accordion.Root>
      )}
    </div>
  )
}

export class AccordionMeta implements ComponentMeta {
  getComponentType(): string {
    return ACCORDION_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return AccordionComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 480, height: 220 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): AccordionProps {
    return {
      type: (tree.readString('type', 'single') as 'single' | 'multiple') ?? 'single',
      collapsible: tree.readBoolean('collapsible', true),
      defaultOpenIds: (tree.readArray('defaultOpenIds', []) as string[]) ?? [],
      items: (tree.readArray('items', []) as AccordionItemSpec[]) ?? [],
    }
  }
}
