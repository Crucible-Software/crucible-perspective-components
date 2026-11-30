import { describe, expect, it, vi } from 'vitest'
import {
  CrucibleBridgeDelegate,
  MSG_CALL,
  MSG_JS_ERROR,
  MSG_JS_RESOLVE,
  MSG_JS_RUN,
} from '@/shared/jsBridge'
import type { AbstractUIElementStore } from '@inductiveautomation/perspective-client'

describe('CrucibleBridgeDelegate', () => {
  it('invokes typed crucible-call methods without eval and returns serialized results', async () => {
    const delegate = new CrucibleBridgeDelegate({} as AbstractUIElementStore)
    const fired: Array<{ eventName: string; payload: unknown }> = []
    delegate.fireEvent = vi.fn((eventName: string, payload: unknown) => {
      fired.push({ eventName, payload })
    })
    delegate.setContextProvider(() => ({
      fitView: (a: { padding?: number; duration?: number }) => ({
        fitted: true,
        padding: a.padding,
        duration: a.duration,
      }),
    }))

    delegate.handleEvent(MSG_CALL, {
      id: 'call-1',
      method: 'fitView',
      args: { padding: 0.2, duration: 300 },
    })

    await vi.waitFor(() => expect(fired).toHaveLength(1))
    expect(fired[0]).toEqual({
      eventName: MSG_JS_RESOLVE,
      payload: { id: 'call-1', value: { fitted: true, padding: 0.2, duration: 300 } },
    })
  })

  it('reports unknown crucible-call methods cleanly', async () => {
    const delegate = new CrucibleBridgeDelegate({} as AbstractUIElementStore)
    const fired: Array<{ eventName: string; payload: unknown }> = []
    delegate.fireEvent = vi.fn((eventName: string, payload: unknown) => {
      fired.push({ eventName, payload })
    })

    delegate.handleEvent(MSG_CALL, {
      id: 'call-2',
      method: 'nonExistent',
      args: {},
    })

    await vi.waitFor(() => expect(fired).toHaveLength(1))
    expect(fired[0].eventName).toBe(MSG_JS_ERROR)
    expect((fired[0].payload as { message: string }).message).toContain("Method 'nonExistent'")
  })

  it('executes async JS with ctx + args and resolves serialized return value', async () => {
    const delegate = new CrucibleBridgeDelegate({} as AbstractUIElementStore)
    const fired: Array<{ eventName: string; payload: unknown }> = []
    delegate.fireEvent = vi.fn((eventName: string, payload: unknown) => {
      fired.push({ eventName, payload })
    })
    delegate.setContextProvider(() => ({
      multiply: (a: number, b: number) => a * b,
    }))

    delegate.handleEvent(MSG_JS_RUN, {
      id: 'req-1',
      code: 'return { product: ctx.multiply(args.a, args.b) };',
      args: { a: 6, b: 7 },
    })

    await vi.waitFor(() => expect(fired).toHaveLength(1))
    expect(fired[0]).toEqual({
      eventName: MSG_JS_RESOLVE,
      payload: { id: 'req-1', value: { product: 42 } },
    })
  })

  it('captures thrown errors and emits crucible-js-error', async () => {
    const delegate = new CrucibleBridgeDelegate({} as AbstractUIElementStore)
    const fired: Array<{ eventName: string; payload: unknown }> = []
    delegate.fireEvent = vi.fn((eventName: string, payload: unknown) => {
      fired.push({ eventName, payload })
    })

    delegate.handleEvent(MSG_JS_RUN, {
      id: 'req-2',
      code: 'throw new TypeError("bad arg");',
      args: {},
    })

    await vi.waitFor(() => expect(fired).toHaveLength(1))
    expect(fired[0].eventName).toBe(MSG_JS_ERROR)
    expect((fired[0].payload as { id: string; name: string; message: string })).toMatchObject({
      id: 'req-2',
      name: 'TypeError',
      message: 'bad arg',
    })
  })
})
