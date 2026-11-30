import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { ToasterComponent, ToasterMeta } from '@/components/toaster/Toaster'

export { ToasterComponent, ToasterMeta }
ComponentRegistry.register(new ToasterMeta())
