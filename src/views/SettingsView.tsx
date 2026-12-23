import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Archive, Download, LogOut, Rocket, Sparkles, Trash2, X } from 'lucide-react'
import type { AppData, BillingInfo, Project, ProjectStatus, ProjectType, ViewKey } from '../types'
import { formatDate } from '../lib/dates'

type SettingsProps = {
  data: AppData
  project: Project
  setData: (data: AppData) => void
  setProject: (project: Partial<Project>) => void
  deleteProject: () => void
  exportProject: () => void
  startOnboarding: () => void
  markProjectShipped: () => void
  resetDemo: () => void
  billing: BillingInfo
  trialDaysLeft: number
  trialExpiryDate: string
  setView: (view: ViewKey) => void
  onNavigate: (path: string) => void
  manageBilling: () => void
  handleLogout: () => Promise<void>
}

const projectTypes: ProjectType[] = ['MVP/Product', 'Client Project', 'Internal Project', 'Creator Project', 'Other']
const projectStatuses: ProjectStatus[] = ['Planning', 'Building', 'Paused', 'Shipped', 'Archived']

export function SettingsView({
  data,
  project,
  setData,
  setProject,
  deleteProject,
  exportProject,
  startOnboarding,
  markProjectShipped,
  resetDemo,
  billing,
  trialDaysLeft,
  trialExpiryDate,
  setView,
  onNavigate,
  manageBilling,
  handleLogout,
}: SettingsProps) {
  const trialing = data.user.plan === 'Free Trial'
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deleteNotice, setDeleteNotice] = useState('')
  const archivedProjects = data.projects.filter((archivedProject) => archivedProject.status === 'Archived')

  const setPreference = (key: 'weeklyReport' | 'dailyReminder', value: boolean) =>
    setData({
      ...data,
      user: {
        ...data.user,
        notificationPreferences: { ...data.user.notificationPreferences, [key]: value },
      },
    })

  return (
    <section className="page settings">
      <div className="panel settings-panel">
        <section className="settings-row">
          <header>
            <h3>Project</h3>
            <p>
              Settings for <strong>{project.name}</strong>. Dates and weekly hours drive the forecast.
            </p>
          </header>
          <div className="field-grid">
            <label className="field is-wide">
              Project name
              <input value={project.name} onChange={(event) => setProject({ name: event.target.value })} />
            </label>
            <label className="field">
              Type
              <select value={project.type} onChange={(event) => setProject({ type: event.target.value as ProjectType })}>
                {projectTypes.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Status
              <select value={project.status} onChange={(event) => setProject({ status: event.target.value as ProjectStatus })}>
                {projectStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Start date
              <input type="date" value={project.startDate} onChange={(event) => setProject({ startDate: event.target.value })} />
            </label>
            <label className="field">
              Target launch
              <input type="date" value={project.targetLaunchDate} onChange={(event) => setProject({ targetLaunchDate: event.target.value })} />
            </label>
            <label className="field">
              Weekly hours available
              <input
                type="number"
                min="1"
                value={project.weeklyAvailableHours}
                onChange={(event) => setProject({ weeklyAvailableHours: Number(event.target.value) })}
              />
            </label>
            <label className="field is-wide">
              Description
              <textarea value={project.description} onChange={(event) => setProject({ description: event.target.value })} />
            </label>
          </div>
        </section>

        <section className="settings-row">
          <header>
            <h3>Wrap up</h3>
            <p>Finish, export, or revisit setup for this project.</p>
          </header>
          <div className="settings-actions">
            <button className="button primary" type="button" onClick={markProjectShipped}>
              <Rocket size={16} />
              Mark shipped
            </button>
            <button className="button secondary" type="button" onClick={exportProject}>
              <Download size={16} />
              Export data
            </button>
            <button className="button secondary" type="button" onClick={startOnboarding}>
              <Sparkles size={16} />
              Guided setup
            </button>
          </div>
        </section>

        <section className="settings-row">
          <header>
            <h3>Profile</h3>
            <p>How you appear in ShipCheck.</p>
          </header>
          <div className="field-grid">
            <label className="field">
              Name
              <input value={data.user.name} onChange={(event) => setData({ ...data, user: { ...data.user, name: event.target.value } })} />
            </label>
            <label className="field">
              Email
              <input value={data.user.email} onChange={(event) => setData({ ...data, user: { ...data.user, email: event.target.value } })} />
            </label>
          </div>
        </section>

        <section className="settings-row">
          <header>
            <h3>Notifications</h3>
            <p>Emails start once email automation is connected.</p>
          </header>
          <div>
            <label className="toggle-row">
              <span>
                Weekly scope report
                <small>A Monday summary of progress, scope changes and forecast movement.</small>
              </span>
              <input type="checkbox" checked={data.user.notificationPreferences.weeklyReport} onChange={(event) => setPreference('weeklyReport', event.target.checked)} />
            </label>
            <label className="toggle-row">
              <span>
                Daily log reminder
                <small>A nudge on days with no logged work.</small>
              </span>
              <input type="checkbox" checked={data.user.notificationPreferences.dailyReminder} onChange={(event) => setPreference('dailyReminder', event.target.checked)} />
            </label>
          </div>
        </section>

        <section className="settings-row">
          <header>
            <h3>Plan</h3>
            <p>Billing is handled securely by Creem.</p>
          </header>
          <div className="settings-plan">
            <div>
              <strong>{data.user.plan}</strong>
              <p>
                {trialing
                  ? `${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} left · ends ${formatDate(trialExpiryDate)}`
                  : billing.currentPeriodEnd
                    ? `Renews ${formatDate(billing.currentPeriodEnd)}`
                    : `Status: ${billing.status || 'active'}`}
              </p>
            </div>
            <div className="settings-actions">
              <button className="button secondary" type="button" onClick={() => setView('pricing')}>
                {trialing ? 'Upgrade' : 'Change plan'}
              </button>
              {!trialing && (
                <button className="button secondary" type="button" onClick={manageBilling}>
                  Manage billing
                </button>
              )}
            </div>
          </div>
        </section>

        {archivedProjects.length > 0 && (
          <section className="settings-row">
            <header>
              <h3>Archived projects</h3>
              <p>Kept for your history and reports.</p>
            </header>
            <ul className="settings-list">
              {archivedProjects.map((archivedProject) => (
                <li key={archivedProject.id}>
                  <span>{archivedProject.name}</span>
                  <small>{archivedProject.type}</small>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="settings-row">
          <header>
            <h3>Danger zone</h3>
            <p>These actions are hard or impossible to undo.</p>
          </header>
          <div>
            <div className="danger-zone">
              <div className="danger-zone-row">
                <div>
                  <strong>Archive this project</strong>
                  <p>Hide it from your project list. You can still see it here.</p>
                </div>
                <button className="button secondary" type="button" onClick={() => setProject({ status: 'Archived' })}>
                  <Archive size={16} />
                  Archive
                </button>
              </div>
            </div>
            <div className="danger-zone">
              <div className="danger-zone-row">
                <div>
                  <strong>Delete this project</strong>
                  <p>Removes its scope, logs and reports.</p>
                </div>
                <button className="button danger-outline" type="button" onClick={deleteProject}>
                  <Trash2 size={16} />
                  Delete project
                </button>
              </div>
            </div>
            <div className="danger-zone">
              <div className="danger-zone-row">
                <div>
                  <strong>Reset demo data</strong>
                  <p>Restore the sample workspace on this device.</p>
                </div>
                <button className="button danger-outline" type="button" onClick={resetDemo}>
                  <X size={16} />
                  Reset
                </button>
              </div>
            </div>
            <div className="danger-zone">
              <div className="danger-zone-row">
                <div>
                  <strong>Delete account</strong>
                  <p>Permanently remove your account and all projects.</p>
                </div>
                <button className="button danger-outline" type="button" onClick={() => setDeleteConfirmOpen(true)}>
                  Delete account
                </button>
              </div>
              {deleteNotice && <p className="settings-note">{deleteNotice}</p>}
            </div>
          </div>
        </section>
      </div>

      <footer className="settings-footer">
        <button className="button secondary" type="button" onClick={handleLogout}>
          <LogOut size={16} />
          Log out
        </button>
        <nav aria-label="Help and policies">
          <button className="link-button" type="button" onClick={() => onNavigate('/privacy')}>
            Privacy
          </button>
          <button className="link-button" type="button" onClick={() => onNavigate('/terms')}>
            Terms
          </button>
        </nav>
      </footer>

      {deleteConfirmOpen && createPortal(
        <div className="dialog-root" role="presentation">
          <button className="sheet-scrim" type="button" aria-label="Close" tabIndex={-1} onClick={() => setDeleteConfirmOpen(false)} />
          <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
            <button className="shell-icon-button dialog-close" type="button" aria-label="Close delete account confirmation" onClick={() => setDeleteConfirmOpen(false)}>
              <X size={17} />
            </button>
            <h2 id="delete-account-title">Delete account?</h2>
            <p className="dialog-lead">This permanently removes your ShipCheck account and every project. It can't be undone.</p>
            <div className="dialog-actions">
              <button className="button secondary" type="button" onClick={() => setDeleteConfirmOpen(false)}>
                Cancel
              </button>
              <button
                className="button danger"
                type="button"
                onClick={() => {
                  setDeleteConfirmOpen(false)
                  setDeleteNotice('Account deletion is not connected yet. Contact support before public launch.')
                }}
              >
                Delete account
              </button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </section>
  )
}
