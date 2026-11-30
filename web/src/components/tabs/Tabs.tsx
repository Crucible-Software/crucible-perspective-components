import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as Tabs from '@radix-ui/react-tabs'
import '@/shared/theme.css'
import './tabs.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const TABS_COMPONENT_TYPE = 'crucible.ui.tabs'

export interface TabItemSpec {
  id: string
  label: string
  badge?: string
  disabled?: boolean
  content?: string
  viewPath?: string
  viewParams?: Record<string, unknown>
}

export interface TabsProps {
  activeTab: string
  variant: 'pills' | 'underline'
  orientation: 'horizontal' | 'vertical'
  keepMounted: boolean
  tabs: TabItemSpec[]
}

export function TabsComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<TabsProps>) {
  const tabs = useMemo<TabItemSpec[]>(() => {
    const raw = Array.isArray(props.tabs) && props.tabs.length > 0 ? props.tabs : []
    return raw.map((t, i) => ({ ...t, id: t.id || `tab-${i}` }))
  }, [props.tabs])

  const defaultId = props.activeTab || tabs[0]?.id || ''
  const [activeTab, setActiveTab] = useState(defaultId)
  const activeRef = useRef(activeTab)
  activeRef.current = activeTab

  useEffect(() => {
    if (props.activeTab && props.activeTab !== activeRef.current) {
      setActiveTab(props.activeTab)
    } else if (!activeRef.current && tabs[0]?.id) {
      setActiveTab(tabs[0].id)
    }
  }, [props.activeTab, tabs])

  const handleChange = (nextId: string) => {
    setActiveTab(nextId)
    store?.props.write('activeTab', nextId)
    const tab = tabs.find((t) => t.id === nextId)
    componentEvents.fireComponentEvent('onTabChange', {
      id: nextId,
      label: tab?.label ?? '',
      viewPath: tab?.viewPath ?? '',
    })
  }

  useCrucibleBridge(store, () => ({
    setActiveTab: (args: Record<string, unknown>) => {
      const id = String(args.id ?? '')
      if (id) handleChange(id)
      return id
    },
    getActiveTab: () => activeRef.current,
  }))

  return (
    <Tabs.Root
      {...emit({ classes: ['crucible-root', 'crucible-tabs'] })}
      value={activeTab}
      onValueChange={handleChange}
      orientation={props.orientation === 'vertical' ? 'vertical' : 'horizontal'}
      data-testid="crucible-tabs"
    >
      <Tabs.List
        className={`crucible-tabs-list ${props.variant === 'underline' ? 'is-underline' : ''}`}
      >
        {tabs.map((tab) => (
          <Tabs.Trigger
            key={tab.id}
            value={tab.id}
            disabled={Boolean(tab.disabled)}
            className="crucible-tabs-trigger"
            data-testid={`crucible-tab-${tab.id}`}
          >
            <span>{tab.label}</span>
            {tab.badge && <span className="crucible-tabs-badge">{tab.badge}</span>}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {tabs.map((tab) => (
        <Tabs.Content
          key={tab.id}
          value={tab.id}
          forceMount={props.keepMounted ? true : undefined}
          hidden={props.keepMounted && activeTab !== tab.id}
          className="crucible-tabs-panel"
          data-testid={`crucible-tab-panel-${tab.id}`}
        >
          {tab.viewPath ? (
            <EmbeddedPerspectiveView
              store={store}
              viewPath={tab.viewPath}
              viewParams={tab.viewParams}
              slotId={`tab-${tab.id}`}
            />
          ) : (
            <div className="crucible-tabs-fallback">
              {tab.content || `Configure viewPath or content for "${tab.label}".`}
            </div>
          )}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}

export class TabsMeta implements ComponentMeta {
  getComponentType(): string {
    return TABS_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return TabsComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 520, height: 220 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): TabsProps {
    return {
      activeTab: tree.readString('activeTab', 'overview'),
      variant: (tree.readString('variant', 'pills') as 'pills' | 'underline') ?? 'pills',
      orientation: (tree.readString('orientation', 'horizontal') as 'horizontal' | 'vertical') ?? 'horizontal',
      keepMounted: tree.readBoolean('keepMounted', false),
      tabs: (tree.readArray('tabs', []) as TabItemSpec[]) ?? [],
    }
  }
}
