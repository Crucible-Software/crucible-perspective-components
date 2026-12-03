import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { SideNavComponent, SideNavMeta } from '@/components/side-nav/SideNav'

export { SideNavComponent, SideNavMeta }
ComponentRegistry.register(new SideNavMeta())
