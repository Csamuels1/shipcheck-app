import { ChartNoAxesColumn, Columns3, House, Menu, NotebookPen, Plus } from 'lucide-react'
import type { ViewKey } from '../../types'

const projectTabs: Array<{ key: ViewKey; label: string; icon: typeof House }> = [
  { key: 'dashboard', label: 'Overview', icon: House },
  { key: 'scope', label: 'Scope', icon: Columns3 },
  { key: 'logs', label: 'Log', icon: NotebookPen },
  { key: 'reports', label: 'Reports', icon: ChartNoAxesColumn },
]

const pageTitles: Partial<Record<ViewKey, string>> = {
  projects: 'All projects',
  settings: 'Settings',
  pricing: 'Plan & billing',
  checkoutRedirect: 'Checkout',
}

type TopbarProps = {
  view: ViewKey
  projectName: string
  status: string
  saveStatus: 'idle' | 'saving' | 'saved' | 'error'
  onOpenMenu: () => void
  onNavigate: (view: ViewKey) => void
}

function statusKey(status: string) {
  return status.toLowerCase().replace(/\s+/g, '-')
}

export function Topbar({ view, projectName, status, saveStatus, onOpenMenu, onNavigate }: TopbarProps) {
  const pageTitle = pageTitles[view]
  const isProjectView = !pageTitle

  return (
    <header className="shell-header">
      <div className="shell-header-row">
        <button className="shell-icon-button shell-menu" type="button" onClick={onOpenMenu} aria-label="Open menu">
          <Menu size={19} />
        </button>
        <div className="shell-title">
          <h1>{pageTitle ?? projectName}</h1>
          {isProjectView && (
            <span className={`shell-status ${statusKey(status)}`}>
              <span aria-hidden="true" />
              {status}
            </span>
          )}
        </div>
        <div className="shell-header-actions">
          {saveStatus !== 'idle' && (
            <span className={`shell-save ${saveStatus}`} role="status">
              {saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? 'Saved' : 'Could not save. Try again.'}
            </span>
          )}
          {isProjectView && (
            <button className="button primary shell-log-button" type="button" onClick={() => onNavigate('logs')}>
              <Plus size={16} />
              Log work
            </button>
          )}
        </div>
      </div>

      {isProjectView && (
        <nav className="shell-tabs" aria-label="Project sections">
          {projectTabs.map((tab) => (
            <button
              key={tab.key}
              className={view === tab.key ? 'is-active' : ''}
              type="button"
              aria-current={view === tab.key ? 'page' : undefined}
              onClick={() => onNavigate(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  )
}

export function MobileNav({ view, onNavigate }: { view: ViewKey; onNavigate: (view: ViewKey) => void }) {
  return (
    <nav className="shell-bottom-nav" aria-label="Project sections">
      {projectTabs.map((tab) => {
        const Icon = tab.icon
        return (
          <button
            key={tab.key}
            className={view === tab.key ? 'is-active' : ''}
            type="button"
            aria-current={view === tab.key ? 'page' : undefined}
            onClick={() => onNavigate(tab.key)}
          >
            <Icon size={19} />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
