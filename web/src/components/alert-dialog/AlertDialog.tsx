import React, { useEffect, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { AlertTriangle, ShieldAlert } from 'lucide-react'
import '@/shared/theme.css'
import './alert-dialog.css'
import { ForgeBridgeDelegate, useForgeBridge } from '@/shared/jsBridge'

export const ALERT_DIALOG_COMPONENT_TYPE = 'forge.ui.alert-dialog'

export interface AlertDialogProps {
  open: boolean
  showTriggerButton: boolean
  triggerLabel: string
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  variant: 'default' | 'destructive'
  requirePhrase: string
}

interface DialogOverrides {
  title?: string
  description?: string
  confirmLabel?: string
  variant?: 'default' | 'destructive'
  requirePhrase?: string
}

export function AlertDialogComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<AlertDialogProps>) {
  const [open, setOpen] = useState(Boolean(props.open))
  const [phraseInput, setPhraseInput] = useState('')
  const [overrides, setOverrides] = useState<DialogOverrides>({})
  const openRef = useRef(open)
  openRef.current = open

  useEffect(() => {
    setOpen(Boolean(props.open))
  }, [props.open])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) setPhraseInput('')
    store?.props.write('open', next)
    componentEvents.fireComponentEvent('onOpenChange', { open: next })
  }

  useForgeBridge(store, () => ({
    open: (args: Record<string, unknown>) => {
      setOverrides({
        title: typeof args.title === 'string' ? args.title : undefined,
        description: typeof args.description === 'string' ? args.description : undefined,
        confirmLabel: typeof args.confirmLabel === 'string' ? args.confirmLabel : undefined,
        variant:
          args.variant === 'default' || args.variant === 'destructive' ? args.variant : undefined,
        requirePhrase: typeof args.requirePhrase === 'string' ? args.requirePhrase : undefined,
      })
      setPhraseInput('')
      handleOpenChange(true)
      return true
    },
    close: () => {
      handleOpenChange(false)
      return true
    },
    isOpen: () => openRef.current,
  }))

  const activeTitle = overrides.title ?? props.title ?? 'Confirm Critical Action'
  const activeDesc = overrides.description ?? props.description ?? ''
  const activeConfirm = overrides.confirmLabel ?? props.confirmLabel ?? 'Confirm'
  const activeVariant = overrides.variant ?? props.variant ?? 'destructive'
  const requiredPhrase = (overrides.requirePhrase ?? props.requirePhrase ?? '').trim()
  const isDestructive = activeVariant === 'destructive'
  const confirmDisabled = Boolean(requiredPhrase) && phraseInput.trim() !== requiredPhrase

  return (
    <div {...emit({ classes: ['forge-root'] })} data-testid="forge-alert-dialog">
      <AlertDialog.Root open={open} onOpenChange={handleOpenChange}>
        {props.showTriggerButton !== false && (
          <AlertDialog.Trigger asChild>
            <button
              type="button"
              className={`forge-btn ${isDestructive ? 'forge-btn-danger' : 'forge-btn-primary'}`}
              data-testid="forge-alert-trigger"
            >
              <ShieldAlert size={14} />
              <span>{props.triggerLabel || 'Abort Batch...'}</span>
            </button>
          </AlertDialog.Trigger>
        )}

        <AlertDialog.Portal>
          <AlertDialog.Overlay className="forge-alert-overlay" />
          <AlertDialog.Content
            className="forge-root forge-alert-content"
            data-testid="forge-alert-content"
          >
            <div className="forge-alert-head">
              <div className={`forge-alert-icon ${isDestructive ? 'is-destructive' : ''}`}>
                <AlertTriangle size={18} />
              </div>
              <div>
                <AlertDialog.Title className="forge-alert-title">{activeTitle}</AlertDialog.Title>
                {activeDesc && (
                  <AlertDialog.Description className="forge-alert-desc">
                    {activeDesc}
                  </AlertDialog.Description>
                )}
              </div>
            </div>

            {requiredPhrase && (
              <div className="forge-alert-phrase">
                <span>
                  Type <code>{requiredPhrase}</code> to unlock confirmation:
                </span>
                <input
                  type="text"
                  className="forge-input"
                  value={phraseInput}
                  onChange={(e) => setPhraseInput(e.target.value)}
                  placeholder={requiredPhrase}
                  data-testid="forge-alert-phrase-input"
                />
              </div>
            )}

            <div className="forge-alert-footer">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  className="forge-btn"
                  data-testid="forge-alert-cancel"
                  onClick={() => {
                    componentEvents.fireComponentEvent('onCancel', { title: activeTitle })
                  }}
                >
                  {props.cancelLabel || 'Cancel'}
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  disabled={confirmDisabled}
                  className={`forge-btn ${isDestructive ? 'forge-btn-danger' : 'forge-btn-primary'}`}
                  data-testid="forge-alert-confirm"
                  onClick={(e) => {
                    if (confirmDisabled) {
                      e.preventDefault()
                      return
                    }
                    componentEvents.fireComponentEvent('onConfirm', {
                      title: activeTitle,
                      phrase: phraseInput.trim(),
                    })
                  }}
                >
                  {activeConfirm}
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  )
}

export class AlertDialogMeta implements ComponentMeta {
  getComponentType(): string {
    return ALERT_DIALOG_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return AlertDialogComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 170, height: 38 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new ForgeBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): AlertDialogProps {
    return {
      open: tree.readBoolean('open', false),
      showTriggerButton: tree.readBoolean('showTriggerButton', true),
      triggerLabel: tree.readString('triggerLabel', 'Abort Batch...'),
      title: tree.readString('title', 'Confirm Critical Action'),
      description: tree.readString(
        'description',
        'This will safely halt active equipment and log an operator audit entry.',
      ),
      confirmLabel: tree.readString('confirmLabel', 'Confirm Abort'),
      cancelLabel: tree.readString('cancelLabel', 'Cancel'),
      variant: (tree.readString('variant', 'destructive') as 'default' | 'destructive') ?? 'destructive',
      requirePhrase: tree.readString('requirePhrase', ''),
    }
  }
}
