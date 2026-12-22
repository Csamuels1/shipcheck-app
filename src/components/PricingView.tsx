import { Check } from 'lucide-react'
import { listedPlans } from '../lib/plans'
import '../styles/pricing.css'

type Plan = (typeof listedPlans)[number]

export function PlanCards({
  plans = listedPlans,
  activePlan,
  billingPlanLoading,
  startCheckout,
  isPublic = false,
}: {
  plans?: Plan[]
  activePlan: string
  billingPlanLoading: string
  startCheckout: (plan: string) => void
  isPublic?: boolean
}) {
  return (
    <div className="plans-grid" style={{ ['--plan-count' as string]: plans.length }}>
      {plans.map((plan) => {
        const current = !isPublic && activePlan === plan.name
        const label = isPublic
          ? plan.billable
            ? `Choose ${plan.name}`
            : 'Start free trial'
          : current
            ? 'Current plan'
            : billingPlanLoading === plan.name
              ? 'Opening checkout…'
              : plan.billable
                ? `Upgrade to ${plan.name}`
                : 'Included'
        return (
          <article key={plan.name} className={`plan ${'featured' in plan && plan.featured ? 'is-featured' : ''} ${current ? 'is-current' : ''}`}>
            <header>
              <h3>
                {plan.name}
                {'featured' in plan && plan.featured && <span className="plan-badge">Most popular</span>}
              </h3>
              <p>{plan.detail}</p>
            </header>
            <div className="plan-price">
              <strong>{plan.price}</strong>
              {plan.period && <span>{plan.period}</span>}
            </div>
            <ul className="plan-features">
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check size={15} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            <button
              className={`button ${'featured' in plan && plan.featured && !current ? 'primary' : 'secondary'} plan-button`}
              type="button"
              onClick={() => startCheckout(plan.name)}
              disabled={current || (!isPublic && !plan.billable) || billingPlanLoading === plan.name}
            >
              {label}
            </button>
          </article>
        )
      })}
    </div>
  )
}

export function PricingView({
  activePlan,
  billingStatus,
  billingPlanLoading,
  onNavigate,
  startCheckout,
  isPublic = false,
}: {
  activePlan: string
  billingStatus: string
  billingPlanLoading: string
  onNavigate?: (path: string) => void
  startCheckout: (plan: string) => void
  isPublic?: boolean
}) {
  return (
    <section className={`page pricing ${isPublic ? 'is-public' : ''}`} id="pricing">
      <div className="pricing-head">
        <h2>{isPublic ? 'Simple pricing' : 'Choose a plan'}</h2>
        <p>Start with a 30-day free trial. Upgrade when ShipCheck earns its place.</p>
      </div>
      {billingStatus && (
        <p className="pricing-status" role="status">
          {billingStatus}
        </p>
      )}
      <PlanCards activePlan={activePlan} billingPlanLoading={billingPlanLoading} startCheckout={startCheckout} isPublic={isPublic} />
      <p className="pricing-foot">
        Team plans with shared projects are coming soon. Payments are handled by Creem.{' '}
        <button type="button" onClick={() => onNavigate?.('/terms')}>
          Terms
        </button>
        {' · '}
        <button type="button" onClick={() => onNavigate?.('/privacy')}>
          Privacy
        </button>
      </p>
    </section>
  )
}
