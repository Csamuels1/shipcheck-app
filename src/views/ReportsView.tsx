import { AlertTriangle, ArrowRight, Check, Clock3, CreditCard, Mail, Rocket } from 'lucide-react'
import type { Project, ShipMetrics, ViewKey } from '../types'
import { addDays, formatDate, today } from '../lib/dates'
import '../styles/reports.css'

type ReportsViewProps = {
  project: Project
  metrics: ShipMetrics
  setView: (view: ViewKey) => void
  emailReportStatus: string
  emailReportSending: boolean
  sendReportEmail: () => void
  plan: string
}

function formatHours(hours: number) {
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`
}

function shortDate(date: Date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function ReportsView({ project, metrics, setView, emailReportStatus, emailReportSending, sendReportEmail, plan }: ReportsViewProps) {
  const shipped = project.status === 'Shipped'
  const weekStart = addDays(today, -6)
  const completedHours = metrics.completedThisWeekItems.reduce((sum, item) => sum + item.estimateHours, 0)

  const recommendations: Array<{ text: string; view: ViewKey; action: string }> = []
  if (!shipped) {
    if (metrics.stalled) recommendations.push({ text: 'No work was logged this week while Ship scope remains. Log progress, or pause the project.', view: 'logs', action: 'Log work' })
    if (metrics.highEffortShipItems[0])
      recommendations.push({
        text: `${metrics.highEffortShipItems[0].title} is your largest Ship item (${formatHours(metrics.highEffortShipItems[0].estimateHours)}). Move it to Later unless launch depends on it.`,
        view: 'scope',
        action: 'Open scope',
      })
    if (metrics.addedItems.length > 0)
      recommendations.push({ text: `Review the ${metrics.addedItems.length} item${metrics.addedItems.length === 1 ? '' : 's'} added since you started before adding more.`, view: 'scope', action: 'Review' })
    if (metrics.lowConfidenceShipItems.length > 0)
      recommendations.push({ text: `Re-estimate ${metrics.lowConfidenceShipItems.length} low-confidence Ship item${metrics.lowConfidenceShipItems.length === 1 ? '' : 's'} before relying on the date.`, view: 'scope', action: 'Open scope' })
    if (metrics.unestimatedAddedItems.length > 0)
      recommendations.push({ text: `${metrics.unestimatedAddedItems.length} added item${metrics.unestimatedAddedItems.length === 1 ? ' needs' : 's need'} an estimate.`, view: 'scope', action: 'Estimate' })
    if (metrics.driftDays > 0 && recommendations.length < 3)
      recommendations.push({ text: 'The forecast is past your target. Cut Ship scope or raise weekly hours in Settings.', view: 'settings', action: 'Settings' })
  }
  const topRecommendations = recommendations.slice(0, 3)

  const status = shipped
    ? { tone: 'is-success', icon: Rocket, title: 'Project shipped', body: 'Weekly reports are paused. This report stays available as history.' }
    : metrics.insufficientData
      ? { tone: '', icon: AlertTriangle, title: 'Limited data so far', body: 'Log at least two sessions and keep estimates current for a reliable forecast.' }
      : metrics.stalled
        ? { tone: 'is-warning', icon: Clock3, title: 'No activity this week', body: 'Nothing was logged in the last seven days while Ship work remains.' }
        : null

  return (
    <section className="page reports">
      <div className="page-head">
        <div>
          <h2>Weekly report</h2>
          <p>
            {shortDate(weekStart)} – {shortDate(today)}
            {!shipped && (
              <>
                {' · '}launch forecast {formatDate(metrics.forecastDate)}
                {metrics.driftDays > 0 ? `, ${metrics.driftDays} days after target` : ', on target'}
              </>
            )}
          </p>
        </div>
        <button className="button secondary" type="button" onClick={sendReportEmail} disabled={emailReportSending}>
          <Mail size={15} />
          {emailReportSending ? 'Sending…' : 'Email me this'}
        </button>
      </div>

      {emailReportStatus && (
        <p className="reports-email-status" role="status">
          {emailReportStatus}
        </p>
      )}

      {status && (
        <div className={`notice ${status.tone}`}>
          <status.icon size={17} />
          <div>
            <p>
              <strong>{status.title}.</strong> {status.body}
            </p>
          </div>
        </div>
      )}

      <dl className="stat-strip">
        <div className="stat">
          <dt>Logged</dt>
          <dd>{formatHours(Number(metrics.weekHours.toFixed(1)))}</dd>
          <small>this week</small>
        </div>
        <div className="stat">
          <dt>Completed</dt>
          <dd>{formatHours(completedHours)}</dd>
          <small>
            {metrics.completedThisWeekItems.length} Ship item{metrics.completedThisWeekItems.length === 1 ? '' : 's'}
          </small>
        </div>
        <div className={`stat ${metrics.addedHours > 0 ? 'is-warning' : ''}`}>
          <dt>Scope added</dt>
          <dd>
            {metrics.addedHours > 0 ? '+' : ''}
            {formatHours(metrics.addedHours)}
          </dd>
          <small>since start</small>
        </div>
        <div className="stat">
          <dt>Confidence</dt>
          <dd>{metrics.forecastConfidence}</dd>
          <small>target {formatDate(project.targetLaunchDate)}</small>
        </div>
      </dl>

      <div className="reports-grid">
        <article className="panel">
          <div className="panel-head">
            <h3>Completed this week</h3>
          </div>
          {metrics.completedThisWeekItems.length === 0 ? (
            <p className="reports-empty">No Ship items were marked done this week.</p>
          ) : (
            <ul className="reports-list">
              {metrics.completedThisWeekItems.map((item) => (
                <li key={item.id}>
                  <Check size={14} className="reports-list-check" />
                  <span>{item.title}</span>
                  <strong>{formatHours(item.estimateHours)}</strong>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="panel">
          <div className="panel-head">
            <h3>Scope added since start</h3>
            {metrics.addedItems.length > 0 && <p>{formatHours(metrics.addedHours)} total</p>}
          </div>
          {metrics.addedItems.length === 0 ? (
            <p className="reports-empty">No scope added since you started. Nice discipline.</p>
          ) : (
            <ul className="reports-list">
              {metrics.addedItems.map((item) => (
                <li key={item.id}>
                  <span className="reports-list-dot" aria-hidden="true" />
                  <span>
                    {item.title}
                    {item.addedReason && <small>{item.addedReason}</small>}
                  </span>
                  <strong>{formatHours(item.estimateHours)}</strong>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>

      {!shipped && (
        <article className="panel">
          <div className="panel-head">
            <h3>Recommended next steps</h3>
          </div>
          {topRecommendations.length === 0 ? (
            <p className="reports-empty">No changes recommended this week. Keep logging and keep Ship lean.</p>
          ) : (
            <ol className="reports-steps">
              {topRecommendations.map((step, index) => (
                <li key={step.text}>
                  <span className="reports-step-number">{index + 1}</span>
                  <p>{step.text}</p>
                  <button className="link-button" type="button" onClick={() => setView(step.view)}>
                    {step.action}
                    <ArrowRight size={14} />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </article>
      )}

      {plan === 'Free Trial' && (
        <div className="notice reports-upgrade">
          <CreditCard size={17} />
          <div>
            <p>Keep your full report history with Solo, $9/month.</p>
          </div>
          <button className="link-button" type="button" onClick={() => setView('pricing')}>
            See plans
          </button>
        </div>
      )}
    </section>
  )
}
