import { useEffect, useRef } from 'react'
import {
  AbstractUIElementStore,
  ComponentStore,
  ComponentStoreDelegate,
  JsObject,
} from '@inductiveautomation/perspective-client'

export const MSG_JS_RUN = 'crucible-js-run'
export const MSG_JS_RESOLVE = 'crucible-js-resolve'
export const MSG_JS_ERROR = 'crucible-js-error'

export type BridgeContextProvider = () => Record<string, unknown>

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (
  ...args: string[]
) => (ctx: Record<string, unknown>, args: Record<string, unknown>) => Promise<unknown>

function sanitizeForJson(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === undefined || value === null) return null
  const t = typeof value
  if (t === 'boolean' || t === 'number' || t === 'string') {
    return Number.isNaN(value) ? null : value
  }
  if (value instanceof Date) return value.getTime()
  if (t === 'function' || t === 'symbol') return null
  if (t === 'bigint') return Number(value)
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForJson(item, seen))
  }
  if (t === 'object') {
    if (seen.has(value as object)) return '[Circular]'
    seen.add(value as object)
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v !== 'function' && typeof v !== 'symbol' && v !== undefined) {
        out[k] = sanitizeForJson(v, seen)
      }
    }
    return out
  }
  return String(value)
}

/**
 * Browser-side ComponentStoreDelegate that handles Gateway `runJavaScriptBlocking`
 * and `runJavaScriptAsync` calls and returns serialized results (or errors) back to Python.
 */
export class CrucibleBridgeDelegate extends ComponentStoreDelegate {
  private contextProvider: BridgeContextProvider = () => ({})

  constructor(component: AbstractUIElementStore) {
    super(component)
  }

  setContextProvider(provider: BridgeContextProvider): void {
    this.contextProvider = provider
  }

  handleEvent(eventName: string, eventObject: JsObject): void {
    if (eventName !== MSG_JS_RUN) return
    const id = typeof eventObject?.id === 'string' ? eventObject.id : ''
    const code = typeof eventObject?.code === 'string' ? eventObject.code : ''
    const args =
      eventObject?.args && typeof eventObject.args === 'object'
        ? (eventObject.args as Record<string, unknown>)
        : {}

    if (!id) return

    void this.executeAndReply(id, code, args)
  }

  private async executeAndReply(
    id: string,
    code: string,
    args: Record<string, unknown>,
  ): Promise<void> {
    try {
      const ctx = this.contextProvider()
      const fn = new AsyncFunction('ctx', 'args', code)
      const raw = await fn(ctx, args)
      this.fireEvent(MSG_JS_RESOLVE, {
        id,
        value: sanitizeForJson(raw),
      } as JsObject)
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      this.fireEvent(MSG_JS_ERROR, {
        id,
        name: error.name || 'Error',
        message: error.message || String(err),
        stack: error.stack || '',
      } as JsObject)
    }
  }
}

/**
 * Connects a mounted React component instance to its Perspective CrucibleBridgeDelegate
 * so Gateway scripts can invoke `self.runJavaScriptBlocking("return ctx.foo()", {})`.
 */
export function useCrucibleBridge(
  store: ComponentStore | undefined,
  getContext: BridgeContextProvider,
): void {
  const providerRef = useRef(getContext)
  providerRef.current = getContext

  useEffect(() => {
    const delegate = store?.delegate
    if (delegate && delegate instanceof CrucibleBridgeDelegate) {
      delegate.setContextProvider(() => providerRef.current())
      return () => {
        delegate.setContextProvider(() => ({}))
      }
    }
    return undefined
  }, [store])
}
