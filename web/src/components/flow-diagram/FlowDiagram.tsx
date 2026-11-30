import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStore,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  Connection,
  Controls,
  Edge,
  EdgeChange,
  Handle,
  MiniMap,
  Node,
  NodeChange,
  NodeProps,
  Position,
  ReactFlow,
  ReactFlowInstance,
  ReactFlowProvider,
  useStore,
} from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import { LayoutGrid } from 'lucide-react'
import '@/shared/theme.css'
import './flow-diagram.css'
import { EmbeddedPerspectiveView } from '@/shared/EmbeddedPerspectiveView'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const FLOW_DIAGRAM_COMPONENT_TYPE = 'crucible.ui.flow-diagram'

export interface FlowHandleSpec {
  id: string
  type: 'source' | 'target'
  position: 'left' | 'right' | 'top' | 'bottom'
  style?: React.CSSProperties
}

export interface FlowLayoutConfig {
  algorithm?: string
  direction?: 'RIGHT' | 'DOWN' | 'LEFT' | 'UP'
  nodeSpacing?: number
  layerSpacing?: number
  trigger?: number
}

export interface FlowPerformanceConfig {
  lodZoomThreshold?: number
}

export interface FlowDiagramProps {
  nodes: Node[]
  edges: Edge[]
  dataMode: 'props' | 'local'
  editable: boolean
  fitViewOnMount: boolean
  showControls: boolean
  showMiniMap: boolean
  showBackground: boolean
  onlyRenderVisibleElements: boolean
  layout: FlowLayoutConfig
  performance: FlowPerformanceConfig
}

const elk = new ELK()

function mapPosition(pos: string | undefined): Position {
  switch (pos) {
    case 'left':
      return Position.Left
    case 'top':
      return Position.Top
    case 'bottom':
      return Position.Bottom
    default:
      return Position.Right
  }
}

export async function layoutGraphWithElk(
  nodes: Node[],
  edges: Edge[],
  layout: FlowLayoutConfig,
): Promise<Node[]> {
  if (nodes.length === 0) return nodes
  const algorithm = layout.algorithm || 'layered'
  const direction = layout.direction || 'RIGHT'
  const nodeSpacing = String(layout.nodeSpacing ?? 60)
  const layerSpacing = String(layout.layerSpacing ?? 100)

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': algorithm,
      'elk.direction': direction,
      'elk.spacing.nodeNode': nodeSpacing,
      'elk.layered.spacing.nodeNodeBetweenLayers': layerSpacing,
    },
    children: nodes.map((n) => ({
      id: n.id,
      width: Number((n.style as Record<string, unknown> | undefined)?.width ?? n.measured?.width ?? 180),
      height: Number((n.style as Record<string, unknown> | undefined)?.height ?? n.measured?.height ?? 80),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      sources: [e.source],
      targets: [e.target],
    })),
  }

  const laidOut = await elk.layout(elkGraph)
  const posMap = new Map<string, { x: number; y: number }>()
  for (const child of laidOut.children ?? []) {
    posMap.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 })
  }

  return nodes.map((n) => {
    const pos = posMap.get(n.id)
    return pos ? { ...n, position: pos } : n
  })
}

interface PerspectiveNodeRuntimeContext {
  store?: ComponentStore
  lodZoomThreshold: number
}

const PerspectiveNodeContext = React.createContext<PerspectiveNodeRuntimeContext>({
  store: undefined,
  lodZoomThreshold: 0.35,
})

const PerspectiveViewNode: React.FC<NodeProps> = ({ id, data }) => {
  const { store, lodZoomThreshold } = React.useContext(PerspectiveNodeContext)
  const zoom = useStore((s) => s.transform[2])
  const nodeData = (data ?? {}) as Record<string, unknown>
  const viewPath = typeof nodeData.viewPath === 'string' ? nodeData.viewPath : ''
  const viewParams =
    nodeData.viewParams && typeof nodeData.viewParams === 'object'
      ? (nodeData.viewParams as Record<string, unknown>)
      : {}
  const label = typeof nodeData.label === 'string' ? nodeData.label : id
  const handles: FlowHandleSpec[] = Array.isArray(nodeData.handles)
    ? (nodeData.handles as FlowHandleSpec[])
    : [
        { id: 'in', type: 'target', position: 'left' },
        { id: 'out', type: 'source', position: 'right' },
      ]

  const isLowZoom = zoom < lodZoomThreshold

  return (
    <div className="crucible-flow-perspective-node" data-testid={`crucible-flow-pnode-${id}`}>
      {handles.map((h) => (
        <Handle
          key={`${h.type}-${h.id}`}
          id={h.id}
          type={h.type}
          position={mapPosition(h.position)}
          style={h.style}
        />
      ))}
      {isLowZoom ? (
        <div className="crucible-flow-lod-placeholder">{label}</div>
      ) : (
        <EmbeddedPerspectiveView
          store={store}
          viewPath={viewPath}
          viewParams={viewParams}
          slotId={`flow-node-${id}`}
        />
      )}
    </div>
  )
}

