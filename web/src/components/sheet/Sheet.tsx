import React, { useEffect, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as Dialog from '@radix-ui/react-dialog'
import { PanelRightOpen, X } from 'lucide-react'
import '@/shared/theme.css'
import './sheet.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { ForgeBridgeDelegate, useForgeBridge } from '@/shared/jsBridge'

export const SHEET_COMPONENT_TYPE = 'forge.ui.sheet'

export type SheetSide = 'right' | 'left' | 'top' | 'bottom'

export interface SheetProps {
  open: boolean
  side: SheetSide
  size: string
  title: string
  description: string
  viewPath: string
  viewParams: Record<string, unknown>
  modal: boolean
  closeOnOverlayClick: boolean
  showTriggerButton: boolean
  triggerLabel: string
}

export function SheetComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<SheetProps>) {
  const [open, setOpen] = useState(Boolean(props.open))
  const [overrideViewPath, setOverrideViewPath] = useState<string | null>(null)
  const [overrideViewParams, setOverrideViewParams] = useState<Record<string, unknown> | null>(null)
  const [overrideTitle, setOverrideTitle] = useState<string | null>(null)

  useEffect(() => {
    setOpen(Boolean(props.open))
  }, [props.open])

  const closeWithReason = (reason: 'button' | 'overlay' | 'escape' | 'script') => {
    setOpen(false)
    store?.props.write('open', false)
    componentEvents.fireComponentEvent('onOpenChange', { open: false })
    componentEvents.fireComponentEvent('onClose', { reason })
  }

  const openSheet = () => {
    setOpen(true)
    store?.props.write('open', true)
    componentEvents.fireComponentEvent('onOpenChange', { open: true })
  }

  useForgeBridge(store, () => ({
    open: (a: { viewPath?: string; viewParams?: Record<string, unknown>; title?: string } = {}) => {
      if (typeof a.viewPath === 'string') setOverrideViewPath(a.viewPath)
      if (a.viewParams && typeof a.viewParams === 'object') setOverrideViewParams(a.viewParams)
      if (typeof a.title === 'string') setOverrideTitle(a.title)
      openSheet()
    },
    close: () => closeWithReason('script'),
    isOpen: () => open,
  }))

  const side = props.side || 'right'
  const isHorizontal = side === 'left' || side === 'right'
  const sizeStyle: React.CSSProperties = isHorizontal
    ? { width: props.size || '420px', maxWidth: '92vw' }
    : { height: props.size || '360px', maxHeight: '85vh' }

  const activeViewPath = overrideViewPath ?? props.viewPath
  const activeViewParams = overrideViewParams ?? props.viewParams
  const activeTitle = overrideTitle ?? props.title

  return (
    <div {...emit({ classes: ['forge-root'] })} data-testid="forge-sheet">
      {props.showTriggerButton && (
        <button
          type="button"
          className="forge-btn"
          data-testid="forge-sheet-trigger"
          onClick={openSheet}
        >
          <PanelRightOpen size={13} />
          <span>{props.triggerLabel || 'Open Drawer'}</span>
        </button>
      )}

      <Dialog.Root
        open={open}
        modal={props.modal}
        onOpenChange={(next) => {
          if (next) openSheet()
          else closeWithReason('button')
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="forge-sheet-overlay" />
          <Dialog.Content
            className={`forge-sheet-content side-${side}`}
            style={sizeStyle}
            data-testid="forge-sheet-content"
            onPointerDownOutside={(e) => {
              if (!props.closeOnOverlayClick) e.preventDefault()
              else closeWithReason('overlay')
            }}
            onEscapeKeyDown={() => closeWithReason('escape')}
          >
            <div className="forge-sheet-header">
              <div>
                <Dialog.Title className="forge-sheet-title">{activeTitle || 'Details'}</Dialog.Title>
                {props.description && (
                  <Dialog.Description className="forge-sheet-desc">
                    {props.description}
                  </Dialog.Description>
                )}
              </div>
              <button
                type="button"
                className="forge-btn forge-btn-icon"
                aria-label="Close drawer"
                onClick={() => closeWithReason('button')}
              >
                <X size={14} />
              </button>
            </div>
            <div className="forge-sheet-body">
              <EmbeddedPerspectiveView
                store={store}
                viewPath={activeViewPath}
                viewParams={activeViewParams}
                slotId="sheet-body"
              />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}

export class SheetMeta implements ComponentMeta {
  getComponentType(): string {
    return SHEET_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return SheetComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 170, height: 36 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new ForgeBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): SheetProps {
    const sideRaw = tree.readString('side', 'right')
    const side: SheetSide =
      sideRaw === 'left' || sideRaw === 'top' || sideRaw === 'bottom' ? sideRaw : 'right'
    return {
      open: tree.readBoolean('open', false),
      side,
      size: tree.readString('size', '420px'),
      title: tree.readString('title', 'Equipment Detail'),
      description: tree.readString('description', ''),
      viewPath: tree.readString('viewPath', ''),
      viewParams: (tree.readObject('viewParams', {}) as Record<string, unknown>) ?? {},
      modal: tree.readBoolean('modal', true),
      closeOnOverlayClick: tree.readBoolean('closeOnOverlayClick', true),
      showTriggerButton: tree.readBoolean('showTriggerButton', true),
      triggerLabel: tree.readString('triggerLabel', 'Open Drawer'),
    }
  }
}
