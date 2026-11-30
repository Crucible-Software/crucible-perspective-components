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
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const SHEET_COMPONENT_TYPE = 'crucible.ui.sheet'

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

  useCrucibleBridge(store, () => ({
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
    <div {...emit({ classes: ['crucible-root'] })} data-testid="crucible-sheet">
      {props.showTriggerButton && (
        <button
          type="button"
          className="crucible-btn"
          data-testid="crucible-sheet-trigger"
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
          <Dialog.Overlay className="crucible-sheet-overlay" />
          <Dialog.Content
            className={`crucible-sheet-content side-${side}`}
            style={sizeStyle}
            data-testid="crucible-sheet-content"
            onPointerDownOutside={(e) => {
              if (!props.closeOnOverlayClick) e.preventDefault()
              else closeWithReason('overlay')
            }}
            onEscapeKeyDown={() => closeWithReason('escape')}
          >
            <div className="crucible-sheet-header">
              <div>
                <Dialog.Title className="crucible-sheet-title">{activeTitle || 'Details'}</Dialog.Title>
                {props.description && (
                  <Dialog.Description className="crucible-sheet-desc">
                    {props.description}
                  </Dialog.Description>
                )}
              </div>
              <button
                type="button"
                className="crucible-btn crucible-btn-icon"
                aria-label="Close drawer"
                onClick={() => closeWithReason('button')}
              >
                <X size={14} />
              </button>
            </div>
            <div className="crucible-sheet-body">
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
    return new CrucibleBridgeDelegate(component)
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
