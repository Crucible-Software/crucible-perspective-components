import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { SplitPaneComponent, SplitPaneMeta } from '@/components/split-pane/SplitPane'

export { SplitPaneComponent, SplitPaneMeta }
ComponentRegistry.register(new SplitPaneMeta())
