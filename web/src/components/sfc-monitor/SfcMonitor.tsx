import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AbstractUIElementStore,
  ComponentMeta,
  ComponentProps,
  ComponentStoreDelegate,
  PComponent,
  PropertyTree,
} from '@inductiveautomation/perspective-client'
import {
  Background,
  Controls,
  Edge,
  Handle,
  Node,
  NodeProps,
  Position,
  ReactFlow,
  ReactFlowInstance,
  ReactFlowProvider,
} from '@xyflow/react'
import ELK from 'elkjs/lib/elk.bundled.js'
import {
  AlertTriangle,
  ExternalLink,
  FastForward,
  Pause,
  Play,
  Square,
} from 'lucide-react'
import '@/shared/theme.css'
import './sfc-monitor.css'
import { CrucibleBridgeDelegate, useCrucibleBridge } from '@/shared/jsBridge'

export const SFC_MONITOR_COMPONENT_TYPE = 'crucible.ui.sfc-monitor'

export type SfcStepType =
  | 'begin'
  | 'action'
  | 'transition'
  | 'parallel-start'
  | 'parallel-end'
  | 'enclosing'
  | 'jump'
  | 'end'

export type SfcStepState = 'idle' | 'active' | 'completed' | 'paused' | 'faulted'

export interface SfcStep {
  id: string
  name: string
  type: SfcStepType
  state?: SfcStepState
  elapsedMs?: number
  expression?: string
  expressionResult?: boolean
  subChart?: string
  variables?: Record<string, unknown>
  error?: string
  position?: { x: number; y: number }
}

export interface SfcLink {
  id: string
  source: string
  target: string
  label?: string
  active?: boolean
}

export interface SfcMonitorProps {
  chartName: string
  instanceId: string
  chartState: 'IDLE' | 'RUNNING' | 'PAUSED' | 'STOPPED' | 'FAULTED' | 'COMPLETED'
  steps: SfcStep[]
  links: SfcLink[]
  variables: Record<string, unknown>
  autoLayout: boolean
  showInspector: boolean
  showControls: boolean
  allowOperatorActions: boolean
}

const elk = new ELK()

function formatDuration(ms?: number): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return ''
  const totalSec = Math.floor(ms / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
}

const SfcStepNode: React.FC<NodeProps> = ({ data }) => {
  const step = data as unknown as SfcStep
  const type = step.type || 'action'
  const state = step.state || 'idle'

  if (type === 'parallel-start' || type === 'parallel-end') {
    return (
      <div className={`crucible-sfc-node type-${type}`}>
        <Handle type="target" position={Position.Top} />
        <Handle type="source" position={Position.Bottom} />
      </div>
    )
  }

  if (type === 'transition') {
    const resCls =
      step.expressionResult === true ? 'true' : step.expressionResult === false ? 'false' : ''
    return (
      <div className={`crucible-sfc-node type-transition state-${state}`} data-testid={`sfc-step-${step.id}`}>
        <Handle type="target" position={Position.Top} />
        <div className={`crucible-sfc-trans-bar ${resCls}`} />
        <div style={{ fontWeight: 600, fontSize: 11 }}>{step.name}</div>
        {step.expression && (
          <div className="crucible-sfc-node-meta">
            <span>{step.expression}</span>
            {typeof step.expressionResult === 'boolean' && (
              <span className={`crucible-badge ${step.expressionResult ? 'crucible-badge-success' : 'crucible-badge-warning'}`}>
                {step.expressionResult ? 'TRUE' : 'FALSE'}
              </span>
            )}
          </div>
        )}
        <Handle type="source" position={Position.Bottom} />
      </div>
    )
  }

  return (
    <div className={`crucible-sfc-node type-${type} state-${state}`} data-testid={`sfc-step-${step.id}`}>
      {type !== 'begin' && <Handle type="target" position={Position.Top} />}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontWeight: 600 }}>
        {state === 'faulted' && <AlertTriangle size={13} color="var(--crucible-danger)" />}
        <span>{step.name}</span>
        {type === 'enclosing' && step.subChart && <ExternalLink size={12} />}
      </div>
      {(step.elapsedMs !== undefined || state !== 'idle') && type !== 'begin' && type !== 'end' && (
        <div className="crucible-sfc-node-meta">
          <span>{state.toUpperCase()}</span>
          {step.elapsedMs !== undefined && <span>· {formatDuration(step.elapsedMs)}</span>}
        </div>
      )}
      {type !== 'end' && <Handle type="source" position={Position.Bottom} />}
    </div>
  )
}

const SFC_NODE_TYPES = { sfcStep: SfcStepNode }

