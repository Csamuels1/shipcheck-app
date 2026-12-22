import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, CalendarDays, Check, Columns3, NotebookPen } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PricingView } from './PricingView'
import './LandingPage.css'

export function LandingPage({
  onNavigate,
  billingStatus,
  billingPlanLoading,
  isLoggedIn = false,
  dashboardPath = '/app/dashboard',
}: {
  onNavigate: (path: string) => void
  billingStatus: string
  billingPlanLoading: string
  isLoggedIn?: boolean
  dashboardPath?: string
}) {
  const [sessionLoggedIn, setSessionLoggedIn] = useState<boolean | null>(null)

  useEffect(() => {
    let mounted = true
    if (!supabase) return

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setSessionLoggedIn(Boolean(data.session))
    })

    return () => {
      mounted = false
    }
  }, [isLoggedIn])

  const hasSession = sessionLoggedIn ?? isLoggedIn
  const primaryPath = hasSession ? dashboardPath : '/signup'
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

  return (
    <div className="lp">
      <nav className="lp-nav">
        <a
          className="lp-logo"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
        >
          <span className="lp-logo-mark" aria-hidden="true">
            <Check size={15} strokeWidth={3} />
          </span>
          ShipCheck
        </a>
        <div className="lp-nav-links">
          <button type="button" onClick={() => scrollTo('how-it-works')}>
            How it works
          </button>
          <button type="button" onClick={() => scrollTo('pricing')}>
            Pricing
          </button>
          {!hasSession && (
            <button type="button" onClick={() => onNavigate('/login')}>
              Sign in
            </button>
          )}
        </div>
        <button className="button primary lp-nav-cta" type="button" onClick={() => onNavigate(primaryPath)}>
          {hasSession ? 'Open dashboard' : 'Start free'}
        </button>
      </nav>

      <header className="lp-hero">
        <p className="lp-kicker">Launch tracking for builders</p>
        <h1>Know what to ship, what to cut, and when you'll launch.</h1>
        <p className="lp-lead">
          ShipCheck keeps your launch scope honest. Log real progress, get a forecast based on your actual pace, and see scope creep the day it happens.
        </p>
        <div className="lp-cta">
          <button className="button primary lp-cta-primary" type="button" onClick={() => onNavigate(primaryPath)}>
            {hasSession ? 'Open dashboard' : 'Start your free trial'}
            <ArrowRight size={16} />
          </button>
          <button className="button secondary lp-cta-secondary" type="button" onClick={() => scrollTo('how-it-works')}>
            See how it works
          </button>
        </div>
        <p className="lp-fineprint">30 days free · No card required</p>

        <div className="lp-preview" aria-hidden="true">
          <div className="lp-preview-bar">
            <span />
            <span />
            <span />
          </div>
          <div className="lp-preview-body">
            <div className="lp-preview-forecast">
              <span className="lp-preview-label">Forecast launch</span>
              <strong>Oct 14</strong>
              <span className="lp-preview-sub">
                <span className="lp-preview-pill">On track</span> 6 days before target
              </span>
              <div className="lp-preview-progress">
                <span style={{ width: '62%' }} />
              </div>
              <span className="lp-preview-meta">62% of Ship scope done · 12h/week pace</span>
            </div>
            <div className="lp-preview-scope">
              <span className="lp-preview-label">Ship · 3 items</span>
              {[
                { title: 'Account login', hours: '6h', status: 'Done', tone: 'done' },
                { title: 'Core dashboard', hours: '8h', status: 'In progress', tone: 'progress' },
                { title: 'Billing webhooks', hours: '4h', status: 'Not started', tone: 'idle' },
              ].map((item) => (
                <div className="lp-preview-item" key={item.title}>
                  <span>{item.title}</span>
                  <span className={`lp-preview-status is-${item.tone}`}>{item.status}</span>
                  <strong>{item.hours}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section id="how-it-works" className="lp-section">
        <div className="lp-section-head">
          <h2>Three habits. One honest launch date.</h2>
          <p>No backlogs, sprints or Gantt charts. Just the decisions that get version one out the door.</p>
        </div>
        <div className="lp-steps">
          <article>
            <span className="lp-step-icon">
              <Columns3 size={18} />
            </span>
            <h3>Decide what ships</h3>
            <p>Sort every idea into Ship, Later or Cut. Only Ship counts toward your launch.</p>
          </article>
          <article>
            <span className="lp-step-icon">
              <NotebookPen size={18} />
            </span>
            <h3>Log in 30 seconds</h3>
            <p>Note what moved forward and how long it took. Your real pace builds the forecast.</p>
          </article>
          <article>
            <span className="lp-step-icon">
              <CalendarDays size={18} />
            </span>
            <h3>Watch the date move</h3>
            <p>Your launch date updates as you work, so you always know if you're on track.</p>
          </article>
        </div>
      </section>

      <section className="lp-section lp-creep">
        <div className="lp-creep-copy">
          <h2>Scope creep, measured in days.</h2>
          <p>
            Every item you add after you start gets flagged. ShipCheck shows how many hours it added and exactly how far it pushed your launch, so cutting
            stops being a guess.
          </p>
          <ul>
            <li>
              <Check size={16} /> Baseline locked when you start
            </li>
            <li>
              <Check size={16} /> Added scope flagged automatically
            </li>
            <li>
              <Check size={16} /> A weekly report with what to cut
            </li>
          </ul>
        </div>
        <div className="lp-creep-visual" aria-hidden="true">
          <div className="lp-creep-row">
            <span>At start</span>
            <div className="lp-creep-bar">
              <span style={{ width: '60%' }} />
            </div>
            <strong>32h</strong>
          </div>
          <div className="lp-creep-row">
            <span>Now</span>
            <div className="lp-creep-bar is-now">
              <span style={{ width: '60%' }} />
              <span className="is-added" style={{ width: '40%' }} />
            </div>
            <strong>53h</strong>
          </div>
          <div className="lp-creep-callout">
            <AlertTriangle size={16} />
            <span>
              <strong>+21h added</strong> across 2 items moved your launch <strong>9 days later</strong>.
            </span>
          </div>
        </div>
      </section>

      <PricingView
        isPublic
        activePlan="Free Trial"
        billingStatus={billingStatus}
        billingPlanLoading={billingPlanLoading}
        onNavigate={onNavigate}
        startCheckout={() => onNavigate(primaryPath)}
      />

      <section className="lp-final">
        <h2>Ship the version that's ready.</h2>
        <p>Set up your first project in under five minutes.</p>
        <button className="button primary lp-cta-primary" type="button" onClick={() => onNavigate(primaryPath)}>
          {hasSession ? 'Open dashboard' : 'Start your free trial'}
          <ArrowRight size={16} />
        </button>
      </section>

      <footer className="lp-footer">
        <span className="lp-logo">
          <span className="lp-logo-mark" aria-hidden="true">
            <Check size={13} strokeWidth={3} />
          </span>
          ShipCheck
        </span>
        <nav aria-label="Footer">
          <button type="button" onClick={() => scrollTo('pricing')}>
            Pricing
          </button>
          {hasSession ? (
            <button type="button" onClick={() => onNavigate(dashboardPath)}>
              Dashboard
            </button>
          ) : (
            <button type="button" onClick={() => onNavigate('/login')}>
              Sign in
            </button>
          )}
          <button type="button" onClick={() => onNavigate('/privacy')}>
            Privacy
          </button>
          <button type="button" onClick={() => onNavigate('/terms')}>
            Terms
          </button>
        </nav>
        <p>Made for builders who ship.</p>
      </footer>
    </div>
  )
}
