import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { PopoverComponent, PopoverMeta } from '@/components/popover/Popover'

export { PopoverComponent, PopoverMeta }
ComponentRegistry.register(new PopoverMeta())
