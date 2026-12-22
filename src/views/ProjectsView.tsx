import { FolderPlus, Plus } from 'lucide-react'
import type { BuildLog, Project, ProjectType, ScopeItem } from '../types'
import { formatDate, getDaysUntil, isoToday } from '../lib/dates'
import { EmptyState, InlineError, ProgressBar } from '../components/ui'
import '../styles/projects.css'

type ProjectDraft = { name: string; type: ProjectType; weeklyAvailableHours: number }

type ProjectsViewProps = {
  projects: Project[]
  activeProjectId: string
  scopeItems: ScopeItem[]
  logs: BuildLog[]
  setActiveProjectId: (projectId: string) => void
  newProjectDraft: ProjectDraft
  setNewProjectDraft: (draft: ProjectDraft) => void
  createProject: () => void
  projectFormError: string
  clearProjectFormError: () => void
}

const projectTypes: ProjectType[] = ['MVP/Product', 'Client Project', 'Internal Project', 'Creator Project', 'Other']

export function ProjectsView({
  projects,
  activeProjectId,
  scopeItems,
  logs,
  setActiveProjectId,
  newProjectDraft,
  setNewProjectDraft,
  createProject,
  projectFormError,
  clearProjectFormError,
}: ProjectsViewProps) {
  const focusName = () => document.querySelector<HTMLInputElement>('[data-project-name-input="true"]')?.focus()

  return (
    <section className="page projects">
      <form
        className="projects-create"
        onSubmit={(event) => {
          event.preventDefault()
          createProject()
        }}
      >
        <label className="field">
          New project
          <input
            data-project-name-input="true"
            value={newProjectDraft.name}
            placeholder="e.g. Client portal launch"
            onChange={(event) => {
              setNewProjectDraft({ ...newProjectDraft, name: event.target.value })
              clearProjectFormError()
            }}
          />
        </label>
        <label className="field">
          Type
          <select value={newProjectDraft.type} onChange={(event) => setNewProjectDraft({ ...newProjectDraft, type: event.target.value as ProjectType })}>
            {projectTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Hours / week
          <input
            type="number"
            min="1"
            value={newProjectDraft.weeklyAvailableHours}
            onChange={(event) => setNewProjectDraft({ ...newProjectDraft, weeklyAvailableHours: Number(event.target.value) })}
          />
        </label>
        <button className="button primary" type="submit">
          <Plus size={16} />
          Create
        </button>
      </form>
      {projectFormError && <InlineError message={projectFormError} actionLabel="Edit details" onAction={clearProjectFormError} />}

      {projects.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={FolderPlus}
            title="No projects yet"
            body="Name your first launch above. ShipCheck forecasts from the first scope you add."
            action={
              <button className="button secondary" type="button" onClick={focusName}>
                Name your project
              </button>
            }
          />
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const shipScope = scopeItems.filter((item) => item.projectId === project.id && item.column === 'ship')
            const total = shipScope.reduce((sum, item) => sum + item.estimateHours, 0)
            const done = shipScope.filter((item) => item.status === 'done').reduce((sum, item) => sum + item.estimateHours, 0)
            const percent = total > 0 ? (done / total) * 100 : 0
            const days = getDaysUntil(project.targetLaunchDate)
            const logCount = logs.filter((log) => log.projectId === project.id).length
            const timeline =
              project.status === 'Shipped'
                ? `Shipped ${formatDate(project.shippedAt || isoToday)}`
                : `Target ${formatDate(project.targetLaunchDate)} · ${days >= 0 ? `${days} days left` : `${Math.abs(days)} days overdue`}`
            return (
              <button
                key={project.id}
                className={`panel project-tile ${project.id === activeProjectId ? 'is-active' : ''}`}
                type="button"
                onClick={() => setActiveProjectId(project.id)}
              >
                <div className="project-tile-head">
                  <strong>{project.name}</strong>
                  <span className={`project-tile-status status-${project.status.toLowerCase()}`}>{project.status}</span>
                </div>
                <span className="project-tile-type">{project.type}</span>
                <p className={`project-tile-timeline ${days < 0 && project.status !== 'Shipped' ? 'is-overdue' : ''}`}>{timeline}</p>
                <ProgressBar value={percent} />
                <div className="project-tile-foot">
                  <span>
                    {done}h of {total}h done
                  </span>
                  <span>
                    {logCount} log{logCount === 1 ? '' : 's'}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
