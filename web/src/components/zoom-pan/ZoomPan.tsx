import React, { useCallback, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import { Maximize2, Minus, Plus, RotateCcw } from 'lucide-react'
import '@/shared/theme.css'
import './zoom-pan.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const ZOOM_PAN_COMPONENT_TYPE = 'crucible.ui.zoom-pan'

export interface ZoomPanProps {
  viewPath: string
  viewParams: Record<string, unknown>
  minZoom: number
  maxZoom: number
  initialZoom: number
  zoomStep: number
  panEnabled: boolean
  wheelZoomEnabled: boolean
  showControls: boolean
  disablePanSelector: string
}

export interface ViewportState {
  x: number
  y: number
  zoom: number
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

export function ZoomPanComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<ZoomPanProps>) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [viewport, setViewport] = useState<ViewportState>({
    x: 0,
    y: 0,
    zoom: clamp(props.initialZoom || 1, props.minZoom || 0.2, props.maxZoom || 4),
  })
  const [dragging, setDragging] = useState(false)
  const dragOrigin = useRef<{ clientX: number; clientY: number; x: number; y: number } | null>(null)

  const updateViewport = useCallback(
    (next: ViewportState) => {
      setViewport(next)
      componentEvents.fireComponentEvent('onViewportChange', {
        x: Math.round(next.x * 100) / 100,
        y: Math.round(next.y * 100) / 100,
        zoom: Math.round(next.zoom * 1000) / 1000,
      })
    },
    [componentEvents],
  )

  const zoomBy = useCallback(
    (delta: number, pivotX?: number, pivotY?: number) => {
      setViewport((prev) => {
        const nextZoom = clamp(prev.zoom + delta, props.minZoom, props.maxZoom)
        if (nextZoom === prev.zoom) return prev
        const rect = containerRef.current?.getBoundingClientRect()
        const px = pivotX ?? (rect ? rect.width / 2 : 0)
        const py = pivotY ?? (rect ? rect.height / 2 : 0)
        const ratio = nextZoom / prev.zoom
        const next: ViewportState = {
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
          zoom: nextZoom,
        }
        componentEvents.fireComponentEvent('onViewportChange', {
          x: Math.round(next.x * 100) / 100,
          y: Math.round(next.y * 100) / 100,
          zoom: Math.round(next.zoom * 1000) / 1000,
        })
        return next
      })
    },
    [props.minZoom, props.maxZoom, componentEvents],
  )

  const resetViewport = useCallback(() => {
    const next = { x: 0, y: 0, zoom: clamp(props.initialZoom || 1, props.minZoom, props.maxZoom) }
    updateViewport(next)
    componentEvents.fireComponentEvent('onReset', next)
  }, [props.initialZoom, props.minZoom, props.maxZoom, updateViewport, componentEvents])

  useCrucibleBridge(store, () => ({
    getViewport: () => viewport,
    setViewport: (a: Partial<ViewportState> = {}) =>
      updateViewport({
        x: typeof a.x === 'number' ? a.x : viewport.x,
        y: typeof a.y === 'number' ? a.y : viewport.y,
        zoom: clamp(typeof a.zoom === 'number' ? a.zoom : viewport.zoom, props.minZoom, props.maxZoom),
      }),
    zoomIn: () => zoomBy(props.zoomStep),
    zoomOut: () => zoomBy(-props.zoomStep),
    reset: resetViewport,
    fitView: resetViewport,
  }))

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!props.wheelZoomEnabled) return
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    const px = rect ? e.clientX - rect.left : 0
    const py = rect ? e.clientY - rect.top : 0
    const direction = e.deltaY < 0 ? 1 : -1
    zoomBy(direction * props.zoomStep, px, py)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!props.panEnabled || e.button !== 0) return
    const target = e.target as HTMLElement | null
    if (
      target &&
      props.disablePanSelector &&
      target.closest(props.disablePanSelector)
    ) {
      return
    }
    dragOrigin.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      x: viewport.x,
      y: viewport.y,
    }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOrigin.current) return
    const dx = e.clientX - dragOrigin.current.clientX
    const dy = e.clientY - dragOrigin.current.clientY
    setViewport((prev) => ({
      ...prev,
      x: dragOrigin.current!.x + dx,
      y: dragOrigin.current!.y + dy,
    }))
  }

  const handlePointerUp = () => {
    if (!dragging) return
    setDragging(false)
    dragOrigin.current = null
    componentEvents.fireComponentEvent('onViewportChange', {
      x: Math.round(viewport.x * 100) / 100,
      y: Math.round(viewport.y * 100) / 100,
      zoom: Math.round(viewport.zoom * 1000) / 1000,
    })
  }

  const classes = [
    'crucible-root',
    'crucible-zoompan',
    props.panEnabled ? (dragging ? 'grabbing' : 'grab') : '',
  ].filter(Boolean)

  return (
    <div
      {...emit({ classes })}
      ref={containerRef}
      data-testid="crucible-zoompan"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        className="crucible-zoompan-stage"
        data-testid="crucible-zoompan-stage"
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
        }}
      >
        <EmbeddedPerspectiveView
          store={store}
          viewPath={props.viewPath}
          viewParams={props.viewParams}
          slotId="zoom-pan-content"
        />
      </div>

      {props.showControls && (
        <div className="crucible-zoompan-controls" data-no-pan="true">
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Zoom out"
            onClick={() => zoomBy(-props.zoomStep)}
          >
            <Minus size={14} />
          </button>
          <span className="crucible-zoompan-badge" data-testid="crucible-zoom-pct">
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Zoom in"
            onClick={() => zoomBy(props.zoomStep)}
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Fit view"
            onClick={resetViewport}
          >
            <Maximize2 size={14} />
          </button>
          <button
            type="button"
            className="crucible-btn crucible-btn-icon"
            aria-label="Reset zoom"
            onClick={resetViewport}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

export class ZoomPanMeta implements ComponentMeta {
  getComponentType(): string {
    return ZOOM_PAN_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return ZoomPanComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 640, height: 420 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): ZoomPanProps {
    return {
      viewPath: tree.readString('viewPath', ''),
      viewParams: (tree.readObject('viewParams', {}) as Record<string, unknown>) ?? {},
      minZoom: tree.readNumber('minZoom', 0.2),
      maxZoom: tree.readNumber('maxZoom', 4.0),
      initialZoom: tree.readNumber('initialZoom', 1.0),
      zoomStep: tree.readNumber('zoomStep', 0.15),
      panEnabled: tree.readBoolean('panEnabled', true),
      wheelZoomEnabled: tree.readBoolean('wheelZoomEnabled', true),
      showControls: tree.readBoolean('showControls', true),
      disablePanSelector: tree.readString(
        'disablePanSelector',
        'input, textarea, select, button, [data-no-pan]',
      ),
    }
  }
}
