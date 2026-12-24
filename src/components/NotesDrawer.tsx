import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Check, Copy, Plus, Trash2, X } from 'lucide-react'

export const NOTES_STORAGE_KEY = 'noirtab:notes'
export const TASKS_STORAGE_KEY = 'noirtab:tasks'

export interface NoteTask {
  id: string
  text: string
  completed: boolean
}

export function isValidTaskArray(value: unknown): value is NoteTask[] {
  if (!Array.isArray(value)) {
    return false
  }

  return value.every((item) => {
    if (!item || typeof item !== 'object') {
      return false
    }
    const candidate = item as Record<string, unknown>
    return (
      typeof candidate.id === 'string' &&
      candidate.id.trim().length > 0 &&
      typeof candidate.text === 'string' &&
      candidate.text.trim().length > 0 &&
      typeof candidate.completed === 'boolean'
    )
  })
}

function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

interface NotesDrawerProps {
  isOpen: boolean
  onClose: () => void
  notes: string
  onNotesChange: (next: string) => void
  tasks: NoteTask[]
  onTasksChange: (next: NoteTask[]) => void
}

export function NotesDrawer({
  isOpen,
  onClose,
  notes,
  onNotesChange,
  tasks,
  onTasksChange,
}: NotesDrawerProps) {
  const [taskInput, setTaskInput] = useState('')
  const [copied, setCopied] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const copyTimerRef = useRef<number | null>(null)
  const savedTimerRef = useRef<number | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      textareaRef.current?.focus()
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current)
      }
    }
  }, [])

  const triggerSavedNotice = () => {
    setSavedNotice(true)
    if (savedTimerRef.current !== null) {
      window.clearTimeout(savedTimerRef.current)
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false)
    }, 1200)
  }

  const handleNotesChange = (value: string) => {
    onNotesChange(value)
    triggerSavedNotice()
  }

  const handleCopyNotes = async () => {
    if (!notes) {
      return
    }
    try {
      await navigator.clipboard.writeText(notes)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false)
      }, 1500)
    } catch {
      // Ignore clipboard failures silently in restricted contexts.
    }
  }

  const handleClearNotes = () => {
    if (!notes) {
      return
    }
    onNotesChange('')
    setCopied(false)
    triggerSavedNotice()
    textareaRef.current?.focus()
  }

  const handleAddTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = taskInput.trim()
    if (!trimmed) {
      return
    }
    onTasksChange([
      ...tasks,
      { id: createTaskId(), text: trimmed, completed: false },
    ])
    setTaskInput('')
  }

  const handleToggleTask = (id: string) => {
    onTasksChange(
      tasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    )
  }

  const handleDeleteTask = (id: string) => {
    onTasksChange(tasks.filter((task) => task.id !== id))
  }

  const handleClearCompleted = () => {
    onTasksChange(tasks.filter((task) => !task.completed))
  }

  const completedCount = tasks.filter((task) => task.completed).length
  const remainingCount = tasks.length - completedCount

  return (
    <div
      className={[
        'fixed inset-0 z-40 transition-opacity duration-200',
        isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
      ].join(' ')}
      aria-hidden={!isOpen}
    >
      <div
        className="absolute inset-0 bg-black/50"
        onMouseDown={onClose}
      />

      <aside
        role="dialog"
        aria-modal="false"
        aria-label="Notes and tasks"
        className={[
          'absolute top-0 right-0 flex h-full w-[360px] max-w-[calc(100vw-2rem)] flex-col border-l border-noir-border bg-noir-bg transition-[transform,visibility] duration-200 ease-out',
          isOpen ? 'visible translate-x-0' : 'invisible translate-x-full',
        ].join(' ')}
      >
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-noir-border px-4">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-xs font-medium tracking-[0.1em] text-noir-text uppercase">
              Notes
            </h2>
            <kbd className="rounded-[4px] border border-noir-border bg-noir-surface px-1.5 py-0.5 font-mono text-[10px] text-noir-muted">
              ⌘/Ctrl+J
            </kbd>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notes drawer"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] border border-noir-border bg-noir-surface text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <section
          aria-label="Scratchpad"
          className="flex min-h-0 flex-1 flex-col border-b border-noir-border p-4"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
                Scratchpad
              </span>
              {savedNotice && (
                <span className="font-mono text-[10px] text-noir-muted">
                  Saved
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[11px] text-noir-muted tabular-nums">
                {notes.length}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyNotes()}
                disabled={!notes}
                aria-label="Copy scratchpad"
                title="Copy"
                className="flex h-6 cursor-pointer items-center gap-1 rounded-[4px] border border-noir-border bg-noir-surface px-1.5 font-mono text-[10px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleClearNotes}
                disabled={!notes}
                aria-label="Clear scratchpad"
                title="Clear"
                className="flex h-6 cursor-pointer items-center gap-1 rounded-[4px] border border-noir-border bg-noir-surface px-1.5 font-mono text-[10px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            value={notes}
            onChange={(event) => handleNotesChange(event.target.value)}
            placeholder="Write quick notes..."
            spellCheck={false}
            aria-label="Scratchpad notes"
            className="min-h-0 w-full flex-1 resize-none rounded-[6px] border border-noir-border bg-noir-surface p-3 font-mono text-xs leading-relaxed text-noir-text placeholder:text-noir-muted focus:border-noir-border-hover focus:outline-none"
          />
        </section>

        <section
          aria-label="Tasks"
          className="flex min-h-0 flex-1 flex-col p-4"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
                Tasks
              </span>
              <span className="font-mono text-[11px] text-noir-muted tabular-nums">
                {remainingCount}/{tasks.length}
              </span>
            </div>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={handleClearCompleted}
                className="h-6 cursor-pointer rounded-[4px] border border-noir-border bg-noir-surface px-2 font-mono text-[10px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                Clear done ({completedCount})
              </button>
            )}
          </div>

          <form onSubmit={handleAddTask} className="mb-3 flex items-center gap-1.5">
            <input
              type="text"
              value={taskInput}
              onChange={(event) => setTaskInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing && event.key === 'Enter') {
                  event.preventDefault()
                }
              }}
              placeholder="Add a task..."
              autoComplete="off"
              aria-label="New task"
              className="h-8 min-w-0 flex-1 rounded-[6px] border border-noir-border bg-noir-surface px-2.5 text-xs text-noir-text placeholder:text-noir-muted focus:border-noir-border-hover focus:outline-none"
            />
            <button
              type="submit"
              disabled={!taskInput.trim()}
              aria-label="Add task"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-noir-border bg-noir-surface text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>

          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-[6px] border border-dashed border-noir-border">
              <p className="font-mono text-[11px] text-noir-muted">
                No tasks yet.
              </p>
            </div>
          ) : (
            <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
              {tasks.map((task) => (
                <li
                  key={task.id}
                  className="group flex items-start gap-2 rounded-[6px] border border-noir-border bg-noir-surface px-2.5 py-2 transition-colors hover:border-noir-border-hover"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleTask(task.id)}
                    aria-label={
                      task.completed
                        ? `Mark "${task.text}" incomplete`
                        : `Mark "${task.text}" complete`
                    }
                    aria-pressed={task.completed}
                    className={[
                      'mt-0.5 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[4px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                      task.completed
                        ? 'border-noir-text bg-noir-text text-noir-bg'
                        : 'border-noir-border-hover bg-noir-bg text-transparent hover:border-noir-text',
                    ].join(' ')}
                  >
                    <Check className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  </button>

                  <span
                    className={[
                      'min-w-0 flex-1 break-words text-xs leading-relaxed',
                      task.completed
                        ? 'text-noir-muted line-through'
                        : 'text-noir-text',
                    ].join(' ')}
                  >
                    {task.text}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task.id)}
                    aria-label={`Delete "${task.text}"`}
                    className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-noir-muted opacity-60 transition-opacity hover:text-noir-text hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover"
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  )
}
