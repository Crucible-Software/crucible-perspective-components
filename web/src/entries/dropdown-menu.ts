import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { DropdownMenuComponent, DropdownMenuMeta } from '@/components/dropdown-menu/DropdownMenu'

export { DropdownMenuComponent, DropdownMenuMeta }
ComponentRegistry.register(new DropdownMenuMeta())
