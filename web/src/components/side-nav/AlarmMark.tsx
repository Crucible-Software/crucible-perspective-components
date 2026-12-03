import React from 'react'
import { AlarmPriority } from './alarmUtils'

export interface AlarmMarkProps {
  priority: AlarmPriority
  count?: number
  unack?: boolean
  compact?: boolean
}

/**
 * ISA-18.2 / ISA-101 redundant shape + priority-number + color alarm mark:
 *   P1: Triangle (1)
 *   P2: Diamond (2)
 *   P3: Circle with dark outline (3)
 *   P4: Square (4)
 *   Diagnostic: Square (D)
 *
 * Only blinks when `unack` is true (respecting prefers-reduced-motion).
 */
export const AlarmMark: React.FC<AlarmMarkProps> = ({ priority, count, unack, compact }) => {
  const size = compact ? 16 : 18
  const label =
    priority === 'p1'
      ? '1'
      : priority === 'p2'
        ? '2'
        : priority === 'p3'
          ? '3'
          : priority === 'p4'
            ? '4'
            : 'D'

  const fillVar =
    priority === 'p1'
      ? 'var(--hmi-alarm-p1, var(--error, #dc2626))'
      : priority === 'p2'
        ? 'var(--hmi-alarm-p2, #f97316)'
        : priority === 'p3'
          ? 'var(--hmi-alarm-p3, var(--warning, #eab308))'
          : priority === 'p4'
            ? 'var(--hmi-alarm-p4, #c026d3)'
            : 'var(--hmi-alarm-diagnostic, var(--info, #38bdf8))'

  const textColor = priority === 'p1' || priority === 'p4' ? '#ffffff' : '#0f172a'

  return (
    <span
      className={`forge-sidenav-alarm-wrap ${unack ? 'is-unack' : ''}`}
      aria-label={`Priority ${label}${typeof count === 'number' ? `, ${count} active` : ''}${unack ? ', unacknowledged' : ''}`}
      data-priority={priority}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        className="forge-sidenav-alarm-svg"
        aria-hidden="true"
      >
        {priority === 'p1' && (
          <polygon
            points="10,1.5 18.8,17.5 1.2,17.5"
            fill={fillVar}
            stroke="rgba(15,23,42,0.28)"
            strokeWidth="1"
          />
        )}
        {priority === 'p2' && (
          <polygon
            points="10,1.2 18.8,10 10,18.8 1.2,10"
            fill={fillVar}
            stroke="rgba(15,23,42,0.35)"
            strokeWidth="1"
          />
        )}
        {priority === 'p3' && (
          <circle
            cx="10"
            cy="10"
            r="8.2"
            fill={fillVar}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
        )}
        {(priority === 'p4' || priority === 'diagnostic') && (
          <rect
            x="2"
            y="2"
            width="16"
            height="16"
            rx="2.5"
            fill={fillVar}
            stroke="rgba(15,23,42,0.32)"
            strokeWidth="1"
          />
        )}
        <text
          x="10"
          y={priority === 'p1' ? '14.4' : '13.6'}
          textAnchor="middle"
          fontSize={priority === 'p1' ? '9.5' : '10.5'}
          fontWeight="800"
          fill={textColor}
          fontFamily="var(--hmi-font-ui, var(--forge-font))"
        >
          {label}
        </text>
      </svg>
      {typeof count === 'number' && count > 0 && (
        <span className="forge-sidenav-alarm-count">{count}</span>
      )}
    </span>
  )
}
