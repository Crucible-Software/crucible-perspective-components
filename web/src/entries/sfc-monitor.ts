import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { SfcMonitorComponent, SfcMonitorMeta } from '@/components/sfc-monitor/SfcMonitor'

export { SfcMonitorComponent, SfcMonitorMeta }
ComponentRegistry.register(new SfcMonitorMeta())
