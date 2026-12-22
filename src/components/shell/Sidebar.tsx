import { Check, CreditCard, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Settings, X } from 'lucide-react'
import type { Project, ViewKey } from '../../types'

type SidebarProps = {
  userName: string
  userEmail: string
  userInitial: string
  planLabel: string | null
  projects: Project[]
  activeProjectId: string
  view: ViewKey
  collapsed: boolean
  open: boolean
  onToggleCollapsed: () => void
  onClose: () => void
  onSelectProject: (projectId: string) => void
  onNavigate: (view: ViewKey) => void
  onLogout: () => void
}

const projectViews: ViewKey[] = ['dashboard', 'scope', 'logs', 'reports', 'shipped']

export function Sidebar({
  userName,
  userEmail,
  userInitial,
  planLabel,
  projects,
  activeProjectId,
  view,
  collapsed,
  open,
  onToggleCollapsed,
  onClose,
  onSelectProject,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const inProjectView = projectViews.includes(view)

  const go = (next: ViewKey) => {
    onNavigate(next)
    onClose()
  }

  return (
    <aside className={`shell-sidebar ${open ? 'is-open' : ''}`} aria-label="Workspace">
      <div className="shell-brand">
        <span className="shell-brand-mark" aria-hidden="true">
          <Check size={15} strokeWidth={3} />
        </span>
        <span className="shell-brand-name">ShipCheck</span>
        <button
          className="shell-icon-button shell-collapse"
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
        <button className="shell-icon-button shell-close" type="button" onClick={onClose} aria-label="Close menu">
          <X size={18} />
        </button>
      </div>

      <div className="shell-section">
        <div className="shell-section-head">
          <span>Projects</span>
          <button className="shell-icon-button" type="button" onClick={() => go('projects')} aria-label="New project">
            <Plus size={15} />
          </button>
        </div>
        <nav className="shell-project-list" aria-label="Projects">
          {projects.map((project) => {
            const isActive = project.id === activeProjectId && inProjectView
            return (
              <button
                key={project.id}
                className={`shell-project ${isActive ? 'is-active' : ''}`}
                type="button"
                title={project.name}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectProject(project.id)
                  onClose()
                }}
              >
                <span className={`shell-project-dot status-${project.status.toLowerCase()}`} aria-hidden="true" />
                <span className="shell-project-initial" aria-hidden="true">
                  {project.name.trim()[0]?.toUpperCase() ?? 'P'}
                </span>
                <span className="shell-label">{project.name}</span>
              </button>
            )
          })}
          <button className={`shell-link ${view === 'projects' ? 'is-active' : ''}`} type="button" onClick={() => go('projects')}>
            <span className="shell-label">All projects</span>
          </button>
        </nav>
      </div>

      <div className="shell-footer">
        <nav className="shell-nav" aria-label="Account">
          <button className={`shell-nav-item ${view === 'settings' ? 'is-active' : ''}`} type="button" onClick={() => go('settings')} title="Settings">
            <Settings size={16} />
            <span className="shell-label">Settings</span>
          </button>
          <button className={`shell-nav-item ${view === 'pricing' ? 'is-active' : ''}`} type="button" onClick={() => go('pricing')} title="Plan & billing">
            <CreditCard size={16} />
            <span className="shell-label">Plan &amp; billing</span>
          </button>
        </nav>

        {planLabel && (
          <div className="shell-plan">
            <span>{planLabel}</span>
            <button type="button" onClick={() => go('pricing')}>
              Upgrade
            </button>
          </div>
        )}

        <div className="shell-account">
          <span className="shell-avatar" aria-hidden="true">
            {userInitial}
          </span>
          <span className="shell-account-text shell-label">
            <strong>{userName}</strong>
            <span>{userEmail}</span>
          </span>
          <button className="shell-icon-button shell-logout" type="button" onClick={onLogout} aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  )
}
