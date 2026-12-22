import { useState } from 'react'
import { AlertTriangle, Check, GripVertical, ListChecks, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { ColumnKey, Confidence, ItemStatus, ScopeItem, ShipMetrics } from '../types'
import { EmptyState, InlineError } from '../components/ui'
import { Sheet } from '../components/Sheet'
import '../styles/scope.css'

type ScopeDraft = { title: string; estimateHours: number; column: ColumnKey; confidence: Confidence; addedReason: string }

type ScopeViewProps = {
  items: ScopeItem[]
  labels: Record<ColumnKey, { title: string; description: string }>
  draft: ScopeDraft
  setDraft: (draft: ScopeDraft) => void
  addItem: () => void
  formError: string
  updateItem: (id: string, patch: Partial<ScopeItem>) => void
  deleteItem: (id: string) => void
  metrics: ShipMetrics
  showScopeCreepBanner: boolean
  scopeCreepTone: 'warning' | 'danger'
  dismissCreepBanner: () => void
}

const columns: ColumnKey[] = ['ship', 'later', 'cut']

const statusLabel: Record<ItemStatus, string> = {
  'not-started': 'Not started',
  'in-progress': 'In progress',
  done: 'Done',
}

export function ScopeView({
  items,
  labels,
  draft,
  setDraft,
  addItem,
  formError,
  updateItem,
  deleteItem,
  metrics,
  showScopeCreepBanner,
  scopeCreepTone,
  dismissCreepBanner,
}: ScopeViewProps) {
  const [mobileColumn, setMobileColumn] = useState<ColumnKey>('ship')
  const [draggingItemId, setDraggingItemId] = useState('')
  const [dragOverColumn, setDragOverColumn] = useState<ColumnKey | ''>('')
  const [droppedItemId, setDroppedItemId] = useState('')
  const [editingScopeItemId, setEditingScopeItemId] = useState('')
  const editingScopeItem = items.find((item) => item.id === editingScopeItemId) || null
  const focusScopeInput = () => document.querySelector<HTMLInputElement>('[data-scope-title-input="true"]')?.focus()
  const scopeGrowth = Math.max(0, metrics.currentScopeHours - metrics.baselineScopeHours)

  const clearDragState = () => {
    setDraggingItemId('')
    setDragOverColumn('')
  }

  const dropItemIntoColumn = (column: ColumnKey) => {
    if (!draggingItemId) return
    updateItem(draggingItemId, { column })
    setDroppedItemId(draggingItemId)
    window.setTimeout(() => setDroppedItemId(''), 220)
    clearDragState()
  }

  return (
    <section className="page scope">
      <div className="page-head">
        <div>
          <h2>Scope board</h2>
          <p>{labels.ship.title} holds only what launch needs. Drag everything else out.</p>
        </div>
      </div>

      <form
        className="scope-add"
        onSubmit={(event) => {
          event.preventDefault()
          addItem()
        }}
      >
        <input
          className="scope-add-title"
          data-scope-title-input="true"
          value={draft.title}
          placeholder="Add a scope item…"
          aria-label="Scope item title"
          onChange={(event) => setDraft({ ...draft, title: event.target.value })}
        />
        <label className="scope-add-hours">
          <input
            type="number"
            min="1"
            value={draft.estimateHours}
            aria-label="Estimated hours"
            onChange={(event) => setDraft({ ...draft, estimateHours: Number(event.target.value) })}
          />
          <span aria-hidden="true">h</span>
        </label>
        <select value={draft.column} aria-label="Column" onChange={(event) => setDraft({ ...draft, column: event.target.value as ColumnKey })}>
          {columns.map((column) => (
            <option key={column} value={column}>
              {labels[column].title}
            </option>
          ))}
        </select>
        <select value={draft.confidence} aria-label="Estimate confidence" onChange={(event) => setDraft({ ...draft, confidence: event.target.value as Confidence })}>
          <option value="high">High confidence</option>
          <option value="medium">Medium confidence</option>
          <option value="low">Low confidence</option>
        </select>
        <button className="button primary" type="submit">
          <Plus size={16} />
          Add
        </button>
      </form>
      {formError && <InlineError message={formError} actionLabel="Try again" onAction={() => setDraft({ ...draft, title: '' })} />}

      {showScopeCreepBanner && scopeGrowth > 0 && (
        <div className={`notice ${scopeCreepTone === 'danger' ? 'is-danger' : 'is-warning'}`}>
          <AlertTriangle size={17} />
          <div>
            <p>
              <strong>Scope is up {scopeGrowth}h</strong> across {metrics.addedItems.length} added item{metrics.addedItems.length === 1 ? '' : 's'}. Your
              forecast moved {metrics.forecastImpactDays} day{metrics.forecastImpactDays === 1 ? '' : 's'} later.
            </p>
          </div>
          <button className="shell-icon-button" type="button" aria-label="Dismiss for 24 hours" title="Dismiss for 24 hours" onClick={dismissCreepBanner}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="scope-switcher" role="tablist" aria-label="Scope columns">
        {columns.map((column) => (
          <button
            key={column}
            className={mobileColumn === column ? 'is-active' : ''}
            type="button"
            role="tab"
            aria-selected={mobileColumn === column}
            onClick={() => setMobileColumn(column)}
          >
            {labels[column].title}
            <span>{items.filter((item) => item.column === column).length}</span>
          </button>
        ))}
      </div>

      <div className="scope-board">
        {columns.map((column) => {
          const columnItems = items.filter((item) => item.column === column).sort((a, b) => a.rankOrder - b.rankOrder)
          const total = columnItems.reduce((sum, item) => sum + item.estimateHours, 0)
          return (
            <div
              key={column}
              className={`scope-column is-${column} ${mobileColumn === column ? 'is-mobile-active' : ''} ${dragOverColumn === column ? 'is-drag-over' : ''}`}
              onDragOver={(event) => {
                event.preventDefault()
                if (draggingItemId) setDragOverColumn(column)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragOverColumn('')
              }}
              onDrop={(event) => {
                event.preventDefault()
                dropItemIntoColumn(column)
              }}
            >
              <header className="scope-column-head">
                <div className="scope-column-title">
                  <span className={`scope-column-dot is-${column}`} aria-hidden="true" />
                  <h3>{labels[column].title}</h3>
                  <span className="scope-column-count">{columnItems.length}</span>
                  <span className="scope-column-hours">{total}h</span>
                </div>
                <p>{labels[column].description}</p>
              </header>

              <div className="scope-list">
                {columnItems.length === 0 &&
                  (column === 'ship' ? (
                    <EmptyState
                      icon={ListChecks}
                      title="Nothing in scope yet"
                      body="Add everything that must exist before you launch."
                      action={
                        <button className="button secondary" type="button" onClick={focusScopeInput}>
                          Add scope item
                        </button>
                      }
                    />
                  ) : (
                    <p className="scope-empty">Drop items here</p>
                  ))}

                {columnItems.map((item) => {
                  const done = item.status === 'done'
                  return (
                    <article
                      key={item.id}
                      className={`scope-item ${done ? 'is-done' : ''} ${draggingItemId === item.id ? 'is-dragging' : ''} ${droppedItemId === item.id ? 'is-dropped' : ''}`}
                      draggable
                      tabIndex={0}
                      onClick={() => setEditingScopeItemId(item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') setEditingScopeItemId(item.id)
                      }}
                      onDragStart={(event) => {
                        setDraggingItemId(item.id)
                        event.dataTransfer.effectAllowed = 'move'
                        event.dataTransfer.setData('text/plain', item.id)
                      }}
                      onDragEnd={clearDragState}
                    >
                      <GripVertical className="scope-item-grip" size={14} aria-hidden="true" />
                      <div className="scope-item-body">
                        <strong>
                          {done && <Check size={14} aria-hidden="true" />}
                          {item.title}
                        </strong>
                        <div className="scope-item-meta">
                          <span className="scope-item-hours">{item.estimateHours}h</span>
                          <span className={`scope-item-status is-${item.status}`}>{statusLabel[item.status]}</span>
                          {item.confidence !== 'high' && <span className={`scope-item-confidence is-${item.confidence}`}>{item.confidence === 'low' ? 'Low' : 'Medium'} confidence</span>}
                          {!item.existedAtBaseline && (
                            <span className="scope-item-added" title={item.approvedScopeChange ? 'Added after start (approved)' : 'Added after you started'}>
                              Added{item.approvedScopeChange ? ' · approved' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="scope-item-actions">
                        <button
                          className="shell-icon-button"
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            setEditingScopeItemId(item.id)
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          className="shell-icon-button scope-item-delete"
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            deleteItem(item.id)
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {editingScopeItem && (
        <Sheet title="Edit scope item" onClose={() => setEditingScopeItemId('')}>
          <ScopeItemForm item={editingScopeItem} labels={labels} updateItem={updateItem} />
        </Sheet>
      )}
    </section>
  )
}

function ScopeItemForm({
  item,
  labels,
  updateItem,
}: {
  item: ScopeItem
  labels: Record<ColumnKey, { title: string; description: string }>
  updateItem: (id: string, patch: Partial<ScopeItem>) => void
}) {
  return (
    <div className="field-grid">
      <label className="field is-wide">
        Title
        <input value={item.title} onChange={(event) => updateItem(item.id, { title: event.target.value })} />
      </label>
      <label className="field">
        Column
        <select value={item.column} onChange={(event) => updateItem(item.id, { column: event.target.value as ColumnKey })}>
          {columns.map((column) => (
            <option key={column} value={column}>
              {labels[column].title}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Status
        <select value={item.status} onChange={(event) => updateItem(item.id, { status: event.target.value as ItemStatus })}>
          <option value="not-started">Not started</option>
          <option value="in-progress">In progress</option>
          <option value="done">Done</option>
        </select>
      </label>
      <label className="field">
        Estimate (hours)
        <input type="number" min="0" value={item.estimateHours} onChange={(event) => updateItem(item.id, { estimateHours: Number(event.target.value) })} />
      </label>
      <label className="field">
        Confidence
        <select value={item.confidence} onChange={(event) => updateItem(item.id, { confidence: event.target.value as Confidence })}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      <label className="field is-wide">
        Notes
        <textarea value={item.description} placeholder="Why this belongs in this launch" onChange={(event) => updateItem(item.id, { description: event.target.value })} />
      </label>
      <div className="field is-wide">
        <label className="toggle-row">
          <span>
            Part of the original plan
            <small>Turn off for scope that was added after you started.</small>
          </span>
          <input type="checkbox" checked={item.existedAtBaseline} onChange={(event) => updateItem(item.id, { existedAtBaseline: event.target.checked })} />
        </label>
        <label className="toggle-row">
          <span>
            Approved change
            <small>Record that this added scope was agreed with the team or client.</small>
          </span>
          <input type="checkbox" checked={item.approvedScopeChange} onChange={(event) => updateItem(item.id, { approvedScopeChange: event.target.checked })} />
        </label>
      </div>
    </div>
  )
}