const NODE_TYPES = {
  perspectiveView: PerspectiveViewNode,
}

function FlowDiagramInner({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<FlowDiagramProps>) {
  const [nodes, setNodes] = useState<Node[]>(() => (Array.isArray(props.nodes) ? props.nodes : []))
  const [edges, setEdges] = useState<Edge[]>(() => (Array.isArray(props.edges) ? props.edges : []))
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null)
  const lastLayoutTrigger = useRef<number>(props.layout?.trigger ?? 0)

  // Keep local state in sync when operating in props mode
  useEffect(() => {
    if (props.dataMode === 'props' && Array.isArray(props.nodes)) {
      setNodes(props.nodes)
    }
  }, [props.nodes, props.dataMode])

  useEffect(() => {
    if (props.dataMode === 'props' && Array.isArray(props.edges)) {
      setEdges(props.edges)
    }
  }, [props.edges, props.dataMode])

  const syncPropsIfNeeded = useCallback(
    (nextNodes: Node[], nextEdges: Edge[]) => {
      if (props.dataMode === 'props') {
        store?.props.write('nodes', nextNodes)
        store?.props.write('edges', nextEdges)
      }
    },
    [props.dataMode, store],
  )

  const runAutoLayout = useCallback(
    async (override?: FlowLayoutConfig) => {
      const laidOut = await layoutGraphWithElk(nodes, edges, override ?? props.layout ?? {})
      setNodes(laidOut)
      syncPropsIfNeeded(laidOut, edges)
      requestAnimationFrame(() => {
        rfInstance?.fitView({ padding: 0.15, duration: 250 })
      })
      return laidOut
    },
    [nodes, edges, props.layout, syncPropsIfNeeded, rfInstance],
  )

  useEffect(() => {
    const trigger = props.layout?.trigger ?? 0
    if (trigger > 0 && trigger !== lastLayoutTrigger.current) {
      lastLayoutTrigger.current = trigger
      void runAutoLayout(props.layout)
    }
  }, [props.layout, runAutoLayout])

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((prev) => {
        const next = applyNodeChanges(changes, prev)
        if (props.dataMode === 'props') {
          const hasMeaningful = changes.some(
            (c) => c.type === 'remove' || (c.type === 'position' && c.dragging === false),
          )
          if (hasMeaningful) {
            store?.props.write('nodes', next)
          }
        }
        return next
      })
      componentEvents.fireComponentEvent('onNodesChange', { changes })
    },
    [props.dataMode, store, componentEvents],
  )

  const handleEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setEdges((prev) => {
        const next = applyEdgeChanges(changes, prev)
        if (props.dataMode === 'props' && changes.some((c) => c.type === 'remove')) {
          store?.props.write('edges', next)
        }
        return next
      })
      componentEvents.fireComponentEvent('onEdgesChange', { changes })
    },
    [props.dataMode, store, componentEvents],
  )

  const handleConnect = useCallback(
    (connection: Connection) => {
      setEdges((prev) => {
        const next = addEdge(connection, prev)
        if (props.dataMode === 'props') {
          store?.props.write('edges', next)
        }
        return next
      })
      componentEvents.fireComponentEvent('onConnect', {
        source: connection.source,
        sourceHandle: connection.sourceHandle ?? null,
        target: connection.target,
        targetHandle: connection.targetHandle ?? null,
      })
    },
    [props.dataMode, store, componentEvents],
  )

  useCrucibleBridge(store, () => ({
    instance: rfInstance,
    getNodes: () => nodes,
    getEdges: () => edges,
    loadGraph: (a: { nodes?: Node[]; edges?: Edge[]; fitView?: boolean; duration?: number } = {}) => {
      const nextNodes = Array.isArray(a.nodes) ? a.nodes : []
      const nextEdges = Array.isArray(a.edges) ? a.edges : []
      setNodes(nextNodes)
      setEdges(nextEdges)
      syncPropsIfNeeded(nextNodes, nextEdges)
      if (a.fitView !== false) {
        requestAnimationFrame(() => {
          rfInstance?.fitView({ padding: 0.15, duration: a.duration ?? 250 })
        })
      }
    },
    addNodes: (a: { nodes?: Node[] } = {}) => {
      const extra = Array.isArray(a.nodes) ? a.nodes : []
      setNodes((prev) => {
        const next = [...prev, ...extra]
        if (props.dataMode === 'props') store?.props.write('nodes', next)
        return next
      })
    },
    addEdges: (a: { edges?: Edge[] } = {}) => {
      const extra = Array.isArray(a.edges) ? a.edges : []
      setEdges((prev) => {
        const next = [...prev, ...extra]
        if (props.dataMode === 'props') store?.props.write('edges', next)
        return next
      })
    },
    clearGraph: () => {
      setNodes([])
      setEdges([])
      syncPropsIfNeeded([], [])
    },
    fitView: (a: { padding?: number; duration?: number } = {}) =>
      rfInstance?.fitView({ padding: a.padding ?? 0.15, duration: a.duration ?? 250 }),
    runAutoLayout: (a: FlowLayoutConfig = {}) =>
      runAutoLayout(Object.keys(a).length > 0 ? { ...props.layout, ...a } : undefined),
    getViewport: () => rfInstance?.getViewport() ?? { x: 0, y: 0, zoom: 1 },
    setViewport: (a: { x?: number; y?: number; zoom?: number; duration?: number } = {}) => {
      const current = rfInstance?.getViewport() ?? { x: 0, y: 0, zoom: 1 }
      rfInstance?.setViewport(
        { x: a.x ?? current.x, y: a.y ?? current.y, zoom: a.zoom ?? current.zoom },
        { duration: a.duration ?? 250 },
      )
    },
  }))

  const nodeCtx = useMemo<PerspectiveNodeRuntimeContext>(
    () => ({
      store,
      lodZoomThreshold: props.performance?.lodZoomThreshold ?? 0.35,
    }),
    [store, props.performance?.lodZoomThreshold],
  )

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-flow'] })} data-testid="crucible-flow">
      <PerspectiveNodeContext.Provider value={nodeCtx}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          nodesDraggable={props.editable}
          nodesConnectable={props.editable}
          elementsSelectable={true}
          onlyRenderVisibleElements={props.onlyRenderVisibleElements}
          fitView={props.fitViewOnMount}
          onInit={setRfInstance}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnect={handleConnect}
          onNodeClick={(_evt, node) =>
            componentEvents.fireComponentEvent('onNodeClick', {
              id: node.id,
              type: node.type ?? 'default',
              position: node.position,
              data: node.data ?? {},
            })
          }
          onEdgeClick={(_evt, edge) =>
            componentEvents.fireComponentEvent('onEdgeClick', {
              id: edge.id,
              source: edge.source,
              target: edge.target,
              label: edge.label ?? null,
              data: edge.data ?? {},
            })
          }
          onPaneClick={(evt) => {
            const pt = rfInstance?.screenToFlowPosition({ x: evt.clientX, y: evt.clientY })
            componentEvents.fireComponentEvent('onPaneClick', {
              x: pt?.x ?? evt.clientX,
              y: pt?.y ?? evt.clientY,
            })
          }}
          onMoveEnd={(_evt, viewport) =>
            componentEvents.fireComponentEvent('onViewportChange', {
              x: viewport.x,
              y: viewport.y,
              zoom: viewport.zoom,
            })
          }
        >
          {props.showBackground && <Background gap={16} size={1} />}
          {props.showControls && <Controls />}
          {props.showMiniMap && <MiniMap pannable zoomable />}
        </ReactFlow>
      </PerspectiveNodeContext.Provider>

      <div className="crucible-flow-toolbar">
        <button
          type="button"
          className="crucible-btn"
          title="Auto-layout with ELK"
          data-testid="crucible-flow-autolayout"
          onClick={() => void runAutoLayout()}
        >
          <LayoutGrid size={13} />
          <span>Auto Layout</span>
        </button>
      </div>
    </div>
  )
}

