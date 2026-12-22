// All plan names stay here because billing (Creem webhook, checkout) maps to them.
// `listed` controls which plans are shown for sale; team plans stay hidden until
// team invites and seat management exist.
export const plans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '30 days',
    detail: 'Try the full workflow on one project.',
    features: ['1 active project', 'Scope board, build log and forecast', 'Weekly report in the app'],
    seats: '1 user',
    billable: false,
    listed: true,
  },
  {
    name: 'Solo',
    price: '$9',
    period: 'per month',
    detail: 'For builders shipping on their own.',
    features: ['Unlimited active projects', 'Weekly report by email', 'Data export'],
    seats: '1 user',
    billable: true,
    listed: true,
    featured: true,
  },
  { name: 'Starter Team', price: '$19', period: 'per month', detail: 'Shared projects and team logs', features: [], seats: 'Up to 5', billable: true, listed: false },
  { name: 'Growth Team', price: '$39', period: 'per month', detail: 'Seat management and larger teams', features: [], seats: 'Up to 15', billable: true, listed: false },
  {
    name: 'Agency',
    price: '$59',
    period: 'per month',
    detail: 'For consultants managing client builds.',
    features: ['Everything in Solo', 'Client labels: In scope, Change request, Out of scope', 'Scope change tracking per client'],
    seats: '1 user',
    billable: true,
    listed: true,
  },
  { name: 'Organization', price: '$99+', period: 'per month', detail: 'Workspaces and admin controls', features: [], seats: 'Larger teams', billable: true, listed: false },
  { name: 'Enterprise', price: 'Custom', period: '', detail: 'SSO, audit logs, custom limits', features: [], seats: 'Custom', billable: false, listed: false },
]

export const listedPlans = plans.filter((plan) => plan.listed)
