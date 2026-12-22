// Shared domain types for the ShipCheck app.

export type ColumnKey = 'ship' | 'later' | 'cut'
export type ItemStatus = 'not-started' | 'in-progress' | 'done'
export type Confidence = 'low' | 'medium' | 'high'
export type ProjectStatus = 'Planning' | 'Building' | 'Paused' | 'Shipped' | 'Archived'
export type ProjectType = 'MVP/Product' | 'Client Project' | 'Internal Project' | 'Creator Project' | 'Other'
export type ViewKey = 'dashboard' | 'projects' | 'scope' | 'logs' | 'reports' | 'pricing' | 'settings' | 'shipped' | 'checkoutRedirect'
export type LegalPageKind = 'privacy' | 'terms'

export type User = {
  name: string
  email: string
  builderType: string
  plan: string
  trialStartedAt: string
  onboardingForecastSeen: boolean
  notificationPreferences: {
    weeklyReport: boolean
    dailyReminder: boolean
  }
}

export type BillingInfo = {
  status: string
  currentPeriodEnd: string
  seatLimit: number
  creemCustomerId: string
  creemSubscriptionId: string
}

export type Project = {
  id: string
  name: string
  description: string
  type: ProjectType
  status: ProjectStatus
  startDate: string
  targetLaunchDate: string
  weeklyAvailableHours: number
  baselineLockedAt: string
  teamSize: number
  shippedAt: string
  currentStreak: number
  longestStreak: number
}

export type ScopeItem = {
  id: string
  projectId: string
  title: string
  description: string
  column: ColumnKey
  rankOrder: number
  estimateHours: number
  confidence: Confidence
  status: ItemStatus
  completedAt?: string
  existedAtBaseline: boolean
  approvedScopeChange: boolean
  createdAt: string
  addedReason: string
  movementHistory: Array<{
    from: ColumnKey
    to: ColumnKey
    changedAt: string
  }>
}

export type BuildLog = {
  id: string
  projectId: string
  logDate: string
  minutesSpent: number
  summary: string
  blockers: string
  scopeItemId: string
  newScopeAdded: boolean
  createdAt: string
}

export type AppData = {
  user: User
  billing: BillingInfo
  projects: Project[]
  activeProjectId: string
  scopeItems: ScopeItem[]
  logs: BuildLog[]
  onboarded: boolean
}

export type ForecastMovement = {
  direction: 'improved' | 'worsened'
  days: number
}

export type ShipMetrics = {
  shipItems: ScopeItem[]
  laterItems: ScopeItem[]
  cutItems: ScopeItem[]
  shipHours: number
  remainingShipHours: number
  completedShipHours: number
  loggedHours: number
  loggedVelocity: number
  completionVelocity: number
  forecastDate: Date
  forecastConfidence: 'Low' | 'Medium' | 'High'
  driftDays: number
  launchStatus: string
  addedItems: ScopeItem[]
  addedHours: number
  baselineScopeHours: number
  currentScopeHours: number
  scopeGrowthPercent: number
  forecastImpactDays: number
  weekHours: number
  todayHours: number
  averageDailyHours: number
  velocityTrend: 'up' | 'down' | 'flat'
  highEffortShipItems: ScopeItem[]
  lowConfidenceShipItems: ScopeItem[]
  unestimatedAddedItems: ScopeItem[]
  completedThisWeekItems: ScopeItem[]
  stalled: boolean
  insufficientData: boolean
}
