import { AlertTriangle, ArrowRight, CircleAlert, Clock3, CreditCard, Gauge, Rocket, X } from 'lucide-react'
import type { BuildLog, Project, ShipMetrics, ViewKey } from '../types'
import { formatDate, getDaysUntil, isoToday } from '../lib/dates'
import { AnimatedForecastDate, CountUpNumber, EmptyState, ProgressBar, StreakPill } from '../components/ui'
import '../styles/overview.css'

type OverviewProps = {
  project: Project
  hasProjects: boolean
  logs: BuildLog[]
  metrics: ShipMetrics
  setView: (view: ViewKey) => void
  showScopeCreepBanner: boolean
  dismissCreepBanner: () => void
  showTrialUpgradeBanner: boolean
  trialDaysLeft: number
  dismissTrialUpgradeBanner: () => void
  forecastPulsing: boolean
}

type AttentionItem = {
  key: string
  tone: 'danger' | 'warning' | 'neutral'
  title: string
  detail: string
  action: string
  view: ViewKey
  onDismiss?: () => void
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function formatHours(hours: number) {
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`
}

export function OverviewView({
  project,
  hasProjects,
  logs,
  metrics,
  setView,
  showScopeCreepBanner,
  dismissCreepBanner,
  showTrialUpgradeBanner,
  trialDaysLeft,
  dismissTrialUpgradeBanner,
  forecastPulsing,
}: OverviewProps) {
  if (!hasProjects) {
    return (
      <section className="page">
        <EmptyState
          icon={Rocket}
          title="Your first project is one step away"
          body="Create a project, set your scope, and ShipCheck will forecast your launch date automatically."
          action={
            <button className="button primary" type="button" onClick={() => setView('projects')}>
              Create your first project
            </button>
          }
        />
      </section>
    )
  }

  const shipped = project.status === 'Shipped'
  const completedPercent = metrics.shipHours > 0 ? (metrics.completedShipHours / metrics.shipHours) * 100 : 0
  const daysUntilForecast = getDaysUntil(metrics.forecastDate)
  const scopeGrowth = Math.max(0, metrics.currentScopeHours - metrics.baselineScopeHours)
  const recentLogs = [...logs].sort((a, b) => b.logDate.localeCompare(a.logDate) || b.createdAt.localeCompare(a.createdAt)).slice(0, 3)

  const forecastSummary = shipped
    ? `Shipped on ${formatDate(project.shippedAt || isoToday)}. Target was ${formatDate(project.targetLaunchDate)}.`
    : `${daysUntilForecast >= 0 ? `${plural(daysUntilForecast, 'day')} away` : `${plural(Math.abs(daysUntilForecast), 'day')} overdue`} · ${
        metrics.driftDays > 0
          ? `${plural(metrics.driftDays, 'day')} after your ${formatDate(project.targetLaunchDate)} target`
          : `fits your ${formatDate(project.targetLaunchDate)} target`
      }`

  const attention: AttentionItem[] = []
  if (!shipped) {
    if (showScopeCreepBanner && scopeGrowth > 0) {
      attention.push({
        key: 'creep',
        tone: metrics.scopeGrowthPercent > 20 ? 'danger' : 'warning',
        title: `Scope grew ${metrics.scopeGrowthPercent}% since you started`,
        detail: `${formatHours(scopeGrowth)} across ${plural(metrics.addedItems.length, 'added item')} pushed the forecast ${plural(metrics.forecastImpactDays, 'day')} later.`,
        action: 'Review scope',
        view: 'scope',
        onDismiss: dismissCreepBanner,
      })
    }
    if (metrics.todayHours === 0) {
      attention.push({
        key: 'log',
        tone: 'neutral',
        title: 'Nothing logged today',
        detail: 'A 30-second log keeps your forecast honest.',
        action: 'Log work',
        view: 'logs',
      })
    }
    const biggest = metrics.highEffortShipItems[0]
    if (biggest) {
      attention.push({
        key: 'biggest',
        tone: 'neutral',
        title: `Largest Ship item: ${biggest.title}`,
        detail: `${formatHours(biggest.estimateHours)} remaining. Split it, or move it to Later if it isn't launch-critical.`,
        action: 'Open scope',
        view: 'scope',
      })
    } else if (metrics.lowConfidenceShipItems.length > 0) {
      attention.push({
        key: 'confidence',
        tone: 'neutral',
        title: `${plural(metrics.lowConfidenceShipItems.length, 'Ship estimate')} with low confidence`,
        detail: 'Tighten these before trusting the forecast.',
        action: 'Open scope',
        view: 'scope',
      })
    }
  }

  const columns = [
    { key: 'ship', label: 'Ship', hours: metrics.shipHours, count: metrics.shipItems.length },
    { key: 'later', label: 'Later', hours: metrics.laterItems.reduce((sum, item) => sum + item.estimateHours, 0), count: metrics.laterItems.length },
    { key: 'cut', label: 'Cut', hours: metrics.cutItems.reduce((sum, item) => sum + item.estimateHours, 0), count: metrics.cutItems.length },
  ]
  const totalColumnHours = Math.max(1, columns.reduce((sum, column) => sum + column.hours, 0))

  return (
    <section className="page overview">
      {showTrialUpgradeBanner && (
        <div className="notice is-warning">
          <CreditCard size={18} />
          <div>
            <strong>Your free trial ends in {plural(trialDaysLeft, 'day')}.</strong>{' '}
            <span className="overview-muted">Upgrade to keep your projects, forecasts and reports.</span>
          </div>
          <button className="link-button" type="button" onClick={() => setView('pricing')}>
            Upgrade
          </button>
          <button className="shell-icon-button" type="button" aria-label="Dismiss trial reminder" onClick={dismissTrialUpgradeBanner}>
            <X size={15} />
          </button>
        </div>
      )}

      <article className={`panel overview-forecast ${forecastPulsing ? 'is-pulsing' : ''}`}>
        <div className="overview-forecast-head">
          <span>{shipped ? 'Shipped' : 'Forecast launch'}</span>
          {project.currentStreak >= 3 && <StreakPill streak={project.currentStreak} />}
        </div>
        <h2 className="overview-forecast-date">
          {shipped ? formatDate(project.shippedAt || isoToday) : <AnimatedForecastDate date={metrics.forecastDate} />}
        </h2>
        <p className="overview-forecast-summary">{forecastSummary}</p>

        <div className="overview-progress">
          <ProgressBar value={completedPercent} />
          <div className="overview-progress-meta">
            <span>
              <strong>{Math.round(completedPercent)}%</strong> of Ship scope done
            </span>
            <span>
              {formatHours(metrics.completedShipHours)} of {formatHours(metrics.shipHours)}
            </span>
          </div>
        </div>

        {!shipped && (
          <p className="overview-forecast-basis">
            <Gauge size={14} />
            {metrics.insufficientData
              ? 'Early estimate from your weekly hours. Log a few sessions to sharpen it.'
              : `${metrics.forecastConfidence} confidence · based on ${metrics.completionVelocity > 0 ? 'completed work' : 'logged hours'} so far`}
          </p>
        )}
      </article>

      <dl className="stat-strip">
        <div className="stat">
          <dt>Remaining</dt>
          <dd>
            <CountUpNumber value={metrics.remainingShipHours} suffix="h" />
          </dd>
          <small>in Ship</small>
        </div>
        <div className="stat">
          <dt>This week</dt>
          <dd>
            <CountUpNumber value={metrics.weekHours} suffix="h" decimals={metrics.weekHours % 1 ? 1 : 0} />
          </dd>
          <small>logged</small>
        </div>
        <div className="stat">
          <dt>Velocity</dt>
          <dd>
            <CountUpNumber value={metrics.loggedVelocity} suffix="h" decimals={1} />
          </dd>
          <small>per week, trend {metrics.velocityTrend}</small>
        </div>
        <div className={`stat ${scopeGrowth > 0 ? 'is-warning' : ''}`}>
          <dt>Scope added</dt>
          <dd>
            {scopeGrowth > 0 ? '+' : ''}
            <CountUpNumber value={metrics.addedHours} suffix="h" />
          </dd>
          <small>{plural(metrics.addedItems.length, 'item')} since start</small>
        </div>
      </dl>

      <div className="overview-grid">
        <article className="panel">
          <div className="panel-head">
            <h3>Needs attention</h3>
            {attention.length > 0 && <p>{plural(attention.length, 'item')}</p>}
          </div>
          {attention.length === 0 ? (
            <p className="overview-clear">{shipped ? 'This project is shipped. Nice work.' : "You're on top of things. Nothing needs attention right now."}</p>
          ) : (
            <ul className="attention-list">
              {attention.map((item) => (
                <li key={item.key} className={`attention-item is-${item.tone}`}>
                  <span className="attention-icon" aria-hidden="true">
                    {item.tone === 'neutral' ? <Clock3 size={16} /> : item.tone === 'danger' ? <AlertTriangle size={16} /> : <CircleAlert size={16} />}
                  </span>
                  <div className="attention-body">
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <div className="attention-actions">
                    <button className="link-button" type="button" onClick={() => setView(item.view)}>
                      {item.action}
                      <ArrowRight size={14} />
                    </button>
                    {item.onDismiss && (
                      <button className="shell-icon-button" type="button" aria-label="Dismiss for 24 hours" title="Dismiss for 24 hours" onClick={item.onDismiss}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <div className="overview-side">
          <article className="panel">
            <div className="panel-head">
              <h3>Scope</h3>
              <button className="link-button" type="button" onClick={() => setView('scope')}>
                Open board
              </button>
            </div>
            <div className="scope-split-bar" aria-hidden="true">
              {columns.map((column) =>
                column.hours > 0 ? <span key={column.key} className={`is-${column.key}`} style={{ width: `${(column.hours / totalColumnHours) * 100}%` }} /> : null,
              )}
            </div>
            <ul className="scope-split">
              {columns.map((column) => (
                <li key={column.key}>
                  <span className={`scope-split-dot is-${column.key}`} aria-hidden="true" />
                  <span>{column.label}</span>
                  <span className="scope-split-count">{plural(column.count, 'item')}</span>
                  <strong>{formatHours(column.hours)}</strong>
                </li>
              ))}
            </ul>
            <p className="scope-baseline">
              {formatHours(metrics.baselineScopeHours)} at start → <strong>{formatHours(metrics.currentScopeHours)}</strong> now
            </p>
          </article>

          <article className="panel">
            <div className="panel-head">
              <h3>Recent logs</h3>
              <button className="link-button" type="button" onClick={() => setView('logs')}>
                View all
              </button>
            </div>
            {recentLogs.length === 0 ? (
              <p className="overview-clear">No logs yet. Your first one starts the velocity forecast.</p>
            ) : (
              <ul className="activity-list">
                {recentLogs.map((log) => (
                  <li key={log.id}>
                    <div>
                      <span className="activity-date">{formatDate(log.logDate)}</span>
                      <p>{log.summary || 'Build session'}</p>
                    </div>
                    <strong>{formatHours(log.minutesSpent / 60)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </div>
    </section>
  )
}