export function FlowDiagramComponent(componentProps: ComponentProps<FlowDiagramProps>) {
  return (
    <ReactFlowProvider>
      <FlowDiagramInner {...componentProps} />
    </ReactFlowProvider>
  )
}

export class FlowDiagramMeta implements ComponentMeta {
  getComponentType(): string {
    return FLOW_DIAGRAM_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return FlowDiagramComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 720, height: 440 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): FlowDiagramProps {
    const mode = tree.readString('dataMode', 'props')
    return {
      nodes: (tree.readArray('nodes', []) as Node[]) ?? [],
      edges: (tree.readArray('edges', []) as Edge[]) ?? [],
      dataMode: mode === 'local' ? 'local' : 'props',
      editable: tree.readBoolean('editable', true),
      fitViewOnMount: tree.readBoolean('fitViewOnMount', true),
      showControls: tree.readBoolean('showControls', true),
      showMiniMap: tree.readBoolean('showMiniMap', true),
      showBackground: tree.readBoolean('showBackground', true),
      onlyRenderVisibleElements: tree.readBoolean('onlyRenderVisibleElements', true),
      layout: (tree.readObject('layout', {}) as FlowLayoutConfig) ?? {},
      performance: (tree.readObject('performance', {}) as FlowPerformanceConfig) ?? {},
    }
  }
}
