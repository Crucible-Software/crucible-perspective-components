import React, { useCallback, useEffect, useRef } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { Toaster as SonnerToaster, toast } from 'sonner'
import '@/shared/theme.css'
import './toaster.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const TOASTER_COMPONENT_TYPE = 'crucible.ui.toaster'

export type ToastPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right'

export type ToastVariant = 'default' | 'success' | 'info' | 'warning' | 'error'

export interface ToastNotification {
  id?: string
  title?: string
  description?: string
  variant?: ToastVariant
  durationMs?: number
}

export interface ToasterProps {
  position: ToastPosition
  richColors: boolean
  expand: boolean
  closeButton: boolean
  maxVisible: number
  durationMs: number
  notification: ToastNotification | null
}

export function ToasterComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<ToasterProps>) {
  const lastKeyRef = useRef<string | null>(null)

  const fireToast = useCallback(
    (n: ToastNotification) => {
      if (!n.title) return null
      const opts = {
        id: n.id,
        description: n.description,
        duration: n.durationMs ?? props.durationMs ?? 4000,
        onDismiss: (t: { id: string | number }) =>
          componentEvents.fireComponentEvent('onDismiss', { id: String(t.id) }),
      }
      switch (n.variant) {
        case 'success':
          return toast.success(n.title, opts)
        case 'info':
          return toast.info(n.title, opts)
        case 'warning':
          return toast.warning(n.title, opts)
        case 'error':
          return toast.error(n.title, opts)
        default:
          return toast(n.title, opts)
      }
    },
    [props.durationMs, componentEvents],
  )

  useEffect(() => {
    const n = props.notification
    if (!n || !n.title) return
    const key = `${n.id ?? ''}::${n.title}::${n.description ?? ''}::${n.variant ?? ''}`
    if (key === lastKeyRef.current) return
    lastKeyRef.current = key
    fireToast(n)
  }, [props.notification, fireToast])

  useCrucibleBridge(store, () => ({
    notify: (a: ToastNotification = {}) => {
      const id = fireToast(a)
      return id !== null ? String(id) : null
    },
    dismiss: (a: { id?: string } = {}) => {
      toast.dismiss(a.id)
    },
  }))

  return (
    <div {...emit({ classes: ['crucible-toaster-host'] })} data-testid="crucible-toaster">
      <SonnerToaster
        position={props.position || 'bottom-right'}
        richColors={props.richColors}
        expand={props.expand}
        closeButton={props.closeButton}
        visibleToasts={props.maxVisible || 4}
      />
    </div>
  )
}

export class ToasterMeta implements ComponentMeta {
  getComponentType(): string {
    return TOASTER_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return ToasterComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 40, height: 40 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): ToasterProps {
    const notif = tree.read('notification', null)
    return {
      position: (tree.readString('position', 'bottom-right') as ToastPosition) || 'bottom-right',
      richColors: tree.readBoolean('richColors', true),
      expand: tree.readBoolean('expand', false),
      closeButton: tree.readBoolean('closeButton', true),
      maxVisible: tree.readNumber('maxVisible', 4),
      durationMs: tree.readNumber('durationMs', 4000),
      notification: notif && typeof notif === 'object' ? (notif as ToastNotification) : null,
    }
  }
}
