import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock3,
  CreditCard,
  Download,
  Plus,
  Target,
  X,
} from 'lucide-react'
import { AuthView } from './components/AuthView'
import { PlanCards, PricingView } from './components/PricingView'
import { LandingPage } from './components/LandingPage'
import { ResetPasswordView } from './components/ResetPasswordView'
import { Sidebar } from './components/shell/Sidebar'
import { MobileNav, Topbar } from './components/shell/Topbar'
import { addDays, daysBetween, formatDate, getDaysUntil, isoToday, today } from './lib/dates'
import { InlineError, MetricCard, StatusPill, StreakCelebration } from './components/ui'
import { useAuth } from './hooks/useAuth'
import { listedPlans } from './lib/plans'
import { supabase, type AuthUser } from './lib/supabase'
import './App.css'
import './styles/shell.css'
import './styles/ui.css'
import { OverviewView } from './views/OverviewView'
import { SettingsView } from './views/SettingsView'
import { ScopeView } from './views/ScopeView'
import { LogsView, QuickLogSheet } from './views/LogsView'
import { ReportsView } from './views/ReportsView'
import { ProjectsView } from './views/ProjectsView'

import type {
  ColumnKey,
  ItemStatus,
  Confidence,
  ProjectStatus,
  ProjectType,
  ViewKey,
  LegalPageKind,
  User,
  Project,
  ScopeItem,
  BuildLog,
  AppData,
  ForecastMovement,
  ShipMetrics,
} from './types'

const storageKey = 'shipcheck.mvp.data.v1'
const loadErrorKey = 'shipcheck.mvp.load-error'
const authNoticeKey = 'shipcheck.auth.notice'
const trialBannerDismissedKey = 'shipcheck.trial-upgrade.dismissed'
const creemCheckoutHandoffKey = 'shipcheck.creem.checkout-handoff'
const creepDismissMs = 24 * 60 * 60 * 1000
const trialLengthDays = 30
const appRouteViewMap: Record<string, ViewKey> = {
  '/app/dashboard': 'dashboard',
  '/app/projects': 'projects',
  '/app/scope': 'scope',
  '/app/logs': 'logs',
  '/app/reports': 'reports',
  '/app/pricing': 'pricing',
  '/app/settings': 'settings',
  '/app/shipped': 'shipped',
  '/app/checkout-redirect': 'checkoutRedirect',
}

const appViewPathMap: Partial<Record<ViewKey, string>> = {
  dashboard: '/app/dashboard',
  projects: '/app/projects',
  scope: '/app/scope',
  logs: '/app/logs',
  reports: '/app/reports',
  pricing: '/app/pricing',
  settings: '/app/settings',
  shipped: '/app/shipped',
  checkoutRedirect: '/app/checkout-redirect',
}


const columnCopy: Record<
  ProjectType,
  Record<ColumnKey, { title: string; description: string }>
> = {
  'MVP/Product': {
    ship: { title: 'Ship', description: 'Required for launch.' },
    later: { title: 'Later', description: 'Useful, not launch-blocking.' },
    cut: { title: 'Cut', description: 'Remove unless reality changes.' },
  },
  'Client Project': {
    ship: { title: 'In Scope', description: 'Committed delivery scope.' },
    later: { title: 'Change Request', description: 'Needs approval or tradeoff.' },
    cut: { title: 'Out of Scope', description: 'Not part of this delivery.' },
  },
  'Internal Project': {
    ship: { title: 'Critical', description: 'Needed for internal rollout.' },
    later: { title: 'Useful', description: 'Helpful after launch.' },
    cut: { title: 'Not Now', description: 'Avoid for this cycle.' },
  },
  'Creator Project': {
    ship: { title: 'Launch Version', description: 'Needed to publish.' },
    later: { title: 'Bonus', description: 'Nice after launch.' },
    cut: { title: 'Distraction', description: 'Pulls focus from shipping.' },
  },
  Other: {
    ship: { title: 'Ship', description: 'Required for launch.' },
    later: { title: 'Later', description: 'Useful, not launch-blocking.' },
    cut: { title: 'Cut', description: 'Remove unless reality changes.' },
  },
}



const seedData: AppData = {
  user: {
    name: 'Ari Builder',
    email: 'ari@shipcheck.local',
    builderType: 'Solo builder',
    plan: 'Free Trial',
    trialStartedAt: isoToday,
    onboardingForecastSeen: false,
    notificationPreferences: {
      weeklyReport: true,
      dailyReminder: true,
    },
  },
  billing: {
    status: 'trialing',
    currentPeriodEnd: '',
    seatLimit: 1,
    creemCustomerId: '',
    creemSubscriptionId: '',
  },
  activeProjectId: 'project-1',
  onboarded: true,
  projects: [
    {
      id: 'project-1',
      name: 'Customer Portal MVP',
      description: 'A focused portal launch with account access, billing visibility, and support intake.',
      type: 'MVP/Product',
      status: 'Building',
      startDate: '2026-05-20',
      targetLaunchDate: '2026-06-14',
      weeklyAvailableHours: 18,
      baselineLockedAt: '2026-05-20',
      teamSize: 1,
      shippedAt: '',
      currentStreak: 0,
      longestStreak: 0,
    },
    {
      id: 'project-2',
      name: 'Internal Ops Cleanup',
      description: 'A small internal rollout for cleaning up weekly operations handoffs.',
      type: 'Internal Project',
      status: 'Planning',
      startDate: isoToday,
      targetLaunchDate: '2026-06-21',
      weeklyAvailableHours: 10,
      baselineLockedAt: isoToday,
      teamSize: 3,
      shippedAt: '',
      currentStreak: 0,
      longestStreak: 0,
    },
  ],
  scopeItems: [
    {
      id: 'scope-1',
      projectId: 'project-1',
      title: 'Account login and secure sessions',
      description: 'Email login, session persistence, and logout.',
      column: 'ship',
      rankOrder: 1,
      estimateHours: 10,
      confidence: 'high',
      status: 'done',
      completedAt: '2026-05-23',
      existedAtBaseline: true,
      approvedScopeChange: true,
      createdAt: '2026-05-20',
      addedReason: 'Launch requirement',
      movementHistory: [],
    },
    {
      id: 'scope-2',
      projectId: 'project-1',
      title: 'Project dashboard with launch status',
      description: 'Show project health, forecast, and next action.',
      column: 'ship',
      rankOrder: 2,
      estimateHours: 14,
      confidence: 'medium',
      status: 'in-progress',
      existedAtBaseline: true,
      approvedScopeChange: true,
      createdAt: '2026-05-20',
      addedReason: 'Launch requirement',
      movementHistory: [],
    },
    {
      id: 'scope-3',
      projectId: 'project-1',
      title: 'Daily build log',
      description: 'Fast progress logging with time spent and blockers.',
      column: 'ship',
      rankOrder: 3,
      estimateHours: 8,
      confidence: 'high',
      status: 'not-started',
      existedAtBaseline: true,
      approvedScopeChange: true,
      createdAt: '2026-05-20',
      addedReason: 'Launch requirement',
      movementHistory: [],
    },
    {
      id: 'scope-4',
      projectId: 'project-1',
      title: 'Client-facing report link',
      description: 'Share progress with external stakeholders.',
      column: 'later',
      rankOrder: 1,
      estimateHours: 12,
      confidence: 'medium',
      status: 'not-started',
      existedAtBaseline: false,
      approvedScopeChange: false,
      createdAt: '2026-05-25',
      addedReason: 'New stakeholder request',
      movementHistory: [],
    },
    {
      id: 'scope-5',
      projectId: 'project-1',
      title: 'Custom dashboard themes',
      description: 'Per-project theme customization.',
      column: 'cut',
      rankOrder: 1,
      estimateHours: 9,
      confidence: 'low',
      status: 'not-started',
      existedAtBaseline: false,
      approvedScopeChange: false,
      createdAt: '2026-05-26',
      addedReason: 'Nice idea, not needed for launch',
      movementHistory: [],
    },
  ],
  logs: [
    {
      id: 'log-1',
      projectId: 'project-1',
      logDate: '2026-05-23',
      minutesSpent: 180,
      summary: 'Finished login flow and account shell.',
      blockers: '',
      scopeItemId: 'scope-1',
      newScopeAdded: false,
      createdAt: '2026-05-23',
    },
    {
      id: 'log-2',
      projectId: 'project-1',
      logDate: '2026-05-24',
      minutesSpent: 150,
      summary: 'Built dashboard status cards and project summary.',
      blockers: 'Forecast copy still needs tightening.',
      scopeItemId: 'scope-2',
      newScopeAdded: false,
      createdAt: '2026-05-24',
    },
  ],
}

function loadData(): AppData {
  const stored = localStorage.getItem(storageKey)
  if (!stored) return applyWorkspaceStreaks(seedData)

  try {
    const parsed = JSON.parse(stored) as Partial<AppData> & { project?: Project }
    if (parsed.projects && parsed.activeProjectId) {
      return applyWorkspaceStreaks({
        ...seedData,
        ...parsed,
        user: {
          ...seedData.user,
          ...parsed.user,
          notificationPreferences: parsed.user?.notificationPreferences ?? seedData.user.notificationPreferences,
        },
        billing: {
          ...seedData.billing,
          ...parsed.billing,
        },
        projects: (parsed.projects ?? seedData.projects).map((project) => ({
          ...project,
          currentStreak: project.currentStreak ?? 0,
          longestStreak: project.longestStreak ?? 0,
          shippedAt: project.shippedAt ?? '',
        })),
        scopeItems: (parsed.scopeItems ?? []).map((item) => ({
          ...item,
          projectId: item.projectId ?? parsed.activeProjectId ?? seedData.activeProjectId,
          rankOrder: item.rankOrder ?? 1,
          description: item.description ?? '',
          completedAt: item.completedAt,
          movementHistory: item.movementHistory ?? [],
        })),
        logs: (parsed.logs ?? []).map((log) => ({
          ...log,
          projectId: log.projectId ?? parsed.activeProjectId ?? seedData.activeProjectId,
          newScopeAdded: log.newScopeAdded ?? false,
        })),
      } as AppData)
    }

    if (parsed.project) {
      return applyWorkspaceStreaks({
        user: {
          ...seedData.user,
          ...parsed.user,
          notificationPreferences: parsed.user?.notificationPreferences ?? seedData.user.notificationPreferences,
        },
        billing: {
          ...seedData.billing,
          ...parsed.billing,
        },
        projects: [
          {
            ...parsed.project,
            currentStreak: parsed.project.currentStreak ?? 0,
            longestStreak: parsed.project.longestStreak ?? 0,
            shippedAt: parsed.project.shippedAt ?? '',
          },
        ],
        activeProjectId: parsed.project.id,
        scopeItems: (parsed.scopeItems ?? []).map((item) => ({
          ...item,
          projectId: parsed.project?.id ?? 'project-1',
          rankOrder: item.rankOrder ?? 1,
          description: item.description ?? '',
          completedAt: item.completedAt,
          movementHistory: item.movementHistory ?? [],
        })),
        logs: (parsed.logs ?? []).map((log) => ({ ...log, projectId: parsed.project?.id ?? 'project-1', newScopeAdded: log.newScopeAdded ?? false })),
        onboarded: true,
      })
    }

    return applyWorkspaceStreaks(seedData)
  } catch {
    localStorage.setItem(loadErrorKey, 'ShipCheck could not read saved workspace data, so it loaded the demo workspace.')
    return applyWorkspaceStreaks(seedData)
  }
}

