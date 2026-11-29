import { ComponentRegistry } from '@inductiveautomation/perspective-client'
import { FlowDiagramComponent, FlowDiagramMeta } from '@/components/flow-diagram/FlowDiagram'

export { FlowDiagramComponent, FlowDiagramMeta }
ComponentRegistry.register(new FlowDiagramMeta())
