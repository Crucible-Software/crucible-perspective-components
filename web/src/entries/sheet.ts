import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { SheetComponent, SheetMeta } from '@/components/sheet/Sheet'

export { SheetComponent, SheetMeta }
ComponentRegistry.register(new SheetMeta())