async function layoutSfcGraph(steps: SfcStep[], links: SfcLink[]): Promise<Node[]> {
  if (steps.length === 0) return []
  const elkGraph = {
    id: 'sfc-root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': '36',
      'elk.layered.spacing.nodeNodeBetweenLayers': '42',
    },
    children: steps.map((s) => ({
      id: s.id,
      width: s.type === 'transition' ? 180 : s.type === 'begin' || s.type === 'end' ? 110 : 180,
      height: s.type === 'transition' ? 54 : s.type === 'parallel-start' || s.type === 'parallel-end' ? 14 : 56,
    })),
    edges: links.map((l) => ({
      id: l.id,
      sources: [l.source],
      targets: [l.target],
    })),
  }
  const res = await elk.layout(elkGraph)
  const positions = new Map<string, { x: number; y: number }>()
  for (const child of res.children ?? []) {
    positions.set(child.id, { x: child.x ?? 0, y: child.y ?? 0 })
  }
  return steps.map((s) => ({
    id: s.id,
    type: 'sfcStep',
    position: s.position ?? positions.get(s.id) ?? { x: 0, y: 0 },
    data: s as unknown as Record<string, unknown>,
  }))
}

function SfcMonitorInner({
  props,
  emit,
  store,
  componentEvents,
}: ComponentProps<SfcMonitorProps>) {
  const [nodes, setNodes] = useState<Node[]>([])
  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null)
  const [selectedStepId, setSelectedStepId] = useState<string | null>(() => {
    const active = props.steps?.find((s) => s.state === 'active')
    return active?.id ?? props.steps?.[0]?.id ?? null
  })

  const edges: Edge[] = useMemo(
    () =>
      (props.links ?? []).map((l) => ({
        id: l.id,
        source: l.source,
        target: l.target,
        label: l.label,
        animated: Boolean(l.active),
        style: l.active ? { stroke: 'var(--crucible-success)', strokeWidth: 2.5 } : undefined,
      })),
    [props.links],
  )

  const recomputeLayout = useCallback(async () => {
    const steps = Array.isArray(props.steps) ? props.steps : []
    const links = Array.isArray(props.links) ? props.links : []
    if (props.autoLayout) {
      const laid = await layoutSfcGraph(steps, links)
      setNodes(laid)
    } else {
      setNodes(
        steps.map((s, idx) => ({
          id: s.id,
          type: 'sfcStep',
          position: s.position ?? { x: 120, y: idx * 80 },
          data: s as unknown as Record<string, unknown>,
        })),
      )
    }
  }, [props.steps, props.links, props.autoLayout])

  useEffect(() => {
    void recomputeLayout()
  }, [recomputeLayout])

  const selectedStep = useMemo(
    () => (props.steps ?? []).find((s) => s.id === selectedStepId) ?? null,
    [props.steps, selectedStepId],
  )

  useCrucibleBridge(store, () => ({
    fitView: () => rfInstance?.fitView({ padding: 0.15, duration: 250 }),
    runAutoLayout: () => recomputeLayout(),
    selectStep: (a: { stepId?: string } = {}) => {
      if (a.stepId) setSelectedStepId(a.stepId)
    },
    focusStep: (a: { stepId?: string; duration?: number } = {}) => {
      const target = nodes.find((n) => n.id === a.stepId)
      if (target && rfInstance) {
        setSelectedStepId(target.id)
        rfInstance.setCenter(target.position.x + 90, target.position.y + 30, {
          zoom: 1.2,
          duration: a.duration ?? 300,
        })
      }
    },
    getSelectedStep: () => selectedStep,
  }))

  const fireAction = (action: 'start' | 'pause' | 'resume' | 'cancel' | 'forceTransition', stepId?: string) => {
    componentEvents.fireComponentEvent('onAction', {
      action,
      instanceId: props.instanceId,
      stepId: stepId ?? selectedStepId ?? null,
    })
  }

  const stateBadgeCls =
    props.chartState === 'RUNNING'
      ? 'crucible-badge-success'
      : props.chartState === 'PAUSED'
        ? 'crucible-badge-warning'
        : props.chartState === 'FAULTED'
          ? 'crucible-badge-danger'
          : 'crucible-badge-accent'

  return (
    <div {...emit({ classes: ['crucible-root', 'crucible-sfc'] })} data-testid="crucible-sfc">
      <div className="crucible-sfc-header">
        <div className="crucible-sfc-title">
          <span>{props.chartName || 'SFC Monitor'}</span>
          <span className={`crucible-badge ${stateBadgeCls}`} data-testid="crucible-sfc-state">
            {props.chartState}
          </span>
          {props.instanceId && (
            <span style={{ fontSize: 11, fontFamily: 'var(--crucible-font-mono)', color: 'var(--crucible-text-muted)' }}>
              {props.instanceId}
            </span>
          )}
        </div>

        {props.allowOperatorActions && (
          <div className="crucible-sfc-actions">
            <button type="button" className="crucible-btn" onClick={() => fireAction('start')}>
              <Play size={12} /> Start
            </button>
            <button type="button" className="crucible-btn" onClick={() => fireAction('pause')}>
              <Pause size={12} /> Pause
            </button>
            <button type="button" className="crucible-btn crucible-btn-danger" onClick={() => fireAction('cancel')}>
              <Square size={12} /> Cancel
            </button>
          </div>
        )}
      </div>

      <div className="crucible-sfc-body">
        <div className="crucible-sfc-canvas">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={SFC_NODE_TYPES}
            nodesDraggable={false}
            nodesConnectable={false}
            fitView
            onInit={setRfInstance}
            onNodeClick={(_evt, node) => {
              const step = node.data as unknown as SfcStep
              setSelectedStepId(step.id)
              componentEvents.fireComponentEvent('onStepSelect', {
                id: step.id,
                name: step.name,
                type: step.type,
                state: step.state ?? 'idle',
                subChart: step.subChart ?? null,
              })
            }}
            onNodeDoubleClick={(_evt, node) => {
              const step = node.data as unknown as SfcStep
              if (step.type === 'enclosing' && step.subChart) {
                componentEvents.fireComponentEvent('onSubChartDrill', {
                  stepId: step.id,
                  subChart: step.subChart,
                })
              }
            }}
          >
            <Background gap={16} size={1} />
            {props.showControls && <Controls showInteractive={false} />}
          </ReactFlow>
        </div>

        {props.showInspector && (
          <aside className="crucible-sfc-inspector" data-testid="crucible-sfc-inspector">
            <div>
              <div className="crucible-sfc-section-title">Selected Step</div>
              {selectedStep ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontWeight: 700 }}>{selectedStep.name}</div>
                  <div style={{ color: 'var(--crucible-text-muted)', fontSize: 11 }}>
                    Type: {selectedStep.type} · State: {(selectedStep.state ?? 'idle').toUpperCase()}
                  </div>
                  {selectedStep.error && (
                    <div className="crucible-badge crucible-badge-danger">{selectedStep.error}</div>
                  )}
                  {selectedStep.type === 'transition' && props.allowOperatorActions && (
                    <button
                      type="button"
                      className="crucible-btn crucible-btn-primary"
                      onClick={() => fireAction('forceTransition', selectedStep.id)}
                    >
                      <FastForward size={12} /> Force Transition
                    </button>
                  )}
                  {selectedStep.type === 'enclosing' && selectedStep.subChart && (
                    <button
                      type="button"
                      className="crucible-btn"
                      onClick={() =>
                        componentEvents.fireComponentEvent('onSubChartDrill', {
                          stepId: selectedStep.id,
                          subChart: selectedStep.subChart,
                        })
                      }
                    >
                      <ExternalLink size={12} /> Open {selectedStep.subChart}
                    </button>
                  )}
                  {selectedStep.variables && Object.keys(selectedStep.variables).length > 0 && (
                    <div className="crucible-sfc-kv">
                      {Object.entries(selectedStep.variables).map(([k, v]) => (
                        <React.Fragment key={k}>
                          <span style={{ color: 'var(--crucible-text-muted)' }}>{k}</span>
                          <span>{String(v)}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ color: 'var(--crucible-text-muted)' }}>Click a step to inspect.</div>
              )}
            </div>

            {props.variables && Object.keys(props.variables).length > 0 && (
              <div>
                <div className="crucible-sfc-section-title">Chart Variables</div>
                <div className="crucible-sfc-kv">
                  {Object.entries(props.variables).map(([k, v]) => (
                    <React.Fragment key={k}>
                      <span style={{ color: 'var(--crucible-text-muted)' }}>{k}</span>
                      <span>{String(v)}</span>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}

export function SfcMonitorComponent(componentProps: ComponentProps<SfcMonitorProps>) {
  return (
    <ReactFlowProvider>
      <SfcMonitorInner {...componentProps} />
    </ReactFlowProvider>
  )
}

export class SfcMonitorMeta implements ComponentMeta {
  getComponentType(): string {
    return SFC_MONITOR_COMPONENT_TYPE
  }

  getViewComponent(): PComponent {
    return SfcMonitorComponent as PComponent
  }

  getDefaultSize(): { width: number; height: number } {
    return { width: 780, height: 480 }
  }

  createDelegate(component: AbstractUIElementStore): ComponentStoreDelegate {
    return new CrucibleBridgeDelegate(component)
  }

  getPropsReducer(tree: PropertyTree): SfcMonitorProps {
    return {
      chartName: tree.readString('chartName', 'Batch Transfer SFC'),
      instanceId: tree.readString('instanceId', ''),
      chartState: (tree.readString('chartState', 'RUNNING') as SfcMonitorProps['chartState']) || 'RUNNING',
      steps: (tree.readArray('steps', []) as unknown as SfcStep[]) ?? [],
      links: (tree.readArray('links', []) as unknown as SfcLink[]) ?? [],
      variables: (tree.readObject('variables', {}) as Record<string, unknown>) ?? {},
      autoLayout: tree.readBoolean('autoLayout', true),
      showInspector: tree.readBoolean('showInspector', true),
      showControls: tree.readBoolean('showControls', true),
      allowOperatorActions: tree.readBoolean('allowOperatorActions', true),
    }
  }
}
