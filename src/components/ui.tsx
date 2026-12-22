// Small shared UI primitives.
import { useEffect, useState, type ReactNode } from 'react'
import { Activity, AlertTriangle, ArrowDown, ArrowUp, Flame } from 'lucide-react'
import type { ForecastMovement } from '../types'
import { clampPercent, formatDate } from '../lib/dates'
export function StatusPill({ status }: { status: string }) {
  const key = status.toLowerCase().replace(' ', '-')
  return <span className={`status-pill ${key}`}>{status}</span>
}

export function CountUpNumber({ value, suffix = '', decimals = 0 }: { value: number; suffix?: string; decimals?: number }) {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    let frame = 0
    const start = performance.now()
    const duration = 400

    const tick = (time: number) => {
      const progress = Math.min((time - start) / duration, 1)
      setDisplayValue(value * (1 - Math.pow(1 - progress, 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <span className="count-up">
      {displayValue.toFixed(decimals)}
      {suffix}
    </span>
  )
}

export function ForecastMovementIndicator({ movement }: { movement: ForecastMovement | null }) {
  if (!movement) return null
  const improved = movement.direction === 'improved'
  const Icon = improved ? ArrowUp : ArrowDown
  return (
    <div className={`forecast-movement ${movement.direction}`} aria-live="polite">
      <Icon size={16} />
      <span>{improved ? `+${movement.days} days sooner` : `${movement.days} days later`}</span>
    </div>
  )
}

export function StreakPill({ streak }: { streak: number }) {
  if (streak < 3) return null
  return (
    <span className="streak-pill">
      <Flame size={14} />
      {streak}-day streak
    </span>
  )
}

export function StreakCelebration({ streak }: { streak: number }) {
  if (!streak) return null
  return (
    <div className="streak-celebration" role="status" aria-live="polite">
      <div className="confetti-burst" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, index) => (
          <span key={index} />
        ))}
      </div>
      <strong>{streak}-day streak - you're building momentum.</strong>
    </div>
  )
}

export function AnimatedForecastDate({ date }: { date: Date }) {
  const [day, setDay] = useState(0)

  useEffect(() => {
    let frame = 0
    const target = date.getDate()
    const start = performance.now()
    const duration = 600

    const tick = (time: number) => {
      const progress = Math.min((time - start) / duration, 1)
      setDay(Math.max(1, Math.round(target * (1 - Math.pow(1 - progress, 3)))))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [date])

  const month = new Intl.DateTimeFormat('en', { month: 'short' }).format(date)
  return (
    <span className="forecast-number" aria-label={formatDate(date)}>
      {month} <span>{day || 1}</span>, {date.getFullYear()}
    </span>
  )
}

export function MetricCard({
  icon: Icon,
  label,
  value,
  valueNode,
  detail,
}: {
  icon: typeof Activity
  label: string
  value?: string
  valueNode?: ReactNode
  detail: string
}) {
  return (
    <div className="metric-card">
      <div className="metric-icon">
        <Icon size={18} />
      </div>
      <span>{label}</span>
      <strong>{valueNode ?? value}</strong>
      <p>{detail}</p>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: typeof Activity
  title: string
  body?: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <Icon size={40} />
      <strong>{title}</strong>
      {body && <p>{body}</p>}
      {action}
    </div>
  )
}

export function InlineError({ message, actionLabel, onAction }: { message: string; actionLabel: string; onAction: () => void }) {
  return (
    <div className="inline-error" role="alert">
      <AlertTriangle size={18} />
      <p>{message}</p>
      <button className="button secondary" type="button" onClick={onAction}>
        {actionLabel}
      </button>
    </div>
  )
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress-track" aria-label={`Progress ${Math.round(value)} percent`}>
      <span style={{ width: `${clampPercent(value)}%` }} />
    </div>
  )
}
