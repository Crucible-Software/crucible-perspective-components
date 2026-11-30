import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { ContextMenuComponent, ContextMenuMeta } from '@/components/context-menu/ContextMenu'

export { ContextMenuComponent, ContextMenuMeta }
ComponentRegistry.register(new ContextMenuMeta())
