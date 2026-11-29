import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { MapComponent, MapMeta } from '@/components/map/Map'

export { MapComponent, MapMeta }
ComponentRegistry.register(new MapMeta())
