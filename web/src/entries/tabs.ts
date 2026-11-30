import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { TabsComponent, TabsMeta } from '@/components/tabs/Tabs'

export { TabsComponent, TabsMeta }
ComponentRegistry.register(new TabsMeta())
