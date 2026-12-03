import React from 'react'
import { AlarmPriority } from './alarmUtils'

export interface AlarmMarkProps {
  priority: AlarmPriority
  count?: number
  unack?: boolean
  compact?: boolean
  size?: number
  showCount?: boolean
}

/**
 * ISA-18.2 / ISA-101 redundant shape + priority-number + color alarm mark:
 *   P1: Triangle (1) — light text on P1 fill
 *   P2: Diamond (2) — dark text on P2 fill
 *   P3: Circle with dark outline (3) — dark text on P3 fill
 *   P4: Square (4) — light text on P4 fill
 *   Diagnostic: Square (D) — dark text on Diagnostic fill
 *
 * Only blinks when `unack` is true (at `var(--hmi-motion-blinkUnack, 500ms)`,
 * respecting `prefers-reduced-motion`).
 */
export const AlarmMark: React.FC<AlarmMarkProps> = ({
  priority,
  count,
  unack,
  compact,
  size: explicitSize,
  showCount = true,
}) => {
  const size = explicitSize ?? (compact ? 16 : 18)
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
      ? 'var(--hmi-alarm-p1, var(--error, #D50000))'
      : priority === 'p2'
        ? 'var(--hmi-alarm-p2, #FF7A00)'
        : priority === 'p3'
          ? 'var(--hmi-alarm-p3, var(--warning, #FFD600))'
          : priority === 'p4'
            ? 'var(--hmi-alarm-p4, #B400B4)'
            : 'var(--hmi-alarm-diagnostic, var(--info, #5DA9E9))'

  // Per ISA-101 contrast rules: light on P1 & P4, dark on P2, P3, and diagnostic
  const textColor =
    priority === 'p1' || priority === 'p4'
      ? 'var(--hmi-on-alarm-light, var(--kit-on-alarm-light, #FFFFFF))'
      : 'var(--hmi-on-alarm-dark, var(--kit-on-alarm-dark, #1D1D1D))'

  const outlineColor = 'var(--hmi-on-alarm-dark, var(--kit-on-alarm-dark, #1D1D1D))'

  return (
    <span
      className={`forge-sidenav-alarm-wrap ${unack ? 'is-unack' : ''}`}
      aria-label={`Priority ${label}${typeof count === 'number' && count > 0 ? `, ${count} active` : ''}${unack ? ', unacknowledged' : ''}`}
      data-priority={priority}
      data-unack={unack ? 'true' : 'false'}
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
            stroke="color-mix(in srgb, var(--hmi-on-alarm-dark, var(--kit-on-alarm-dark, #1D1D1D)) 28%, transparent)"
            strokeWidth="1"
          />
        )}
        {priority === 'p2' && (
          <polygon
            points="10,1.2 18.8,10 10,18.8 1.2,10"
            fill={fillVar}
            stroke="color-mix(in srgb, var(--hmi-on-alarm-dark, var(--kit-on-alarm-dark, #1D1D1D)) 35%, transparent)"
            strokeWidth="1"
          />
        )}
        {priority === 'p3' && (
          <circle
            cx="10"
            cy="10"
            r="8.2"
            fill={fillVar}
            stroke={outlineColor}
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
            stroke="color-mix(in srgb, var(--hmi-on-alarm-dark, var(--kit-on-alarm-dark, #1D1D1D)) 32%, transparent)"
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
      {showCount && typeof count === 'number' && count > 0 && (
        <span className="forge-sidenav-alarm-count">{count}</span>
      )}
    </span>
  )
}
