import React, { useEffect, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as Popover from '@radix-ui/react-popover'
import { Info, X } from 'lucide-react'
import '@/shared/theme.css'
import './popover.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const POPOVER_COMPONENT_TYPE = 'crucible.ui.popover'

export interface PopoverProps {
  open: boolean
  triggerLabel: string
  triggerVariant: 'default' | 'primary' | 'outline' | 'ghost'
  title: string
  side: 'bottom' | 'top' | 'right' | 'left'
  align: 'start' | 'center' | 'end'
  width: string
  viewPath: string
  viewParams: Record<string, unknown>
  showCloseButton: boolean
}

export function PopoverComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<PopoverProps>) {
  const [open, setOpen] = useState(Boolean(props.open))
  const [overrideViewPath, setOverrideViewPath] = useState<string | null>(null)
  const [overrideParams, setOverrideParams] = useState<Record<string, unknown> | null>(null)
  const [overrideTitle, setOverrideTitle] = useState<string | null>(null)
  const openRef = useRef(open)
  openRef.current = open

  useEffect(() => {
    setOpen(Boolean(props.open))
  }, [props.open])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    store?.props.write('open', next)
    componentEvents.fireComponentEvent('onOpenChange', { open: next })
  }

  useCrucibleBridge(store, () => ({
    open: (args: Record<string, unknown>) => {
      if (typeof args.viewPath === 'string') setOverrideViewPath(args.viewPath)
      if (args.viewParams && typeof args.viewParams === 'object') {
        setOverrideParams(args.viewParams as Record<string, unknown>)
      }
      if (typeof args.title === 'string') setOverrideTitle(args.title)
      handleOpenChange(true)
      return true
    },
    close: () => {
      handleOpenChange(false)
      return true
    },
    toggle: () => {
      handleOpenChange(!openRef.current)
      return !openRef.current
    },
    isOpen: () => openRef.current,
  }))

  const activeTitle = overrideTitle ?? props.title
  const activeViewPath = overrideViewPath ?? props.viewPath
  const activeViewParams = overrideParams ?? props.viewParams

  const btnClass =
    props.triggerVariant === 'primary' ? 'crucible-btn crucible-btn-primary' : 'crucible-btn'

  return (
    <div {...emit({ classes: ['crucible-root'] })} data-testid="crucible-popover">
      <Popover.Root open={open} onOpenChange={handleOpenChange}>
        <Popover.Trigger asChild>
          <button type="button" className={btnClass} data-testid="crucible-popover-trigger">
            <Info size={14} />
            <span>{props.triggerLabel || 'Quick Inspect'}</span>
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            className="crucible-root crucible-popover-content"
            side={props.side || 'bottom'}
            align={props.align || 'start'}
            sideOffset={8}
            style={{ width: props.width || '320px' }}
            data-testid="crucible-popover-content"
          >
            {(activeTitle || props.showCloseButton) && (
              <div className="crucible-popover-header">
                <span className="crucible-popover-title">{activeTitle}</span>
                {props.showCloseButton !== false && (
                  <Popover.Close asChild>
                    <button
                      type="button"
                      className="crucible-btn crucible-btn-icon"
                      aria-label="Close popover"
                    >
                      <X size={14} />
                    </button>
                  </Popover.Close>
                )}
              </div>
            )}
            <div className="crucible-popover-body">
              <EmbeddedPerspectiveView
                store={store}
                viewPath={activeViewPath}
                viewParams={activeViewParams}
                slotId="popover-body"
              />
            </div>
            <Popover.Arrow className="crucible-popover-arrow" width={12} height={6} />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}

export class PopoverMeta implements ComponentMeta {
  getComponentType(): string {
    return POPOVER_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return PopoverComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 160, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): PopoverProps {
    return {
      open: tree.readBoolean('open', false),
      triggerLabel: tree.readString('triggerLabel', 'Quick Inspect'),
      triggerVariant: (tree.readString('triggerVariant', 'outline') as PopoverProps['triggerVariant']) ?? 'outline',
      title: tree.readString('title', 'Unit Quick View'),
      side: (tree.readString('side', 'bottom') as PopoverProps['side']) ?? 'bottom',
      align: (tree.readString('align', 'start') as PopoverProps['align']) ?? 'start',
      width: tree.readString('width', '320px'),
      viewPath: tree.readString('viewPath', ''),
      viewParams: (tree.read('viewParams', {}) as Record<string, unknown>) ?? {},
      showCloseButton: tree.readBoolean('showCloseButton', true),
    }
  }
}
