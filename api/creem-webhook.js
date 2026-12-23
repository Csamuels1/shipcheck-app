import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export const config = {
  api: {
    bodyParser: false,
  },
}

const productPlanMap = {
  CREEM_SOLO_PRODUCT_ID: { plan: 'Solo', seatLimit: 1 },
  CREEM_STARTER_TEAM_PRODUCT_ID: { plan: 'Starter Team', seatLimit: 5 },
  CREEM_GROWTH_TEAM_PRODUCT_ID: { plan: 'Growth Team', seatLimit: 15 },
  CREEM_AGENCY_PRODUCT_ID: { plan: 'Agency', seatLimit: 15 },
  CREEM_ORGANIZATION_PRODUCT_ID: { plan: 'Organization', seatLimit: 50 },
}

const statusMap = {
  'checkout.completed': 'active',
  'subscription.active': 'active',
  'subscription.paid': 'active',
  'subscription.trialing': 'trialing',
  'subscription.update': 'active',
  'subscription.scheduled_cancel': 'scheduled_cancel',
  'subscription.paused': 'paused',
  'subscription.past_due': 'past_due',
  'subscription.expired': 'expired',
  'subscription.canceled': 'canceled',
}

const readRawBody = async (request) => {
  const chunks = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks).toString('utf8')
}

const verifySignature = (payload, secret, signature) => {
  const computed = crypto.createHmac('sha256', secret).update(payload).digest('hex')
  if (computed.length !== signature.length) return false
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature))
}

const resolvePlan = (productId) => {
  for (const [envName, value] of Object.entries(productPlanMap)) {
    if (process.env[envName] === productId) return value
  }

  return null
}

// Creem sends nested resources either expanded ({ id, ... }) or as a bare id string.
const idOf = (value) => (typeof value === 'string' ? value : value?.id || null)

const resolveOrganizationIdFromEvent = (eventObject) => {
  const requestId = eventObject?.request_id || eventObject?.checkout?.request_id || eventObject?.metadata?.request_id
  if (typeof requestId === 'string' && requestId.includes(':')) return requestId.split(':')[0]
  return eventObject?.metadata?.organization_id || eventObject?.metadata?.organizationId || null
}

// Renewal/cancel events describe the subscription and may not carry our ids:
// find the organization from the subscription or customer saved at checkout.
const findExistingBilling = async (supabase, subscriptionId, customerId) => {
  for (const [column, value] of [
    ['creem_subscription_id', subscriptionId],
    ['creem_customer_id', customerId],
  ]) {
    if (!value) continue
    const { data } = await supabase
      .from('billing_subscriptions')
      .select('organization_id, creem_product_id')
      .eq(column, value)
      .limit(1)
      .maybeSingle()
    if (data?.organization_id) return data
  }
  return null
}

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST')
    return response.status(405).send('Use POST for Creem webhooks.')
  }

  const webhookSecret = process.env.CREEM_WEBHOOK_SECRET
  const supabaseUrl = process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
    return response.status(500).send('Webhook is not configured.')
  }

  const rawBody = await readRawBody(request)
  const signature = String(request.headers['creem-signature'] || '')
  if (!signature || !verifySignature(rawBody, webhookSecret, signature)) {
    return response.status(400).send('Invalid signature.')
  }

  let event
  try {
    event = JSON.parse(rawBody)
  } catch {
    return response.status(400).send('Invalid JSON.')
  }
  const eventObject = event.object ?? {}
  const eventType = event.eventType ?? event.event_type
  const isSubscriptionObject = eventObject.object === 'subscription' || String(eventType || '').startsWith('subscription.')
  const subscription = isSubscriptionObject ? eventObject : eventObject.subscription
  const subscriptionId = isSubscriptionObject ? eventObject.id : idOf(eventObject.subscription) || eventObject.subscription_id || null
  const customerId = idOf(eventObject.customer) || eventObject.customer_id || null
  const periodEnd =
    (typeof subscription === 'object' && (subscription?.current_period_end_date || subscription?.current_period_end)) ||
    eventObject.current_period_end_date ||
    null

  const supabase = createClient(supabaseUrl, serviceRoleKey)
  const existing = await findExistingBilling(supabase, subscriptionId, customerId)

  let productId = idOf(eventObject.product) || eventObject.product_id || eventObject.productId || null
  let plan = resolvePlan(productId)
  if (!plan && existing?.creem_product_id) {
    productId = existing.creem_product_id
    plan = resolvePlan(productId)
  }
  const organizationId = resolveOrganizationIdFromEvent(eventObject) || existing?.organization_id || null

  if (!organizationId || !plan) {
    console.warn('creem-webhook ignored event', { eventType, hasOrg: Boolean(organizationId), productId })
    return response.status(200).json({ ignored: true })
  }

  const status = statusMap[eventType] ?? eventObject.status ?? 'active'
  const nextPlan = ['canceled', 'expired'].includes(status) ? 'Free Trial' : plan.plan
  const nextSeatLimit = ['canceled', 'expired'].includes(status) ? 1 : plan.seatLimit

  const { data: organization, error: organizationLoadError } = await supabase
    .from('organizations')
    .select('owner_id')
    .eq('id', organizationId)
    .single()
  if (organizationLoadError || !organization?.owner_id) {
    return response.status(200).json({ ignored: true })
  }

  const billingRow = {
    organization_id: organizationId,
    provider: 'creem',
    plan: nextPlan,
    status,
    seat_limit: nextSeatLimit,
    updated_at: new Date().toISOString(),
  }
  // Only overwrite ids/dates the event actually carries, so a sparse event can't erase them.
  if (customerId) billingRow.creem_customer_id = customerId
  if (subscriptionId) billingRow.creem_subscription_id = subscriptionId
  if (productId) billingRow.creem_product_id = productId
  if (periodEnd) billingRow.current_period_end = periodEnd

  const { error: billingError } = await supabase.from('billing_subscriptions').upsert(billingRow, { onConflict: 'organization_id' })
  if (billingError) {
    console.error('creem-webhook billing upsert failed', billingError)
    return response.status(500).json({ error: 'Could not save billing.' })
  }

  const [{ error: organizationError }, { error: profileError }] = await Promise.all([
    supabase.from('organizations').update({ plan: nextPlan, seat_limit: nextSeatLimit }).eq('id', organizationId),
    supabase.from('profiles').update({ plan: nextPlan, updated_at: new Date().toISOString() }).eq('id', organization.owner_id),
  ])

  if (organizationError || profileError) {
    console.error('creem-webhook plan update failed', organizationError || profileError)
    return response.status(500).json({ error: 'Could not update plan.' })
  }

  return response.status(200).json({ ok: true, eventType, plan: nextPlan, status })
}
