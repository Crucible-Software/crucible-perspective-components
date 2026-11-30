import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { GanttChartComponent, GanttChartMeta } from '@/components/gantt/GanttChart'

export { GanttChartComponent, GanttChartMeta }
ComponentRegistry.register(new GanttChartMeta())
