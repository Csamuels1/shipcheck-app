import { useState } from 'react'
import { Check, ChevronDown, Clock3, Pencil, Plus, Trash2 } from 'lucide-react'
import type { BuildLog, ForecastMovement, Project, ScopeItem } from '../types'
import { daysBetween, formatDate, isoToday } from '../lib/dates'
import { EmptyState, ForecastMovementIndicator, InlineError, StreakPill } from '../components/ui'
import { Sheet } from '../components/Sheet'
import '../styles/logs.css'

export type LogDraft = { logDate: string; hours: number; summary: string; blockers: string; scopeItemId: string; newScopeAdded: boolean }

type LogsViewProps = {
  project: Project
  logs: BuildLog[]
  items: ScopeItem[]
  draft: LogDraft
  setDraft: (draft: LogDraft) => void
  addLog: () => void
  formError: string
  deleteLog: (id: string) => void
  updateItem: (id: string, patch: Partial<ScopeItem>) => void
  logSaved: boolean
  forecastMovement: ForecastMovement | null
  editingLogId: string | null
  editingDraft: LogDraft
  setEditingDraft: (draft: LogDraft) => void
  startEdit: (log: BuildLog) => void
  saveEdit: () => void
  cancelEdit: () => void
}

function formatHours(hours: number) {
  return Number.isInteger(hours) ? `${hours}h` : `${hours.toFixed(1)}h`
}

function ScopeItemSelect({ items, value, onChange }: { items: ScopeItem[]; value: string; onChange: (value: string) => void }) {
  return (
    <select value={value} aria-label="Worked on" onChange={(event) => onChange(event.target.value)}>
      <option value="">No linked item</option>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.title}
        </option>
      ))}
    </select>
  )
}

function SaveFeedback({ logSaved, forecastMovement }: { logSaved: boolean; forecastMovement: ForecastMovement | null }) {
  if (!logSaved) return null
  return (
    <div className="log-saved" role="status">
      <Check size={15} />
      <span>Logged.</span>
      <ForecastMovementIndicator movement={forecastMovement} />
    </div>
  )
}

