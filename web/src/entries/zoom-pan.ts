import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { ZoomPanComponent, ZoomPanMeta } from '@/components/zoom-pan/ZoomPan'

export { ZoomPanComponent, ZoomPanMeta }
ComponentRegistry.register(new ZoomPanMeta())