function getTrialDaysLeft(trialStartedAt: string) {
  return Math.max(0, trialLengthDays - Math.max(0, daysBetween(trialStartedAt, isoToday)))
}

function getTrialExpiryDate(trialStartedAt: string) {
  return addDays(new Date(`${trialStartedAt}T00:00:00`), trialLengthDays).toISOString().slice(0, 10)
}

function isFreeTrial(plan: string) {
  return plan === 'Free Trial'
}

function showsUpgradePrompt(plan: string) {
  return plan === 'Free Trial' || plan === 'Solo'
}

function uid(prefix: string) {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`
}

function getCreepDismissKey(projectId: string) {
  return `shipcheck.scope-creep.dismissed-until.${projectId}`
}

function calculateProjectStreak(projectId: string, logs: BuildLog[]) {
  const logDates = Array.from(new Set(logs.filter((log) => log.projectId === projectId).map((log) => log.logDate))).sort((a, b) => b.localeCompare(a))
  if (logDates.length === 0) return 0

  const latestLogDate = logDates[0]
  const yesterday = addDays(today, -1).toISOString().slice(0, 10)
  if (latestLogDate !== isoToday && latestLogDate !== yesterday) return 0

  const dateSet = new Set(logDates)
  let streak = 0
  let cursor = latestLogDate
  while (dateSet.has(cursor)) {
    streak += 1
    cursor = addDays(new Date(`${cursor}T00:00:00`), -1).toISOString().slice(0, 10)
  }
  return streak
}

function applyProjectStreak(project: Project, logs: BuildLog[]) {
  const currentStreak = calculateProjectStreak(project.id, logs)
  return {
    ...project,
    currentStreak,
    longestStreak: Math.max(project.longestStreak, currentStreak),
  }
}

function applyWorkspaceStreaks(workspace: AppData): AppData {
  return {
    ...workspace,
    projects: workspace.projects.map((project) => applyProjectStreak(project, workspace.logs)),
  }
}

function getUserInitial(user: User) {
  return (user.name.trim()[0] || user.email.trim()[0] || 'S').toUpperCase()
}

function createBlankProject(name: string, type: ProjectType, weeklyAvailableHours = 10): Project {
  return {
    id: uid('project'),
    name,
    description: '',
    type,
    status: 'Planning',
    startDate: isoToday,
    targetLaunchDate: addDays(today, 21).toISOString().slice(0, 10),
    weeklyAvailableHours,
    baselineLockedAt: isoToday,
    teamSize: 1,
    shippedAt: '',
    currentStreak: 0,
    longestStreak: 0,
  }
}

function calculateForecastDate(project: Project, scopeItems: ScopeItem[], logs: BuildLog[]) {
  const shipItems = scopeItems.filter((item) => item.projectId === project.id && item.column === 'ship')
  const remainingShipHours = shipItems
    .filter((item) => item.status !== 'done')
    .reduce((sum, item) => sum + item.estimateHours, 0)
  const completedShipHours = shipItems
    .filter((item) => item.status === 'done')
    .reduce((sum, item) => sum + item.estimateHours, 0)
  const projectLogs = logs.filter((log) => log.projectId === project.id)
  const loggedHours = projectLogs.reduce((sum, log) => sum + log.minutesSpent / 60, 0)
  const activeDays = Math.max(1, daysBetween(project.startDate, isoToday) + 1)
  const activeWeeks = Math.max(activeDays / 7, 1)
  const loggedVelocity = loggedHours / activeWeeks
  const completionVelocity = completedShipHours > 0 ? completedShipHours / activeWeeks : 0
  const velocity =
    completionVelocity > 0
      ? completionVelocity
      : loggedVelocity > 0
        ? loggedVelocity
        : project.weeklyAvailableHours
  const forecastDays = remainingShipHours === 0 ? 0 : Math.ceil((remainingShipHours / Math.max(velocity, 1)) * 7)
  return addDays(today, forecastDays)
}

function mapProjectFromDb(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    type: String(row.type ?? 'MVP/Product') as ProjectType,
    status: String(row.status ?? 'Planning') as ProjectStatus,
    startDate: String(row.start_date ?? isoToday),
    targetLaunchDate: String(row.target_launch_date ?? isoToday),
    weeklyAvailableHours: Number(row.weekly_available_hours ?? 10),
    baselineLockedAt: String(row.baseline_locked_at ?? isoToday),
    teamSize: Number(row.team_size ?? 1),
    shippedAt: row.shipped_at ? String(row.shipped_at).slice(0, 10) : '',
    currentStreak: Number(row.current_streak ?? 0),
    longestStreak: Number(row.longest_streak ?? 0),
  }
}

function mapScopeItemFromDb(row: Record<string, unknown>): ScopeItem {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    column: String(row.column_key ?? 'ship') as ColumnKey,
    rankOrder: Number(row.rank_order ?? 1),
    estimateHours: Number(row.estimate_hours ?? 1),
    confidence: String(row.confidence ?? 'medium') as Confidence,
    status: String(row.status ?? 'not-started') as ItemStatus,
    completedAt: row.completed_at ? String(row.completed_at) : undefined,
    existedAtBaseline: Boolean(row.existed_at_baseline),
    approvedScopeChange: Boolean(row.approved_scope_change),
    createdAt: String(row.created_at ?? isoToday).slice(0, 10),
    addedReason: String(row.added_reason ?? ''),
    movementHistory: Array.isArray(row.movement_history) ? (row.movement_history as ScopeItem['movementHistory']) : [],
  }
}

function mapBuildLogFromDb(row: Record<string, unknown>): BuildLog {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    logDate: String(row.log_date ?? isoToday),
    minutesSpent: Number(row.minutes_spent ?? 0),
    summary: String(row.summary ?? ''),
    blockers: String(row.blockers ?? ''),
    scopeItemId: row.scope_item_id ? String(row.scope_item_id) : '',
    newScopeAdded: Boolean(row.new_scope_added),
    createdAt: String(row.created_at ?? isoToday).slice(0, 10),
  }
}

async function getPrimaryOrganizationId(userId: string) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle()

  if (error) throw error
  if (!data?.organization_id) throw new Error('No organization workspace found for this user.')
  return String(data.organization_id)
}

async function loadRemoteWorkspace(user: AuthUser): Promise<AppData> {
  if (!supabase) return seedData

  const organizationId = await getPrimaryOrganizationId(user.id)
  const [
    { data: profile, error: profileError },
    { data: projects, error: projectsError },
    { data: billing, error: billingError },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('projects').select('*').eq('organization_id', organizationId).order('created_at', { ascending: true }),
    supabase.from('billing_subscriptions').select('*').eq('organization_id', organizationId).maybeSingle(),
  ])

  if (profileError) throw profileError
  if (projectsError) throw projectsError
  if (billingError) throw billingError

  const projectRows = projects ?? []
  const projectIds = projectRows.map((project) => project.id)

  const [{ data: scopeItems, error: scopeError }, { data: logs, error: logsError }] =
    projectIds.length > 0
      ? await Promise.all([
          supabase.from('scope_items').select('*').in('project_id', projectIds).order('rank_order', { ascending: true }),
          supabase.from('build_logs').select('*').in('project_id', projectIds).order('log_date', { ascending: false }),
        ])
      : [{ data: [], error: null }, { data: [], error: null }]

  if (scopeError) throw scopeError
  if (logsError) throw logsError

  const mappedProjects = projectRows.map((project) => mapProjectFromDb(project))

  return {
    user: {
      name: String(profile?.name || user.user_metadata?.name || user.user_metadata?.full_name || user.email || 'ShipCheck user'),
      email: String(profile?.email || user.email || ''),
      builderType: String(profile?.builder_type || 'Solo builder'),
      plan: String(billing?.plan || profile?.plan || 'Free Trial'),
      trialStartedAt: String(profile?.trial_started_at || isoToday).slice(0, 10),
      onboardingForecastSeen: Boolean(profile?.onboarding_forecast_seen),
      notificationPreferences: seedData.user.notificationPreferences,
    },
    billing: {
      status: String(billing?.status || 'trialing'),
      currentPeriodEnd: billing?.current_period_end ? String(billing.current_period_end).slice(0, 10) : '',
      seatLimit: Number(billing?.seat_limit || 1),
      creemCustomerId: String(billing?.creem_customer_id || ''),
      creemSubscriptionId: String(billing?.creem_subscription_id || ''),
    },
    projects: mappedProjects,
    activeProjectId: mappedProjects[0]?.id ?? '',
    scopeItems: mappedProjects.length > 0 ? (scopeItems ?? []).map((item) => mapScopeItemFromDb(item)) : [],
    logs: mappedProjects.length > 0 ? (logs ?? []).map((log) => mapBuildLogFromDb(log)) : [],
    onboarded: mappedProjects.length > 0,
  }
}

async function saveRemoteWorkspace(data: AppData, userId: string) {
  if (!supabase || data.projects.length === 0) return

  const organizationId = await getPrimaryOrganizationId(userId)
  const updatedAt = new Date().toISOString()

  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      name: data.user.name,
      builder_type: data.user.builderType,
      // plan is owned by the Creem webhook (service role); never write it from the browser.
      onboarding_forecast_seen: data.user.onboardingForecastSeen,
      updated_at: updatedAt,
    })
    .eq('id', userId)
  if (profileError) throw profileError

  const projectRows = data.projects.map((project) => ({
    id: project.id,
    organization_id: organizationId,
    owner_id: userId,
    name: project.name,
    description: project.description,
    type: project.type,
    status: project.status,
    start_date: project.startDate,
    target_launch_date: project.targetLaunchDate,
    weekly_available_hours: project.weeklyAvailableHours,
    baseline_locked_at: project.baselineLockedAt,
    team_size: project.teamSize,
    shipped_at: project.shippedAt || null,
    current_streak: project.currentStreak,
    longest_streak: project.longestStreak,
    updated_at: updatedAt,
  }))

  const { error: projectError } = await supabase.from('projects').upsert(projectRows)
  if (projectError) throw projectError

  const { error: memberError } = await supabase.from('project_members').upsert(
    data.projects.map((project) => ({
      project_id: project.id,
      user_id: userId,
      role: 'owner',
    })),
    { onConflict: 'project_id,user_id' },
  )
  if (memberError) throw memberError

  if (data.scopeItems.length > 0) {
    const { error } = await supabase.from('scope_items').upsert(
      data.scopeItems.map((item) => ({
        id: item.id,
        project_id: item.projectId,
        title: item.title,
        description: item.description,
        column_key: item.column,
        rank_order: item.rankOrder,
        estimate_hours: item.estimateHours,
        confidence: item.confidence,
        status: item.status,
        existed_at_baseline: item.existedAtBaseline,
        approved_scope_change: item.approvedScopeChange,
        added_reason: item.addedReason,
        completed_at: item.completedAt ?? null,
        movement_history: item.movementHistory,
        updated_at: updatedAt,
      })),
    )
    if (error) throw error
  }

  if (data.logs.length > 0) {
    const { error } = await supabase.from('build_logs').upsert(
      data.logs.map((log) => ({
        id: log.id,
        project_id: log.projectId,
        user_id: userId,
        log_date: log.logDate,
        minutes_spent: log.minutesSpent,
        summary: log.summary,
        blockers: log.blockers,
        scope_item_id: log.scopeItemId || null,
        new_scope_added: log.newScopeAdded,
        updated_at: updatedAt,
      })),
    )
    if (error) throw error
  }
}

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-page">
          <div className="error-card">
            <AlertTriangle size={28} />
            <h1>ShipCheck hit a snag.</h1>
            <p>Reload the app to restore the workspace.</p>
            <button className="button primary" type="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}

function App() {
  const auth = useAuth()
  const [data, setData] = useState<AppData>(() => loadData())
  const [dataError, setDataError] = useState<string | null>(() => localStorage.getItem(loadErrorKey))
  const [remoteHydrated, setRemoteHydrated] = useState(!auth.configured)
  const [view, setView] = useState<ViewKey>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [quickLogSheetOpen, setQuickLogSheetOpen] = useState(false)
  const [creepDismissedUntilByProject, setCreepDismissedUntilByProject] = useState<Record<string, number>>(() => {
    const dismissals: Record<string, number> = {}
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key?.startsWith('shipcheck.scope-creep.dismissed-until.')) continue
      const projectId = key.replace('shipcheck.scope-creep.dismissed-until.', '')
      const until = Number(localStorage.getItem(key) || 0)
      if (projectId && Number.isFinite(until)) dismissals[projectId] = until
    }
    return dismissals
  })
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [dismissedTrialBanner, setDismissedTrialBanner] = useState(() => sessionStorage.getItem(trialBannerDismissedKey) === 'true')
  const [upgradeModalReason, setUpgradeModalReason] = useState('')
  const [logSaved, setLogSaved] = useState(false)
  const [forecastMovement, setForecastMovement] = useState<ForecastMovement | null>(null)
  const [forecastPulsing, setForecastPulsing] = useState(false)
  const [streakCelebration, setStreakCelebration] = useState(0)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [isBooting, setIsBooting] = useState(true)
  const [currentPath, setCurrentPath] = useState(window.location.pathname)
  const [authNotice, setAuthNotice] = useState(() => {
    const notice = sessionStorage.getItem(authNoticeKey) ?? ''
    sessionStorage.removeItem(authNoticeKey)
    return notice
  })

  useEffect(() => {
    const handlePopState = () => setCurrentPath(window.location.pathname)
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigateTo = (path: string) => {
    window.history.pushState({}, '', path)
    setCurrentPath(path)
  }

  const navigateToView = (nextView: ViewKey) => {
    setView(nextView)
    const nextPath = appViewPathMap[nextView]
    if (nextPath) navigateTo(nextPath)
    setSidebarOpen(false)
    setQuickLogSheetOpen(false)
  }

  const navigateToLoginWithNotice = (message: string) => {
    sessionStorage.setItem(authNoticeKey, message)
    setAuthNotice(message)
    window.history.replaceState({}, '', '/login')
    setCurrentPath('/login')
  }

  const legalPage: LegalPageKind | null = currentPath === '/privacy' ? 'privacy' : currentPath === '/terms' ? 'terms' : null
  const appEntryPath = data.onboarded ? '/app/dashboard' : '/app/onboarding'

  useEffect(() => {
    if (auth.isPasswordRecovery) return

    if (auth.configured && auth.user && !auth.isPasswordRecovery && (currentPath === '/login' || currentPath === '/signup')) {
      window.history.replaceState({}, '', appEntryPath)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentPath(appEntryPath)
      setView('dashboard')
    }
  }, [appEntryPath, auth.configured, auth.isPasswordRecovery, auth.user, currentPath])

  useEffect(() => {
    if (currentPath === '/dashboard') {
      window.history.replaceState({}, '', '/app/dashboard')
      window.setTimeout(() => setCurrentPath('/app/dashboard'), 0)
      return
    }

    if (auth.user && currentPath === '/app/dashboard' && !data.onboarded) {
      window.history.replaceState({}, '', '/app/onboarding')
      window.setTimeout(() => setCurrentPath('/app/onboarding'), 0)
      return
    }

    const routeView = appRouteViewMap[currentPath]
    if (routeView && routeView !== view) {
      window.setTimeout(() => setView(routeView), 0)
    }
  }, [auth.user, currentPath, data.onboarded, view])

  useEffect(() => {
    if (!auth.configured || auth.initializing) return

    if (auth.isPasswordRecovery && currentPath !== '/reset-password') {
      window.history.replaceState({}, '', '/reset-password')
      window.setTimeout(() => setCurrentPath('/reset-password'), 0)
      return
    }

    if (currentPath === '/reset-password' && (!auth.isPasswordRecovery || !auth.user)) {
      const message = 'Request a new password reset link to change your password.'
      sessionStorage.setItem(authNoticeKey, message)
      window.history.replaceState({}, '', '/login')
      window.setTimeout(() => {
        setAuthNotice(message)
        setCurrentPath('/login')
      }, 0)
    }
  }, [auth.initializing, auth.configured, auth.isPasswordRecovery, auth.user, currentPath])
  const [newProjectDraft, setNewProjectDraft] = useState({
    name: '',
    type: 'MVP/Product' as ProjectType,
    weeklyAvailableHours: 10,
  })
  const [scopeDraft, setScopeDraft] = useState({
    title: '',
    estimateHours: 4,
    column: 'ship' as ColumnKey,
    confidence: 'medium' as Confidence,
    addedReason: '',
  })
  const [logDraft, setLogDraft] = useState({
    logDate: isoToday,
    hours: 1,
    summary: '',
    blockers: '',
    scopeItemId: '',
    newScopeAdded: false,
  })
  const [editingLogId, setEditingLogId] = useState<string | null>(null)
  const [editingLogDraft, setEditingLogDraft] = useState(logDraft)
  const [projectFormError, setProjectFormError] = useState('')
  const [scopeFormError, setScopeFormError] = useState('')
  const [logFormError, setLogFormError] = useState('')
  const [emailReportStatus, setEmailReportStatus] = useState('')
  const [emailReportSending, setEmailReportSending] = useState(false)
  const [billingStatus, setBillingStatus] = useState('')
  const [billingPlanLoading, setBillingPlanLoading] = useState('')
  const signedInUserId = auth.user?.id

  // Back from Creem checkout (/app/pricing?billing=success&plan=X): the webhook may land a few
  // seconds after the redirect, so poll the billing row until the new plan shows up.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('billing') !== 'success' || !supabase || !signedInUserId) return
    const client = supabase
    const expectedPlan = params.get('plan') || ''
    window.history.replaceState({}, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBillingStatus(`Payment received. Activating your ${expectedPlan || 'new'} plan…`)

    let attempts = 0
    let cancelled = false
    let timer = 0
    const check = async () => {
      attempts += 1
      const { data: row } = await client
        .from('billing_subscriptions')
        .select('plan, status, current_period_end, seat_limit, creem_customer_id, creem_subscription_id')
        .limit(1)
        .maybeSingle()
      if (cancelled) return

      const upgraded = row?.plan && row.plan !== 'Free Trial' && (!expectedPlan || row.plan === expectedPlan)
      if (upgraded) {
        setData((current) => ({
          ...current,
          user: { ...current.user, plan: String(row.plan) },
          billing: {
            ...current.billing,
            status: String(row.status || 'active'),
            currentPeriodEnd: row.current_period_end ? String(row.current_period_end).slice(0, 10) : current.billing.currentPeriodEnd,
            seatLimit: Number(row.seat_limit || current.billing.seatLimit),
            creemCustomerId: String(row.creem_customer_id || current.billing.creemCustomerId),
            creemSubscriptionId: String(row.creem_subscription_id || current.billing.creemSubscriptionId),
          },
        }))
        sessionStorage.removeItem(creemCheckoutHandoffKey)
        setBillingStatus(`You're on ${row.plan}. Thanks for upgrading!`)
        return
      }

      if (attempts >= 20) {
        setBillingStatus(
          "Payment received, but your plan hasn't switched yet. Refresh this page in a minute. If it still shows Free Trial, contact support with your Creem receipt.",
        )
        return
      }
      timer = window.setTimeout(check, 3000)
    }
    void check()

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [signedInUserId])

  // Checkout opens in a new tab. When the user comes back to this tab, pick up the new plan.
  useEffect(() => {
    if (!supabase || !signedInUserId) return
    const client = supabase
    const onFocus = async () => {
      const handoff = readCreemCheckoutHandoff()
      if (!handoff?.plan) return
      const { data: row } = await client.from('billing_subscriptions').select('plan, status').limit(1).maybeSingle()
      if (row?.plan !== handoff.plan) return
      setData((current) =>
        current.user.plan === row.plan
          ? current
          : { ...current, user: { ...current.user, plan: String(row.plan) }, billing: { ...current.billing, status: String(row.status || 'active') } },
      )
      sessionStorage.removeItem(creemCheckoutHandoffKey)
      setBillingStatus(`You're on ${row.plan}. Thanks for upgrading!`)
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [signedInUserId])

  useEffect(() => {
    if (auth.configured) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(data))
    } catch {
      window.setTimeout(
        () => setDataError('ShipCheck could not save your latest changes locally. Try again after freeing browser storage.'),
        0,
      )
    }
  }, [auth.configured, data])

  // Supabase hands out a fresh user object whenever it refreshes the session (for example when the
  // browser tab regains focus). Load the workspace once per signed-in user id, not once per object,
  // so switching tabs never flashes the skeleton or reloads the data.
  const latestAuthUserRef = useRef(auth.user)
  useEffect(() => {
    latestAuthUserRef.current = auth.user
  }, [auth.user])
  const loadedWorkspaceUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!auth.configured || auth.isPasswordRecovery) return
    if (!signedInUserId) {
      loadedWorkspaceUserIdRef.current = null
      return
    }
    if (loadedWorkspaceUserIdRef.current === signedInUserId) return

    let cancelled = false
    window.setTimeout(() => {
      if (cancelled) return
      setRemoteHydrated(false)
      setIsBooting(true)
    }, 0)

    window.setTimeout(() => {
      const user = latestAuthUserRef.current
      if (cancelled || !user) return
      loadRemoteWorkspace(user)
      .then((remoteData) => {
        if (cancelled) return
        loadedWorkspaceUserIdRef.current = signedInUserId
        setData(applyWorkspaceStreaks(remoteData))
        setShowOnboarding(!remoteData.onboarded)
        setDataError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setDataError(error instanceof Error ? error.message : 'ShipCheck could not load your workspace data.')
      })
      .finally(() => {
        if (cancelled) return
        setRemoteHydrated(true)
        setIsBooting(false)
      })
    }, 0)

    return () => {
      cancelled = true
    }
  }, [auth.configured, auth.isPasswordRecovery, signedInUserId])

  useEffect(() => {
    if (!auth.configured || !signedInUserId || auth.isPasswordRecovery || !remoteHydrated || !data.onboarded) return

    const timer = window.setTimeout(() => {
      setSaveStatus('saving')
      saveRemoteWorkspace(data, signedInUserId)
        .then(() => {
          setSaveStatus('saved')
          window.setTimeout(() => setSaveStatus('idle'), 1800)
        })
        .catch((error: unknown) => {
          setDataError(error instanceof Error ? error.message : 'ShipCheck could not save your workspace data.')
          setSaveStatus('error')
        })
    }, 500)

    return () => window.clearTimeout(timer)
  }, [auth.configured, auth.isPasswordRecovery, signedInUserId, data, remoteHydrated])

  useEffect(() => {
    if (auth.configured) return
    const timer = window.setTimeout(() => setIsBooting(false), 350)
    return () => window.clearTimeout(timer)
  }, [auth.configured])

  useEffect(() => {
    document.title = `ShipCheck - ${view === 'dashboard' ? 'Dashboard' : view === 'logs' ? 'Build Log' : view[0].toUpperCase() + view.slice(1)}`
  }, [view])

  const activeProject = data.projects.find((project) => project.id === data.activeProjectId) ?? data.projects[0] ?? createBlankProject('New project', 'MVP/Product')
  const activeScopeItems = data.scopeItems.filter((item) => item.projectId === activeProject.id)
  const activeLogs = data.logs.filter((log) => log.projectId === activeProject.id)
  const activeProjects = data.projects.filter((project) => project.status !== 'Archived')
  const labels = columnCopy[activeProject.type]

  const metrics = useMemo(() => {
    const shipItems = activeScopeItems.filter((item) => item.column === 'ship')
    const laterItems = activeScopeItems.filter((item) => item.column === 'later')
    const cutItems = activeScopeItems.filter((item) => item.column === 'cut')
    const shipHours = shipItems.reduce((sum, item) => sum + item.estimateHours, 0)
    const remainingShipHours = shipItems
      .filter((item) => item.status !== 'done')
      .reduce((sum, item) => sum + item.estimateHours, 0)
    const completedShipHours = shipItems
      .filter((item) => item.status === 'done')
      .reduce((sum, item) => sum + item.estimateHours, 0)
    const loggedHours = activeLogs.reduce((sum, log) => sum + log.minutesSpent / 60, 0)
    const activeDays = Math.max(1, daysBetween(activeProject.startDate, isoToday) + 1)
    const activeWeeks = Math.max(activeDays / 7, 1)
    const loggedVelocity = loggedHours / activeWeeks
    const completionVelocity = completedShipHours > 0 ? completedShipHours / activeWeeks : 0
    const forecastDate = calculateForecastDate(activeProject, activeScopeItems, activeLogs)
    const driftDays = daysBetween(activeProject.targetLaunchDate, forecastDate.toISOString().slice(0, 10))
    const launchStatus =
      activeProject.status === 'Shipped'
        ? 'Shipped'
        : remainingShipHours === 0
          ? 'Ready'
          : driftDays <= 0
            ? 'On Track'
            : driftDays <= 14
              ? 'At Risk'
              : 'Slipping'
    const addedItems = activeScopeItems.filter((item) => !item.existedAtBaseline)
    const addedHours = addedItems.reduce((sum, item) => sum + item.estimateHours, 0)
    const baselineScopeHours = activeScopeItems
      .filter((item) => item.existedAtBaseline)
      .reduce((sum, item) => sum + item.estimateHours, 0)
    const currentScopeHours = activeScopeItems.reduce((sum, item) => sum + item.estimateHours, 0)
    const scopeGrowthPercent =
      baselineScopeHours > 0 ? Math.round(((currentScopeHours - baselineScopeHours) / baselineScopeHours) * 100) : 0
    const scopeGrowthHours = Math.max(0, currentScopeHours - baselineScopeHours)
    const forecastImpactDays = activeProject.weeklyAvailableHours > 0 ? Math.ceil((scopeGrowthHours / activeProject.weeklyAvailableHours) * 7) : 0
    const weekLogs = activeLogs.filter((log) => daysBetween(log.logDate, isoToday) <= 7)
    const weekHours = weekLogs.reduce((sum, log) => sum + log.minutesSpent / 60, 0)
    const priorWeekLogs = activeLogs.filter((log) => {
      const age = daysBetween(log.logDate, isoToday)
      return age > 7 && age <= 14
    })
    const priorWeekHours = priorWeekLogs.reduce((sum, log) => sum + log.minutesSpent / 60, 0)
    const velocityTrend: ShipMetrics['velocityTrend'] =
      weekHours > priorWeekHours + 1 ? 'up' : weekHours + 1 < priorWeekHours ? 'down' : 'flat'
    const averageDailyHours = loggedHours / activeDays
    const todayHours = activeLogs
      .filter((log) => log.logDate === isoToday)
      .reduce((sum, log) => sum + log.minutesSpent / 60, 0)
    const highEffortShipItems = shipItems
      .filter((item) => item.status !== 'done' && item.estimateHours >= 10)
      .sort((a, b) => b.estimateHours - a.estimateHours)
    const lowConfidenceShipItems = shipItems.filter((item) => item.status !== 'done' && item.confidence === 'low')
    const unestimatedAddedItems = addedItems.filter((item) => item.estimateHours <= 0)
    const forecastConfidence: ShipMetrics['forecastConfidence'] =
      activeLogs.length >= 5 && lowConfidenceShipItems.length === 0
        ? 'High'
        : activeLogs.length >= 2 && lowConfidenceShipItems.length <= 1
          ? 'Medium'
          : 'Low'
    const completedThisWeekItems = shipItems.filter(
      (item) => item.status === 'done' && item.completedAt && daysBetween(item.completedAt, isoToday) <= 7,
    )
    const stalled = activeProject.status === 'Building' && weekLogs.length === 0 && remainingShipHours > 0
    const insufficientData = activeLogs.length < 2 || shipItems.length === 0

    return {
      shipItems,
      laterItems,
      cutItems,
      shipHours,
      remainingShipHours,
      completedShipHours,
      loggedHours,
      loggedVelocity,
      completionVelocity,
      forecastDate,
      forecastConfidence,
      driftDays,
      launchStatus,
      addedItems,
      addedHours,
      baselineScopeHours,
      currentScopeHours,
      scopeGrowthPercent,
      forecastImpactDays,
      weekHours,
      todayHours,
      averageDailyHours,
      velocityTrend,
      highEffortShipItems,
      lowConfidenceShipItems,
      unestimatedAddedItems,
      completedThisWeekItems,
      stalled,
      insufficientData,
    }
  }, [activeLogs, activeProject, activeScopeItems])

  const trialDaysLeft = getTrialDaysLeft(data.user.trialStartedAt)
  const trialExpiryDate = getTrialExpiryDate(data.user.trialStartedAt)
  const showTrialUpgradeBanner = isFreeTrial(data.user.plan) && trialDaysLeft <= 5 && !dismissedTrialBanner
  const scopeGrowthHours = Math.max(0, metrics.currentScopeHours - metrics.baselineScopeHours)
  const creepDismissedUntil = creepDismissedUntilByProject[activeProject.id] ?? 0
  const showScopeCreepBanner = scopeGrowthHours > 0 && currentTime > creepDismissedUntil
  const scopeCreepTone = metrics.scopeGrowthPercent > 0 && metrics.scopeGrowthPercent < 10 ? 'warning' : 'danger'

  const dismissTrialUpgradeBanner = () => {
    sessionStorage.setItem(trialBannerDismissedKey, 'true')
    setDismissedTrialBanner(true)
  }

  const dismissScopeCreepBanner = () => {
    const dismissedUntil = Date.now() + creepDismissMs
    localStorage.setItem(getCreepDismissKey(activeProject.id), String(dismissedUntil))
    setCurrentTime(Date.now())
    setCreepDismissedUntilByProject((current) => ({ ...current, [activeProject.id]: dismissedUntil }))
  }

  const setProject = (project: Partial<Project>) => {
    setData((current) => ({
      ...current,
      projects: current.projects.map((currentProject) =>
        currentProject.id === activeProject.id ? { ...currentProject, ...project } : currentProject,
      ),
    }))
  }

  const createProject = () => {
    if (!newProjectDraft.name.trim()) {
      setProjectFormError('Add a project name before creating this workspace.')
      return
    }
    if (isFreeTrial(data.user.plan) && activeProjects.length >= 1) {
      setUpgradeModalReason('Free Trial includes 1 active project. Upgrade to Solo or a team plan to create more launch workspaces.')
      return
    }
    const project = createBlankProject(newProjectDraft.name.trim(), newProjectDraft.type, newProjectDraft.weeklyAvailableHours)
    setData((current) => ({
      ...current,
      projects: [...current.projects, project],
      activeProjectId: project.id,
    }))
    setNewProjectDraft({ name: '', type: 'MVP/Product', weeklyAvailableHours: 10 })
    setProjectFormError('')
    navigateToView('dashboard')
  }

  const setActiveProjectId = (projectId: string) => {
    setData((current) => ({ ...current, activeProjectId: projectId }))
    navigateToView('dashboard')
  }

  const addScopeItem = () => {
    if (!scopeDraft.title.trim()) {
      setScopeFormError('Add a scope item title before saving it to the board.')
      return
    }

    const item: ScopeItem = {
      id: uid('scope'),
      projectId: activeProject.id,
      title: scopeDraft.title.trim(),
      description: '',
      column: scopeDraft.column,
      rankOrder: activeScopeItems.filter((item) => item.column === scopeDraft.column).length + 1,
      estimateHours: Number(scopeDraft.estimateHours) || 1,
      confidence: scopeDraft.confidence,
      status: 'not-started',
      existedAtBaseline: false,
      approvedScopeChange: false,
      createdAt: isoToday,
      addedReason: scopeDraft.addedReason.trim() || 'Added after project start',
      movementHistory: [],
    }

    setData((current) => ({ ...current, scopeItems: [...current.scopeItems, item] }))
    setScopeDraft({ title: '', estimateHours: 4, column: 'ship', confidence: 'medium', addedReason: '' })
    setScopeFormError('')
  }

  const updateScopeItem = (id: string, patch: Partial<ScopeItem>) => {
    if (patch.status) {
      setForecastPulsing(true)
      window.setTimeout(() => setForecastPulsing(false), 300)
    }

    setData((current) => ({
      ...current,
      scopeItems: current.scopeItems.map((item) => {
        if (item.id !== id) return item
        const moved = patch.column && patch.column !== item.column
        const completed = patch.status === 'done' && item.status !== 'done'
        return {
          ...item,
          ...patch,
          rankOrder: moved
            ? current.scopeItems.filter((candidate) => candidate.projectId === item.projectId && candidate.column === patch.column).length + 1
            : patch.rankOrder ?? item.rankOrder,
          completedAt: completed ? isoToday : patch.status && patch.status !== 'done' ? undefined : item.completedAt,
          movementHistory: moved
            ? [...item.movementHistory, { from: item.column, to: patch.column as ColumnKey, changedAt: isoToday }]
            : item.movementHistory,
        }
      }),
    }))
  }

  const deleteScopeItem = (id: string) => {
    if (auth.configured && auth.user && supabase) {
      void supabase.from('scope_items').delete().eq('id', id)
    }

    setData((current) => ({
      ...current,
      scopeItems: current.scopeItems.filter((item) => item.id !== id),
      logs: current.logs.map((log) => (log.scopeItemId === id ? { ...log, scopeItemId: '' } : log)),
    }))
  }

  const addBuildLog = () => {
    if (!logDraft.summary.trim()) {
      setLogFormError('Add a short summary so ShipCheck can update the project forecast.')
      return
    }
    const forecastBefore = calculateForecastDate(activeProject, activeScopeItems, activeLogs)

    const log: BuildLog = {
      id: uid('log'),
      projectId: activeProject.id,
      logDate: logDraft.logDate,
      minutesSpent: Math.max(15, Math.round(Number(logDraft.hours || 0) * 60)),
      summary: logDraft.summary.trim(),
      blockers: logDraft.blockers.trim(),
      scopeItemId: logDraft.scopeItemId,
      newScopeAdded: logDraft.newScopeAdded,
      createdAt: isoToday,
    }

    const forecastAfter = calculateForecastDate(activeProject, activeScopeItems, [log, ...activeLogs])
    const movementDays = daysBetween(forecastBefore.toISOString().slice(0, 10), forecastAfter.toISOString().slice(0, 10))
    if (movementDays < 0) {
      setForecastMovement({ direction: 'improved', days: Math.abs(movementDays) })
    } else if (movementDays > 0) {
      setForecastMovement({ direction: 'worsened', days: movementDays })
    } else {
      setForecastMovement(null)
    }

    const nextActiveProject = applyProjectStreak(activeProject, [log, ...activeLogs])
    if ([7, 30, 100].includes(nextActiveProject.currentStreak) && nextActiveProject.currentStreak !== activeProject.currentStreak) {
      setStreakCelebration(nextActiveProject.currentStreak)
      window.setTimeout(() => setStreakCelebration(0), 1500)
    }

    setData((current) => {
      const nextLogs = [log, ...current.logs]
      const nextProjects = current.projects.map((project) => (project.id === activeProject.id ? applyProjectStreak(project, nextLogs) : project))
      return { ...current, projects: nextProjects, logs: nextLogs }
    })
    setLogDraft({ logDate: isoToday, hours: 1, summary: '', blockers: '', scopeItemId: '', newScopeAdded: false })
    setLogFormError('')
    setLogSaved(true)
    window.setTimeout(() => setLogSaved(false), 1500)
    window.setTimeout(() => setForecastMovement(null), 4000)
  }

  const deleteBuildLog = (id: string) => {
    if (auth.configured && auth.user && supabase) {
      void supabase.from('build_logs').delete().eq('id', id)
    }

    setData((current) => {
      const removedLog = current.logs.find((log) => log.id === id)
      const nextLogs = current.logs.filter((log) => log.id !== id)
      const nextProjects = removedLog
        ? current.projects.map((project) => (project.id === removedLog.projectId ? applyProjectStreak(project, nextLogs) : project))
        : current.projects
      return { ...current, projects: nextProjects, logs: nextLogs }
    })
  }

  const startEditBuildLog = (log: BuildLog) => {
    setEditingLogId(log.id)
    setEditingLogDraft({
      logDate: log.logDate,
      hours: Number((log.minutesSpent / 60).toFixed(2)),
      summary: log.summary,
      blockers: log.blockers,
      scopeItemId: log.scopeItemId,
      newScopeAdded: log.newScopeAdded,
    })
  }

  const saveEditedBuildLog = () => {
    if (!editingLogId || !editingLogDraft.summary.trim()) return
    setData((current) => {
      const existingLog = current.logs.find((log) => log.id === editingLogId)
      const nextLogs = current.logs.map((log) =>
        log.id === editingLogId
          ? {
              ...log,
              logDate: editingLogDraft.logDate,
              minutesSpent: Math.max(15, Math.round(Number(editingLogDraft.hours || 0) * 60)),
              summary: editingLogDraft.summary.trim(),
              blockers: editingLogDraft.blockers.trim(),
              scopeItemId: editingLogDraft.scopeItemId,
              newScopeAdded: editingLogDraft.newScopeAdded,
            }
          : log,
      )
      const nextProjects = existingLog
        ? current.projects.map((project) => (project.id === existingLog.projectId ? applyProjectStreak(project, nextLogs) : project))
        : current.projects
      return { ...current, projects: nextProjects, logs: nextLogs }
    })
    setEditingLogId(null)
  }

  const deleteProject = () => {
    if (data.projects.length <= 1) return
    const confirmed = window.confirm(`Delete "${activeProject.name}" and all of its scope items and logs?`)
    if (!confirmed) return
    const nextProject = data.projects.find((project) => project.id !== activeProject.id)
    if (!nextProject) return
    if (auth.configured && auth.user && supabase) {
      void supabase.from('projects').delete().eq('id', activeProject.id)
    }

    setData((current) => ({
      ...current,
      projects: current.projects.filter((project) => project.id !== activeProject.id),
      scopeItems: current.scopeItems.filter((item) => item.projectId !== activeProject.id),
      logs: current.logs.filter((log) => log.projectId !== activeProject.id),
      activeProjectId: nextProject.id,
    }))
    navigateToView('dashboard')
  }

  const exportProject = () => {
    const payload = {
      project: activeProject,
      scopeItems: activeScopeItems,
      logs: activeLogs,
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-shipcheck-export.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const sendReportEmail = async () => {
    if (!auth.configured || !auth.session) {
      setEmailReportStatus('Sign in before sending a report email.')
      return
    }

    setEmailReportSending(true)
    setEmailReportStatus('')

    try {
      const response = await fetch('/api/send-weekly-report', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ projectId: activeProject.id }),
      })
      const result = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) throw new Error(result.error || 'ShipCheck could not send this report email.')
      setEmailReportStatus(`Report sent to ${data.user.email}.`)
    } catch (error) {
      setEmailReportStatus(error instanceof Error ? error.message : 'ShipCheck could not send this report email.')
    } finally {
      setEmailReportSending(false)
    }
  }

  const startBillingCheckout = async (planName: string) => {
    if (planName === data.user.plan) return

    if (planName === 'Free Trial') {
      setBillingStatus('Free Trial is already available for new workspaces.')
      return
    }

    if (planName === 'Enterprise') {
      setBillingStatus('Enterprise is custom priced. Add a contact form before enabling self-serve checkout.')
      return
    }

    if (!auth.configured || !auth.session) {
      setBillingStatus('Sign in before starting checkout.')
      return
    }

    const checkoutTab = window.open('', '_blank')
    if (checkoutTab) {
      checkoutTab.document.title = 'Opening Creem checkout'
      checkoutTab.document.body.innerHTML = '<p style="font-family: Inter, system-ui, sans-serif; padding: 24px;">Opening secure Creem checkout...</p>'
    }

    setBillingPlanLoading(planName)
    setBillingStatus('')

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 12000)

    try {
      const response = await fetch('/api/create-creem-checkout', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${auth.session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ plan: planName }),
      })
      const result = (await response.json().catch(() => ({}))) as { checkoutUrl?: string; checkoutId?: string; checkoutHost?: string; error?: string }
      if (!response.ok || !result.checkoutUrl) throw new Error(result.error || 'ShipCheck could not start Creem checkout.')
      sessionStorage.setItem(
        creemCheckoutHandoffKey,
        JSON.stringify({
          plan: planName,
          checkoutUrl: result.checkoutUrl,
          checkoutId: result.checkoutId || '',
          checkoutHost: result.checkoutHost || '',
        }),
      )
      if (checkoutTab) {
        checkoutTab.location.href = result.checkoutUrl
        setBillingStatus('Creem checkout opened in a new tab. If it does not load, return here and try again or copy the checkout link.')
      } else {
        setBillingStatus('Creem checkout was created, but your browser blocked the new tab. Open the checkout handoff to retry or copy the link.')
        navigateToView('checkoutRedirect')
      }
    } catch (error) {
      checkoutTab?.close()
      if (error instanceof DOMException && error.name === 'AbortError') {
        setBillingStatus('Checkout is taking too long. Try again or contact support.')
      } else {
        setBillingStatus(error instanceof Error ? error.message : 'ShipCheck could not start Creem checkout.')
      }
    } finally {
      window.clearTimeout(timeoutId)
      setBillingPlanLoading('')
    }
  }

  const manageBilling = () => {
    setBillingStatus('Creem billing management is not connected yet. Choose a plan here or contact support for subscription changes.')
    navigateToView('pricing')
  }

  const markProjectShipped = () => {
    setProject({ status: 'Shipped', shippedAt: isoToday })
    navigateToView('shipped')
  }

  const resetDemo = () => {
    setData(seedData)
    localStorage.removeItem(storageKey)
    localStorage.removeItem(loadErrorKey)
    setDataError(null)
  }

  const handleLogout = async () => {
    setSidebarOpen(false)
    setQuickLogSheetOpen(false)
    if (auth.configured) {
      await auth.signOut()
      navigateTo('/')
      return
    }
    setShowOnboarding(false)
    navigateTo('/')
  }

  const completeOnboarding = (project: Project, initialItems: ScopeItem[], builderType: string) => {
    setData((current) => ({
      ...current,
      user: { ...current.user, builderType, onboardingForecastSeen: true },
      projects: [...current.projects, project],
      activeProjectId: project.id,
      scopeItems: [...current.scopeItems, ...initialItems],
      onboarded: true,
    }))
    setShowOnboarding(false)
    setView('dashboard')
    navigateTo('/app/dashboard')
    if (auth.configured && auth.user && supabase) {
      supabase
        .from('profiles')
        .update({ onboarding_forecast_seen: true, updated_at: new Date().toISOString() })
        .eq('id', auth.user.id)
        .then(({ error }) => {
          if (error) setDataError(error.message)
        })
    }
  }

  const dismissOnboardingForecast = () => {
    setData((current) => ({
      ...current,
      user: { ...current.user, onboardingForecastSeen: true },
    }))
    if (auth.configured && auth.user && supabase) {
      supabase
        .from('profiles')
        .update({ onboarding_forecast_seen: true, updated_at: new Date().toISOString() })
        .eq('id', auth.user.id)
        .then(({ error }) => {
          if (error) setDataError(error.message)
        })
    }
  }

  if (auth.configured && auth.initializing) {
    return <AppSkeleton />
  }

  if (legalPage) {
    return <LegalPage loggedIn={Boolean(auth.user)} onNavigate={navigateTo} page={legalPage} />
  }

  if (currentPath === '/reset-password' && auth.isPasswordRecovery && auth.user) {
    return (
      <ResetPasswordView
        onCancel={async () => {
          auth.clearPasswordRecovery()
          await auth.signOut()
          navigateToLoginWithNotice('Log in or request a new password reset link.')
        }}
        onComplete={async () => {
          auth.clearPasswordRecovery()
          await auth.signOut()
          navigateToLoginWithNotice('Password updated. Log in with your new password.')
        }}
        onUpdatePassword={auth.updatePassword}
      />
    )
  }

  if (currentPath === '/') {
    return (
      <LandingPage 
        onNavigate={navigateTo} 
        billingStatus={billingStatus} 
        billingPlanLoading={billingPlanLoading}
        isLoggedIn={Boolean(auth.user)}
        dashboardPath={auth.user ? appEntryPath : '/signup'}
      />
    )
  }

  // Show AuthView for login/signup paths, or if auth is configured but not logged in
  if (!auth.user && (auth.configured || currentPath === '/login' || currentPath === '/signup')) {
    if (!auth.configured) {
      return (
        <AuthView
          initialMode={currentPath === '/signup' ? 'signup' : 'signin'}
          authError="Supabase not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your environment variables."
          authLoading={false}
          notice={currentPath === '/login' ? authNotice : ''}
          onNavigate={navigateTo}
          onResetPassword={async () => {}}
          onSignIn={async () => false}
          onSignUp={async () => 'error' as const}
        />
      )
    }

    return (
      <AuthView
        initialMode={currentPath === '/signup' ? 'signup' : 'signin'}
        authError={auth.authError}
        authLoading={auth.authLoading}
        notice={currentPath === '/login' ? authNotice : ''}
        onNavigate={navigateTo}
        onGoogle={auth.signInWithGoogle}
        onResetPassword={auth.resetPassword}
        onSignIn={auth.signIn}
        onSignUp={auth.signUp}
      />
    )
  }

  if (auth.configured && !remoteHydrated) {
    return <AppSkeleton />
  }

  if (showOnboarding || !data.onboarded || currentPath === '/app/onboarding') {
    return <OnboardingView onboardingForecastSeen={data.user.onboardingForecastSeen} onComplete={completeOnboarding} onLogout={handleLogout} />
  }

  if (isBooting) {
    return <AppSkeleton />
  }

  if (!data.user.onboardingForecastSeen) {
    return (
      <OnboardingForecastReveal
        availableHoursPerWeek={activeProject.weeklyAvailableHours}
        daysUntilTarget={getDaysUntil(activeProject.targetLaunchDate)}
        forecastDate={metrics.forecastDate}
        launchStatus={metrics.launchStatus}
        onContinue={dismissOnboardingForecast}
        totalScopeHours={metrics.shipHours}
      />
    )
  }

  return (
    <div className={`shell ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
      <Sidebar
        userName={data.user.name || data.user.email}
        userEmail={data.user.email}
        userInitial={getUserInitial(data.user)}
        planLabel={
          showsUpgradePrompt(data.user.plan)
            ? isFreeTrial(data.user.plan)
              ? trialDaysLeft <= 0
                ? 'Free trial ended'
                : `Free trial · ${trialDaysLeft} days left`
              : 'Solo plan'
            : null
        }
        projects={activeProjects}
        activeProjectId={activeProject.id}
        view={view}
        collapsed={sidebarCollapsed}
        open={sidebarOpen}
        onToggleCollapsed={() => setSidebarCollapsed(!sidebarCollapsed)}
        onClose={() => setSidebarOpen(false)}
        onSelectProject={setActiveProjectId}
        onNavigate={navigateToView}
        onLogout={handleLogout}
      />
      {sidebarOpen && <button className="shell-scrim" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}

      <main className="shell-main">
        <Topbar
          view={view}
          projectName={activeProject.name}
          status={metrics.launchStatus}
          saveStatus={saveStatus}
          onOpenMenu={() => setSidebarOpen(true)}
          onNavigate={navigateToView}
        />

        <div className="shell-content">
        {dataError && (
          <InlineError
            message={dataError}
            actionLabel="Try again"
            onAction={() => {
              localStorage.removeItem(loadErrorKey)
              setDataError(null)
            }}
          />
        )}
        <StreakCelebration streak={streakCelebration} />

        {view === 'dashboard' && (
          <OverviewView
            project={activeProject}
            hasProjects={activeProjects.length > 0}
            logs={activeLogs}
            metrics={metrics}
            setView={navigateToView}
            showScopeCreepBanner={showScopeCreepBanner}
            dismissCreepBanner={dismissScopeCreepBanner}
            showTrialUpgradeBanner={showTrialUpgradeBanner}
            trialDaysLeft={trialDaysLeft}
            dismissTrialUpgradeBanner={dismissTrialUpgradeBanner}
            forecastPulsing={forecastPulsing}
          />
        )}

        {view === 'projects' && (
          <ProjectsView
            projects={activeProjects}
            activeProjectId={activeProject.id}
            scopeItems={data.scopeItems}
            logs={data.logs}
            setActiveProjectId={setActiveProjectId}
            newProjectDraft={newProjectDraft}
            setNewProjectDraft={setNewProjectDraft}
            createProject={createProject}
            projectFormError={projectFormError}
            clearProjectFormError={() => setProjectFormError('')}
          />
        )}

        {view === 'scope' && (
          <ScopeView
            items={activeScopeItems}
            labels={labels}
            draft={scopeDraft}
            setDraft={(draft) => {
              setScopeDraft(draft)
              setScopeFormError('')
            }}
            addItem={addScopeItem}
            formError={scopeFormError}
            updateItem={updateScopeItem}
            deleteItem={deleteScopeItem}
            metrics={metrics}
            showScopeCreepBanner={showScopeCreepBanner}
            scopeCreepTone={scopeCreepTone}
            dismissCreepBanner={dismissScopeCreepBanner}
          />
        )}

        {view === 'logs' && (
          <LogsView
            project={activeProject}
            logs={activeLogs}
            items={activeScopeItems}
            draft={logDraft}
            setDraft={(draft) => {
              setLogDraft(draft)
              setLogFormError('')
            }}
            addLog={addBuildLog}
            formError={logFormError}
            deleteLog={deleteBuildLog}
            updateItem={updateScopeItem}
            logSaved={logSaved}
            forecastMovement={forecastMovement}
            editingLogId={editingLogId}
            editingDraft={editingLogDraft}
            setEditingDraft={setEditingLogDraft}
            startEdit={startEditBuildLog}
            saveEdit={saveEditedBuildLog}
            cancelEdit={() => setEditingLogId(null)}
          />
        )}

        {view === 'reports' && (
          <ReportsView
            project={activeProject}
            metrics={metrics}
            setView={navigateToView}
            emailReportStatus={emailReportStatus}
            emailReportSending={emailReportSending}
            sendReportEmail={sendReportEmail}
            plan={data.user.plan}
          />
        )}

        {view === 'shipped' && (
          <ShippedMoment
            project={activeProject}
            metrics={metrics}
            logCount={activeLogs.length}
            setView={navigateToView}
            startNewProject={() => {
              navigateToView('projects')
            }}
          />
        )}

        {view === 'pricing' && (
          <PricingView
            activePlan={data.user.plan}
            billingStatus={billingStatus}
            billingPlanLoading={billingPlanLoading}
            startCheckout={startBillingCheckout}
            onNavigate={navigateTo}
          />
        )}

        {view === 'checkoutRedirect' && <CheckoutRedirectView setView={navigateToView} />}

        {view === 'settings' && (
          <SettingsView
            data={data}
            project={activeProject}
            setData={setData}
            setProject={setProject}
            deleteProject={deleteProject}
            exportProject={exportProject}
            startOnboarding={() => setShowOnboarding(true)}
            markProjectShipped={markProjectShipped}
            resetDemo={resetDemo}
            billing={data.billing}
            trialDaysLeft={trialDaysLeft}
            trialExpiryDate={trialExpiryDate}
            setView={navigateToView}
            onNavigate={navigateTo}
            manageBilling={manageBilling}
            handleLogout={handleLogout}
          />
        )}
        </div>
      </main>

      {upgradeModalReason && (
        <UpgradeModal
          activePlan={data.user.plan}
          billingPlanLoading={billingPlanLoading}
          onClose={() => setUpgradeModalReason('')}
          reason={upgradeModalReason}
          startCheckout={startBillingCheckout}
        />
      )}

      <button
        className="shell-fab"
        type="button"
        aria-label="Log work"
        onClick={() => {
          navigateToView('logs')
          setQuickLogSheetOpen(true)
        }}
      >
        <Plus size={24} />
      </button>

      {quickLogSheetOpen && (
        <QuickLogSheet
          draft={logDraft}
          setDraft={(draft) => {
            setLogDraft(draft)
            setLogFormError('')
          }}
          items={activeScopeItems}
          formError={logFormError}
          logSaved={logSaved}
          forecastMovement={forecastMovement}
          addLog={addBuildLog}
          onClose={() => setQuickLogSheetOpen(false)}
        />
      )}

      <MobileNav view={view} onNavigate={navigateToView} />
    </div>
  )
}


function LegalPage({
  page,
  loggedIn,
  onNavigate,
}: {
  page: LegalPageKind
  loggedIn: boolean
  onNavigate: (path: string) => void
}) {
  const isPrivacy = page === 'privacy'
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service'
  const sections = isPrivacy
    ? [
        {
          title: 'Information we collect',
          body:
            'ShipCheck may collect account details, project information, scope items, build logs, billing status, and basic usage data needed to operate the product.',
        },
        {
          title: 'How we use information',
          body:
            'We use your information to provide launch forecasts, save your workspace, send account and product emails, process billing, improve reliability, and support your requests.',
        },
        {
          title: 'Cookies and local storage',
          body:
            'ShipCheck may use cookies, browser storage, and similar technologies to keep you signed in, remember dismissals, protect sessions, and improve the app experience.',
        },
        {
          title: 'Third-party services',
          body:
            'ShipCheck uses service providers including Supabase for authentication and data storage, Creem for billing, Resend for email delivery, and Vercel for hosting and deployment.',
        },
        {
          title: 'Data retention',
          body:
            'We keep account and project data while your account is active or as needed for product, legal, billing, and security purposes. You may request deletion before public launch.',
        },
        {
          title: 'Your rights',
          body:
            'You may request access, correction, export, or deletion of your personal data, subject to legal and operational limits that may apply to SaaS services.',
        },
        {
          title: 'Contact',
          body: 'For privacy questions, contact the ShipCheck team at privacy@shipcheck.app.',
        },
      ]
    : [
        {
          title: 'Acceptance of terms',
          body:
            'By creating an account or using ShipCheck, you agree to these terms and to use the product only for lawful project planning and launch accountability purposes.',
        },
        {
          title: 'Accounts and security',
          body:
            'You are responsible for keeping your login credentials secure, using accurate account information, and notifying us if you believe your account has been accessed without permission.',
        },
        {
          title: 'Project data',
          body:
            'You retain responsibility for the project content, scope items, build logs, and team information you add to ShipCheck. Do not upload data you are not allowed to store or process.',
        },
        {
          title: 'Billing',
          body:
            'Paid plans are processed through Creem. Prices, plan limits, billing intervals, and renewal terms will be shown before checkout and may be updated before public launch.',
        },
        {
          title: 'Acceptable use',
          body:
            'Do not misuse ShipCheck, interfere with the service, attempt unauthorized access, upload malicious content, or use the product to violate laws or third-party rights.',
        },
        {
          title: 'Availability and beta status',
          body:
            'ShipCheck is still pre-launch software. Features may change, availability may vary, and placeholder legal terms will be reviewed before public launch.',
        },
        {
          title: 'Limitations',
          body:
            'ShipCheck provides planning and forecasting tools, not guarantees of launch dates, revenue, delivery outcomes, or business success.',
        },
        {
          title: 'Contact',
          body: 'For terms or account questions, contact the ShipCheck team at support@shipcheck.app.',
        },
      ]

  return (
    <main className="legal-page">
      <nav className="legal-nav">
        <button className="brand legal-brand" type="button" onClick={() => onNavigate(loggedIn ? '/app/dashboard' : '/')}>
          <span className="brand-mark" aria-hidden="true">
            <Check size={18} strokeWidth={3} />
          </span>
          <strong>ShipCheck</strong>
        </button>
        <div>
          {loggedIn ? (
            <button className="button secondary" type="button" onClick={() => onNavigate('/app/dashboard')}>
              Back to app
            </button>
          ) : (
            <>
              <button className="button secondary" type="button" onClick={() => onNavigate('/login')}>
                Log in
              </button>
              <button className="button primary" type="button" onClick={() => onNavigate('/signup')}>
                Sign up
              </button>
            </>
          )}
        </div>
      </nav>

      <article className="legal-document">
        <span className="eyebrow">Trust and legal</span>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: July 1, 2026. This policy will be updated before public launch.</p>
        {sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </article>
    </main>
  )
}


function Skeleton({
  width = '100%',
  height = 16,
  borderRadius = 'var(--radius-md)',
  className = '',
}: {
  width?: number | string
  height?: number | string
  borderRadius?: number | string
  className?: string
}) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
        borderRadius: typeof borderRadius === 'number' ? `${borderRadius}px` : borderRadius,
      }}
    />
  )
}

function ForecastPanelSkeleton() {
  return (
    <section className="forecast-skeleton" aria-label="Loading launch forecast">
      <Skeleton width={140} height={14} borderRadius={999} />
      <Skeleton width="min(360px, 80%)" height={44} />
      <Skeleton width={88} height={28} borderRadius={999} />
      <Skeleton height={12} borderRadius={999} />
      <div className="forecast-skeleton-stats">
        <Skeleton height={74} />
        <Skeleton height={74} />
        <Skeleton height={74} />
      </div>
    </section>
  )
}

function ProjectCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="project-card-grid" aria-label="Loading project cards">
      {Array.from({ length: count }).map((_, index) => (
        <article className="project-card skeleton-card" key={index}>
          <div className="project-card-head">
            <Skeleton width="58%" height={18} />
            <Skeleton width={74} height={24} borderRadius={999} />
          </div>
          <Skeleton width={96} height={22} borderRadius={999} />
          <Skeleton width="72%" height={14} />
          <Skeleton height={10} borderRadius={999} />
          <Skeleton width="86%" height={12} />
        </article>
      ))}
    </div>
  )
}

function ScopeBoardSkeleton() {
  return (
    <div className="board skeleton-board" aria-label="Loading scope board">
      {['Ship', 'Later', 'Cut'].map((column) => (
        <section className="board-column skeleton-column" key={column}>
          <div className="column-header">
            <div>
              <Skeleton width={72} height={20} />
              <Skeleton width={150} height={12} />
            </div>
            <Skeleton width={62} height={24} borderRadius={999} />
          </div>
          <div className="scope-list">
            {[0, 1, 2].map((item) => (
              <article className="scope-card skeleton-card" key={item}>
                <Skeleton width="70%" height={16} />
                <div className="scope-meta">
                  <Skeleton width={50} height={20} borderRadius={999} />
                  <Skeleton width={44} height={20} borderRadius={999} />
                  <Skeleton width={82} height={20} borderRadius={999} />
                </div>
                <Skeleton height={38} />
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function BuildLogListSkeleton() {
  return (
    <section className="log-history" aria-label="Loading build logs">
      <div className="section-header">
        <div>
          <Skeleton width={72} height={12} borderRadius={999} />
          <Skeleton width={210} height={28} />
        </div>
      </div>
      {[0, 1, 2, 3].map((row) => (
        <article className="log-card skeleton-card" key={row}>
          <div>
            <Skeleton width="58%" height={18} />
            <Skeleton width="82%" height={14} />
          </div>
          <Skeleton width={72} height={24} borderRadius={999} />
        </article>
      ))}
    </section>
  )
}

function WeeklyReportSkeleton() {
  return (
    <section className="section-band weekly-report-skeleton" aria-label="Loading weekly report">
      <Skeleton width={160} height={14} borderRadius={999} />
      <Skeleton width="min(420px, 86%)" height={32} />
      <div className="report-grid">
        <Skeleton height={108} />
        <Skeleton height={108} />
        <Skeleton height={108} />
      </div>
      <Skeleton height={180} />
    </section>
  )
}

function AppSkeleton() {
  return (
    <div className="app">
      <aside className="sidebar">
        <Skeleton width={34} height={34} />
        <Skeleton width="90%" height={40} />
        <Skeleton width="86%" height={40} />
        <Skeleton width="82%" height={40} />
      </aside>
      <main className="main">
        <ForecastPanelSkeleton />
        <div className="metrics-grid">
          <Skeleton height={128} />
          <Skeleton height={128} />
          <Skeleton height={128} />
          <Skeleton height={128} />
        </div>
        <ProjectCardsSkeleton />
        <ScopeBoardSkeleton />
        <BuildLogListSkeleton />
        <WeeklyReportSkeleton />
      </main>
    </div>
  )
}


function ShippedMoment({
  project,
  metrics,
  logCount,
  setView,
  startNewProject,
}: {
  project: Project
  metrics: ShipMetrics
  logCount: number
  setView: (view: ViewKey) => void
  startNewProject: () => void
}) {
  const shippedDate = formatDate(project.shippedAt || isoToday)
  const buildDays = Math.max(1, daysBetween(project.startDate, isoToday) + 1)
  const completedItems = metrics.shipItems.filter((item) => item.status === 'done').length
  const driftHours = metrics.addedHours
  const targetDelta = daysBetween(project.targetLaunchDate, isoToday)
  const scopeDriftCopy = driftHours > 0 ? `+${driftHours} hours added after baseline` : 'No scope drift'
  const targetCopy =
    targetDelta === 0
      ? 'Your final launch landed on your original target.'
      : `Your final launch landed ${Math.abs(targetDelta)} day${Math.abs(targetDelta) === 1 ? '' : 's'} ${
          targetDelta < 0 ? 'ahead of' : 'behind'
        } your original target.`
  const story = `You shipped ${project.name} in ${buildDays} day${buildDays === 1 ? '' : 's'}, logging ${metrics.loggedHours.toFixed(
    1,
  )} hours across ${logCount} session${logCount === 1 ? '' : 's'}. ${
    driftHours > 0 ? `Scope grew by ${driftHours} hours after baseline. ` : 'Scope stayed aligned with the baseline. '
  }${targetCopy}`
  const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://shipcheck.app'

  const downloadShareCard = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 630
    const context = canvas.getContext('2d')
    if (!context) return

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#fafaf7'
    context.fillRect(48, 48, 1104, 534)
    context.strokeStyle = '#e7ece9'
    context.lineWidth = 3
    context.strokeRect(48, 48, 1104, 534)
    context.fillStyle = '#0f766e'
    context.beginPath()
    context.roundRect(92, 88, 56, 56, 12)
    context.fill()
    context.strokeStyle = '#ffffff'
    context.lineWidth = 6
    context.beginPath()
    context.moveTo(108, 118)
    context.lineTo(122, 132)
    context.lineTo(144, 104)
    context.stroke()
    context.fillStyle = '#18201f'
    context.font = '700 56px Inter, Arial, sans-serif'
    context.fillText(project.name, 92, 226, 920)
    context.font = '700 34px Inter, Arial, sans-serif'
    context.fillText('Shipped with ShipCheck', 92, 288)
    context.fillStyle = '#3f4a47'
    context.font = '500 28px Inter, Arial, sans-serif'
    context.fillText(`Shipped ${shippedDate}`, 92, 360)
    context.fillText(`${metrics.loggedHours.toFixed(1)} hours logged`, 92, 410)
    context.fillText(scopeDriftCopy, 92, 460)
    context.fillStyle = '#0f766e'
    context.font = '800 28px Inter, Arial, sans-serif'
    context.fillText(shareUrl, 92, 528)

    const link = document.createElement('a')
    link.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-shipcheck-card.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <section className="shipped-screen">
      <div className="shipped-content">
        <svg className="shipped-check" viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="34" />
          <path d="M24 41.5 35.5 53 57 28" />
        </svg>
        <h2>Shipped.</h2>
        <p>{project.name} is done. Here's how it went.</p>

        <div className="shipped-stats">
          <MetricCard icon={CalendarDays} label="Launch date" value={shippedDate} detail="Actual ship date" />
          <MetricCard icon={Clock3} label="Total hours logged" value={`${metrics.loggedHours.toFixed(1)}h`} detail={`${logCount} build sessions`} />
          <MetricCard icon={Target} label="Scope items completed" value={`${completedItems}`} detail={`${metrics.shipItems.length} Ship items tracked`} />
          <MetricCard icon={AlertTriangle} label="Scope drift" value={driftHours > 0 ? `+${driftHours}h` : '0h'} detail={scopeDriftCopy} />
        </div>

        <p className="launch-story">{story}</p>

        <div className="share-card" aria-label="Shareable shipped card">
          <div className="share-card-brand">
            <span className="brand-mark" aria-hidden="true">
              <Check size={17} strokeWidth={3} />
            </span>
            <strong>ShipCheck</strong>
          </div>
          <h3>{project.name}</h3>
          <p>Shipped {shippedDate}</p>
          <div>
            <span>{metrics.loggedHours.toFixed(1)}h logged</span>
            <span>{scopeDriftCopy}</span>
          </div>
          <small>{shareUrl}</small>
        </div>

        <div className="button-row shipped-actions">
          <button className="button secondary" type="button" onClick={downloadShareCard}>
            <Download size={16} />
            Download card
          </button>
          <button className="button secondary" type="button" onClick={() => setView('reports')}>
            View Final Report
          </button>
          <button className="button primary" type="button" onClick={startNewProject}>
            Start a New Project
          </button>
        </div>
      </div>
    </section>
  )
}

function UpgradeModal({
  activePlan,
  billingPlanLoading,
  onClose,
  reason,
  startCheckout,
}: {
  activePlan: string
  billingPlanLoading: string
  onClose: () => void
  reason: string
  startCheckout: (plan: string) => void
}) {
  const upgradePlans = listedPlans.filter((plan) => plan.billable)

  return (
    <div className="dialog-root" role="presentation">
      <button className="sheet-scrim" type="button" aria-label="Close upgrade options" tabIndex={-1} onClick={onClose} />
      <section className="dialog dialog-wide" role="dialog" aria-modal="true" aria-labelledby="upgrade-modal-title">
        <button className="shell-icon-button dialog-close" type="button" aria-label="Close upgrade options" onClick={onClose}>
          <X size={17} />
        </button>
        <h2 id="upgrade-modal-title">Upgrade to keep building</h2>
        <p className="dialog-lead">{reason}</p>
        <PlanCards plans={upgradePlans} activePlan={activePlan} billingPlanLoading={billingPlanLoading} startCheckout={startCheckout} />
      </section>
    </div>
  )
}

type CreemCheckoutHandoff = {
  plan: string
  checkoutUrl: string
  checkoutId: string
  checkoutHost: string
}

function readCreemCheckoutHandoff(): CreemCheckoutHandoff | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(creemCheckoutHandoffKey) || 'null') as Partial<CreemCheckoutHandoff> | null
    if (!parsed?.plan || !parsed.checkoutUrl) return null
    return {
      plan: parsed.plan,
      checkoutUrl: parsed.checkoutUrl,
      checkoutId: parsed.checkoutId || '',
      checkoutHost: parsed.checkoutHost || '',
    }
  } catch {
    return null
  }
}

function CheckoutRedirectView({ setView }: { setView: (view: ViewKey) => void }) {
  const [handoff] = useState(readCreemCheckoutHandoff)
  const [copyStatus, setCopyStatus] = useState('')

  const copyCheckoutLink = async () => {
    if (!handoff?.checkoutUrl) return
    try {
      await navigator.clipboard.writeText(handoff.checkoutUrl)
      setCopyStatus('Checkout link copied.')
    } catch {
      setCopyStatus('Copy failed. Select and copy the link manually.')
    }
  }

  if (!handoff) {
    return (
      <section className="checkout-handoff">
        <div className="checkout-handoff-panel">
          <CreditCard size={32} />
          <span className="eyebrow">Creem checkout</span>
          <h2>No checkout session found</h2>
          <p>Start checkout again from pricing. ShipCheck will keep a retry link here if your browser blocks the new tab.</p>
          <button className="button primary" type="button" onClick={() => setView('pricing')}>
            Back to pricing
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="checkout-handoff">
      <div className="checkout-handoff-panel">
        <CreditCard size={34} />
        <span className="eyebrow">Secure checkout</span>
        <h2>Open Creem checkout</h2>
        <p>Your {handoff.plan} checkout is ready. Open it in a new tab, or copy the link if this network cannot reach Creem.</p>
        <div className="checkout-link-box">
          <span>{handoff.checkoutHost || 'creem.io'}</span>
          <code>{handoff.checkoutUrl}</code>
        </div>
        {copyStatus && <p className="form-note">{copyStatus}</p>}
        <div className="button-row">
          <button className="button primary" type="button" onClick={() => window.open(handoff.checkoutUrl, '_blank')}>
            Open checkout
            <ArrowRight size={16} />
          </button>
          <button className="button secondary" type="button" onClick={copyCheckoutLink}>
            <ClipboardCheck size={16} />
            Copy checkout link
          </button>
          <button className="button secondary" type="button" onClick={() => setView('pricing')}>
            Back to pricing
          </button>
        </div>
      </div>
    </section>
  )
}

function AnimatedRevealDate({ date }: { date: Date }) {
  const [displayDate, setDisplayDate] = useState(today)

  useEffect(() => {
    const start = today.getTime()
    const end = date.getTime()
    const duration = 800
    let animationFrame = 0
    const startedAt = performance.now()

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayDate(new Date(start + (end - start) * eased))
      if (progress < 1) animationFrame = requestAnimationFrame(tick)
    }

    animationFrame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animationFrame)
  }, [date])

  return <>{formatDate(displayDate)}</>
}

function OnboardingForecastReveal({
  availableHoursPerWeek,
  daysUntilTarget,
  forecastDate,
  launchStatus,
  onContinue,
  totalScopeHours,
}: {
  availableHoursPerWeek: number
  daysUntilTarget: number
  forecastDate: Date
  launchStatus: string
  onContinue: () => void
  totalScopeHours: number
}) {
  return (
    <main className="onboarding-forecast-page">
      <section className="onboarding-forecast-panel">
        <div className="forecast-wordmark">
          <div className="brand-mark" aria-hidden="true">
            <Check size={18} strokeWidth={3} />
          </div>
          <strong>ShipCheck</strong>
        </div>
        <div>
          <h1>Here's when you're launching.</h1>
          <p>Based on your scope and availability, here's your forecast.</p>
        </div>
        <div className="forecast-date-reveal" aria-live="polite">
          <span>Forecast launch date</span>
          <AnimatedRevealDate date={forecastDate} />
        </div>
        <StatusPill status={launchStatus} />
        <div className="forecast-reveal-stats">
          <MetricCard icon={Target} label="Total scope hours" value={`${totalScopeHours}h`} detail="Current Ship scope" />
          <MetricCard icon={Clock3} label="Available hours per week" value={`${availableHoursPerWeek}h`} detail="Your weekly capacity" />
          <MetricCard
            icon={CalendarDays}
            label={daysUntilTarget >= 0 ? 'Days until target' : 'Days past target'}
            value={`${Math.abs(daysUntilTarget)}`}
            detail={daysUntilTarget >= 0 ? 'Target still ahead' : 'Consider a new target date'}
          />
        </div>
        <button className="button primary forecast-reveal-cta" type="button" onClick={onContinue}>
          Go to my project
          <ArrowRight size={16} />
        </button>
      </section>
    </main>
  )
}

function OnboardingView({
  onboardingForecastSeen,
  onComplete,
  onLogout,
}: {
  onboardingForecastSeen: boolean
  onComplete: (project: Project, initialItems: ScopeItem[], builderType: string) => void
  onLogout: () => Promise<void>
}) {
  const [reveal, setReveal] = useState<null | { project: Project; items: ScopeItem[]; forecastDate: Date; builderType: string }>(null)
  const [draft, setDraft] = useState({
    builderType: 'Solo builder',
    teamMode: 'Solo' as 'Solo' | 'Team',
    projectName: '',
    projectType: 'MVP/Product' as ProjectType,
    targetLaunchDate: addDays(today, 21).toISOString().slice(0, 10),
    weeklyAvailableHours: 10,
    scopeText: 'Core dashboard\nDaily progress log\nLaunch forecast',
  })

  const finish = () => {
    if (!draft.projectName.trim()) return
    const project = {
      ...createBlankProject(draft.projectName.trim(), draft.projectType, draft.weeklyAvailableHours),
      targetLaunchDate: draft.targetLaunchDate,
      teamSize: draft.teamMode === 'Solo' ? 1 : 3,
    }
    const initialItems = draft.scopeText
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((title, index): ScopeItem => ({
        id: uid('scope'),
        projectId: project.id,
        title,
        description: '',
        column: 'ship',
        rankOrder: index + 1,
        estimateHours: index === 0 ? 8 : 4,
        confidence: 'medium',
        status: 'not-started',
        existedAtBaseline: true,
        approvedScopeChange: true,
        createdAt: isoToday,
        addedReason: 'Initial launch scope',
        movementHistory: [],
      }))

    const totalHours = initialItems.reduce((sum, item) => sum + item.estimateHours, 0)
    const forecastDate = addDays(today, Math.ceil((totalHours / Math.max(project.weeklyAvailableHours, 1)) * 7))
    if (onboardingForecastSeen) {
      onComplete(project, initialItems, draft.builderType)
      return
    }
    setReveal({ project, items: initialItems, forecastDate, builderType: draft.builderType })
  }

  if (reveal) {
    const totalHours = reveal.items.reduce((sum, item) => sum + item.estimateHours, 0)
    const driftDays = daysBetween(reveal.project.targetLaunchDate, reveal.forecastDate.toISOString().slice(0, 10))
    const launchStatus = driftDays <= 0 ? 'On Track' : driftDays <= 14 ? 'At Risk' : 'Slipping'

    return (
      <OnboardingForecastReveal
        availableHoursPerWeek={reveal.project.weeklyAvailableHours}
        daysUntilTarget={getDaysUntil(reveal.project.targetLaunchDate)}
        forecastDate={reveal.forecastDate}
        launchStatus={launchStatus}
        onContinue={() => onComplete(reveal.project, reveal.items, reveal.builderType)}
        totalScopeHours={totalHours}
      />
    )
  }

  return (
    <main className="onboarding-page">
      <button className="onboarding-logout" type="button" onClick={onLogout}>
        Log out
      </button>
      <section className="onboarding-panel">
        <div className="brand onboarding-brand">
          <div className="brand-mark" aria-hidden="true">
            <Check size={20} strokeWidth={3} />
          </div>
          <div>
            <strong>ShipCheck</strong>
            <span>Guided project setup</span>
          </div>
        </div>
        <div>
          <span className="eyebrow">Onboarding</span>
          <h1>Start with the smallest shippable version</h1>
          <p className="muted">Create a project, set capacity, and baseline the first launch scope.</p>
        </div>
        <div className="form-grid">
          <label>
            Builder type
            <select value={draft.builderType} onChange={(event) => setDraft({ ...draft, builderType: event.target.value })}>
              <option>Solo builder</option>
              <option>Product manager</option>
              <option>Agency or consultant</option>
              <option>Creator</option>
              <option>Organization lead</option>
            </select>
          </label>
          <label>
            Project type
            <select value={draft.projectType} onChange={(event) => setDraft({ ...draft, projectType: event.target.value as ProjectType })}>
              <option>MVP/Product</option>
              <option>Client Project</option>
              <option>Internal Project</option>
              <option>Creator Project</option>
              <option>Other</option>
            </select>
          </label>
          <label>
            Solo or team
            <select value={draft.teamMode} onChange={(event) => setDraft({ ...draft, teamMode: event.target.value as 'Solo' | 'Team' })}>
              <option>Solo</option>
              <option>Team</option>
            </select>
          </label>
          <label>
            Project name
            <input value={draft.projectName} placeholder="Customer Portal MVP" onChange={(event) => setDraft({ ...draft, projectName: event.target.value })} />
          </label>
          <label>
            Target launch
            <input type="date" value={draft.targetLaunchDate} onChange={(event) => setDraft({ ...draft, targetLaunchDate: event.target.value })} />
          </label>
          <label>
            Weekly available hours
            <input
              type="number"
              min="1"
              value={draft.weeklyAvailableHours}
              onChange={(event) => setDraft({ ...draft, weeklyAvailableHours: Number(event.target.value) })}
            />
          </label>
        </div>
        <label>
          Initial Ship scope, one item per line
          <textarea value={draft.scopeText} onChange={(event) => setDraft({ ...draft, scopeText: event.target.value })} />
        </label>
        <div className="button-row">
          <button className="button primary" type="button" onClick={finish}>
            Create launch tracker
            <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </main>
  )
}

function ShipCheckRoot() {
  return (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  )
}

export default ShipCheckRoot