export function LogsView({
  project,
  logs,
  items,
  draft,
  setDraft,
  addLog,
  formError,
  deleteLog,
  updateItem,
  logSaved,
  forecastMovement,
  editingLogId,
  editingDraft,
  setEditingDraft,
  startEdit,
  saveEdit,
  cancelEdit,
}: LogsViewProps) {
  const [showMore, setShowMore] = useState(Boolean(draft.blockers || draft.newScopeAdded))
  const focusLogSummary = () => document.querySelector<HTMLTextAreaElement>('[data-log-summary-input="true"]')?.focus()
  const totalHours = logs.reduce((sum, log) => sum + log.minutesSpent / 60, 0)
  const weekHours = logs.filter((log) => daysBetween(log.logDate, isoToday) < 7).reduce((sum, log) => sum + log.minutesSpent / 60, 0)
  const sortedLogs = [...logs].sort((a, b) => b.logDate.localeCompare(a.logDate) || b.createdAt.localeCompare(a.createdAt))

  return (
    <section className="page logs">
      <form
        className="panel log-composer"
        onSubmit={(event) => {
          event.preventDefault()
          addLog()
        }}
      >
        <textarea
          className="log-composer-summary"
          data-log-summary-input="true"
          value={draft.summary}
          rows={2}
          placeholder="What moved forward today?"
          aria-label="Summary"
          onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) addLog()
          }}
        />
        <div className="log-composer-bar">
          <input type="date" value={draft.logDate} aria-label="Date" onChange={(event) => setDraft({ ...draft, logDate: event.target.value })} />
          <label className="log-hours">
            <input type="number" min="0.25" step="0.25" value={draft.hours} aria-label="Hours" onChange={(event) => setDraft({ ...draft, hours: Number(event.target.value) })} />
            <span aria-hidden="true">h</span>
          </label>
          <ScopeItemSelect items={items} value={draft.scopeItemId} onChange={(scopeItemId) => setDraft({ ...draft, scopeItemId })} />
          <button className={`log-more ${showMore ? 'is-open' : ''}`} type="button" aria-expanded={showMore} onClick={() => setShowMore(!showMore)}>
            More
            <ChevronDown size={14} />
          </button>
          <button className="button primary log-submit" type="submit">
            <Plus size={16} />
            Log it
          </button>
        </div>
        {showMore && (
          <div className="log-composer-more">
            <label className="field">
              Blockers
              <input value={draft.blockers} placeholder="Anything slowing you down? (optional)" onChange={(event) => setDraft({ ...draft, blockers: event.target.value })} />
            </label>
            <label className="log-check">
              <input type="checkbox" checked={draft.newScopeAdded} onChange={(event) => setDraft({ ...draft, newScopeAdded: event.target.checked })} />
              New scope was added today
            </label>
          </div>
        )}
        {formError && <InlineError message={formError} actionLabel="Try again" onAction={() => setDraft({ ...draft, summary: '' })} />}
        <SaveFeedback logSaved={logSaved} forecastMovement={forecastMovement} />
      </form>

      <div className="log-history">
        <div className="log-history-head">
          <h2>History</h2>
          <div className="log-totals">
            <span>
              <strong>{formatHours(weekHours)}</strong> this week
            </span>
            <span>
              <strong>{formatHours(totalHours)}</strong> total
            </span>
            <span>
              <strong>{logs.length}</strong> session{logs.length === 1 ? '' : 's'}
            </span>
            <StreakPill streak={project.currentStreak} />
          </div>
        </div>

        {logs.length === 0 ? (
          <div className="panel">
            <EmptyState
              icon={Clock3}
              title="No logs yet"
              body="Log your first session to start the velocity forecast."
              action={
                <button className="button secondary" type="button" onClick={focusLogSummary}>
                  Log today's work
                </button>
              }
            />
          </div>
        ) : (
          <ol className="panel log-timeline">
            {sortedLogs.map((log) => {
              const linkedItem = items.find((item) => item.id === log.scopeItemId)
              return (
                <li key={log.id} className="log-entry">
                  <time className="log-entry-date" dateTime={log.logDate}>
                    {formatDate(log.logDate).replace(/, \d{4}$/, '')}
                  </time>
                  <div className="log-entry-body">
                    <p>{log.summary || 'Build session'}</p>
                    {(linkedItem || log.blockers || log.newScopeAdded) && (
                      <div className="log-entry-meta">
                        {linkedItem && (
                          <span className="chip">
                            {linkedItem.status === 'done' && <Check size={12} />}
                            {linkedItem.title}
                          </span>
                        )}
                        {log.blockers && <span className="log-entry-flag">Blocker: {log.blockers}</span>}
                        {log.newScopeAdded && <span className="log-entry-flag">Scope added</span>}
                      </div>
                    )}
                  </div>
                  <div className="log-entry-side">
                    <strong>{formatHours(log.minutesSpent / 60)}</strong>
                    <div className="log-entry-actions">
                      {linkedItem && linkedItem.status !== 'done' && (
                        <button className="link-button" type="button" onClick={() => updateItem(linkedItem.id, { status: 'done' })}>
                          Mark item done
                        </button>
                      )}
                      <button className="shell-icon-button" type="button" aria-label={`Edit log from ${formatDate(log.logDate)}`} onClick={() => startEdit(log)}>
                        <Pencil size={14} />
                      </button>
                      <button className="shell-icon-button log-delete" type="button" aria-label={`Delete log from ${formatDate(log.logDate)}`} onClick={() => deleteLog(log.id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {editingLogId && (
        <Sheet
          title="Edit log"
          onClose={cancelEdit}
          footer={
            <>
              <button className="button secondary" type="button" onClick={cancelEdit}>
                Cancel
              </button>
              <button className="button primary" type="button" onClick={saveEdit}>
                Save changes
              </button>
            </>
          }
        >
          <LogFields draft={editingDraft} setDraft={setEditingDraft} items={items} />
        </Sheet>
      )}
    </section>
  )
}

function LogFields({ draft, setDraft, items, autoFocus = false }: { draft: LogDraft; setDraft: (draft: LogDraft) => void; items: ScopeItem[]; autoFocus?: boolean }) {
  return (
    <div className="field-grid">
      <label className="field is-wide">
        What moved forward?
        <textarea value={draft.summary} rows={3} autoFocus={autoFocus} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>
      <label className="field">
        Date
        <input type="date" value={draft.logDate} onChange={(event) => setDraft({ ...draft, logDate: event.target.value })} />
      </label>
      <label className="field">
        Hours
        <input type="number" min="0.25" step="0.25" value={draft.hours} onChange={(event) => setDraft({ ...draft, hours: Number(event.target.value) })} />
      </label>
      <label className="field is-wide">
        Worked on
        <ScopeItemSelect items={items} value={draft.scopeItemId} onChange={(scopeItemId) => setDraft({ ...draft, scopeItemId })} />
      </label>
      <label className="field is-wide">
        Blockers
        <input value={draft.blockers} placeholder="Optional" onChange={(event) => setDraft({ ...draft, blockers: event.target.value })} />
      </label>
      <label className="log-check is-wide">
        <input type="checkbox" checked={draft.newScopeAdded} onChange={(event) => setDraft({ ...draft, newScopeAdded: event.target.checked })} />
        New scope was added that day
      </label>
    </div>
  )
}

export function QuickLogSheet({
  draft,
  setDraft,
  items,
  formError,
  logSaved,
  forecastMovement,
  addLog,
  onClose,
}: {
  draft: LogDraft
  setDraft: (draft: LogDraft) => void
  items: ScopeItem[]
  formError: string
  logSaved: boolean
  forecastMovement: ForecastMovement | null
  addLog: () => void
  onClose: () => void
}) {
  return (
    <Sheet
      title="Log work"
      onClose={onClose}
      footer={
        <button className="button primary log-sheet-submit" type="button" onClick={addLog}>
          Log it
        </button>
      }
    >
      <LogFields draft={draft} setDraft={setDraft} items={items} autoFocus />
      {formError && <InlineError message={formError} actionLabel="Try again" onAction={() => setDraft({ ...draft, summary: '' })} />}
      <SaveFeedback logSaved={logSaved} forecastMovement={forecastMovement} />
    </Sheet>
  )
}
