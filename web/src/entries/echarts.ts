import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { EChartsComponent, EChartsMeta } from '@/components/echarts/ECharts'

export { EChartsComponent, EChartsMeta }
ComponentRegistry.register(new EChartsMeta())
