import React, { useEffect, useRef } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import * as echarts from 'echarts'
import '@/shared/theme.css'
import './echarts.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'
import { usePerspectiveThemeMode } from '@/shared/perspectiveTheme'

export const ECHARTS_COMPONENT_TYPE = 'crucible.ui.echarts'

export interface EChartsProps {
  option: Record<string, unknown>
  renderer: 'canvas' | 'svg'
  theme: 'auto' | 'light' | 'dark' | Record<string, unknown>
  notMerge: boolean
  lazyUpdate: boolean
  useDirtyRect: boolean
}

export function EChartsComponent({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<EChartsProps>) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)
  const resolvedTheme = usePerspectiveThemeMode(props.theme, hostRef)
  const themeKey =
    typeof resolvedTheme === 'string' ? resolvedTheme : JSON.stringify(resolvedTheme)

  useEffect(() => {
    const el = hostRef.current
    if (!el) return

    const themeArg = resolvedTheme === 'light' ? undefined : resolvedTheme
    const chart = echarts.init(el, themeArg, {
      renderer: props.renderer === 'svg' ? 'svg' : 'canvas',
      useDirtyRect: props.useDirtyRect,
    })
    chartRef.current = chart

    // Flat, consistent event payloads (avoiding nested-vs-flat schema traps)
    chart.on('click', (params: Record<string, unknown>) => {
      componentEvents.fireComponentEvent('onChartClick', {
        componentType: params.componentType ?? null,
        seriesType: params.seriesType ?? null,
        seriesIndex: params.seriesIndex ?? null,
        seriesName: params.seriesName ?? null,
        name: params.name ?? null,
        dataIndex: params.dataIndex ?? null,
        value: params.value ?? null,
        data: params.data ?? null,
      })
    })

    chart.on('datazoom', (raw: unknown) => {
      const params = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      componentEvents.fireComponentEvent('onDataZoom', {
        start: params.start ?? null,
        end: params.end ?? null,
        startValue: params.startValue ?? null,
        endValue: params.endValue ?? null,
        batch: Array.isArray(params.batch) ? params.batch : null,
      })
    })

    chart.on('legendselectchanged', (raw: unknown) => {
      const params = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      componentEvents.fireComponentEvent('onLegendSelectChanged', {
        name: params.name ?? null,
        selected: params.selected ?? {},
      })
    })

    chart.on('brushselected', (raw: unknown) => {
      const params = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
      componentEvents.fireComponentEvent('onBrushSelected', {
        batch: Array.isArray(params.batch) ? params.batch : [],
      })
    })

    const ro = new ResizeObserver(() => {
      chart.resize()
    })
    ro.observe(el)

    return () => {
      ro.disconnect()
      chart.dispose()
      chartRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.renderer, props.useDirtyRect, themeKey])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart || !props.option || typeof props.option !== 'object') return
    chart.setOption(props.option as echarts.EChartsCoreOption, {
      notMerge: props.notMerge,
      lazyUpdate: props.lazyUpdate,
    })
  }, [props.option, props.notMerge, props.lazyUpdate, props.renderer, themeKey])

  useCrucibleBridge(store, () => ({
    chart: chartRef.current,
    echarts,
    getOption: () => chartRef.current?.getOption() ?? null,
    setOption: (a: { option?: echarts.EChartsCoreOption; notMerge?: boolean; lazyUpdate?: boolean } = {}) => {
      if (!a.option) return
      chartRef.current?.setOption(a.option, {
        notMerge: a.notMerge ?? true,
        lazyUpdate: a.lazyUpdate ?? false,
      })
    },
    getDataURL: (a: { type?: 'png' | 'svg'; pixelRatio?: number; backgroundColor?: string } = {}) =>
      chartRef.current?.getDataURL({
        type: a.type ?? 'png',
        pixelRatio: a.pixelRatio ?? 2,
        backgroundColor: a.backgroundColor ?? '#ffffff',
      }) ?? null,
    resize: () => chartRef.current?.resize(),
  }))

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-echarts'] })} data-testid="crucible-echarts">
      <div ref={hostRef} className="crucible-echarts-canvas" />
    </div>
  )
}

export class EChartsMeta implements ComponentMeta {
  getComponentType(): string {
    return ECHARTS_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return EChartsComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 560, height: 340 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): EChartsProps {
    const themeRaw = tree.read('theme', 'auto')
    const rendererRaw = tree.readString('renderer', 'canvas')
    return {
      option: (tree.readObject('option', {}) as Record<string, unknown>) ?? {},
      renderer: rendererRaw === 'svg' ? 'svg' : 'canvas',
      theme:
        themeRaw && typeof themeRaw === 'object'
          ? (themeRaw as Record<string, unknown>)
          : themeRaw === 'dark' || themeRaw === 'light'
            ? themeRaw
            : 'auto',
      notMerge: tree.readBoolean('notMerge', true),
      lazyUpdate: tree.readBoolean('lazyUpdate', false),
      useDirtyRect: tree.readBoolean('useDirtyRect', false),
    }
  }
}
