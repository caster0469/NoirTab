import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import {
  BOOKMARK_ICON_OPTIONS,
  type Bookmark,
  type BookmarkIconKey,
  normalizeBookmarkUrl,
} from '../types/bookmark'
import { BookmarkIcon } from './BookmarkGrid'

interface BookmarkModalProps {
  isOpen: boolean
  mode: 'add' | 'edit'
  initialBookmark?: Bookmark | null
  onClose: () => void
  onSave: (data: Omit<Bookmark, 'id'>, existingId?: string) => void
  onDelete?: (id: string) => void
}

export function BookmarkModal({
  isOpen,
  mode,
  initialBookmark,
  onClose,
  onSave,
  onDelete,
}: BookmarkModalProps) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [icon, setIcon] = useState<BookmarkIconKey>('globe')
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const titleInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }

    if (mode === 'edit' && initialBookmark) {
      setTitle(initialBookmark.title)
      setUrl(initialBookmark.url)
      setIcon(initialBookmark.icon)
    } else {
      setTitle('')
      setUrl('')
      setIcon('globe')
    }
    setError(null)
    setConfirmingDelete(false)

    const frame = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus()
    })

    return () => {
      window.cancelAnimationFrame(frame)
    }
  }, [isOpen, mode, initialBookmark])

  useEffect(() => {
    if (!isOpen) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) {
    return null
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setError('Enter a bookmark title.')
      return
    }

    const normalizedUrl = normalizeBookmarkUrl(url)
    if (!normalizedUrl) {
      setError('Enter a valid http:// or https:// URL.')
      return
    }

    onSave(
      {
        title: trimmedTitle,
        url: normalizedUrl,
        icon,
      },
      mode === 'edit' ? initialBookmark?.id : undefined,
    )
    onClose()
  }

  const handleConfirmDelete = () => {
    if (mode === 'edit' && initialBookmark && onDelete) {
      onDelete(initialBookmark.id)
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bookmark-modal-title"
        className="w-full max-w-[380px] rounded-[6px] border border-noir-border bg-noir-surface p-5"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="bookmark-modal-title"
            className="font-mono text-xs font-medium tracking-[0.1em] text-noir-text uppercase"
          >
            {mode === 'edit' ? 'Edit Bookmark' : 'Add Bookmark'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] border border-noir-border bg-noir-bg text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bookmark-title"
              className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase"
            >
              Title
            </label>
            <input
              ref={titleInputRef}
              id="bookmark-title"
              type="text"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value)
                if (error) {
                  setError(null)
                }
              }}
              placeholder="GitHub"
              autoComplete="off"
              className="h-9 w-full rounded-[6px] border border-noir-border bg-noir-bg px-3 text-sm text-noir-text placeholder:text-noir-muted focus:border-noir-border-hover focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bookmark-url"
              className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase"
            >
              URL
            </label>
            <input
              id="bookmark-url"
              type="url"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                if (error) {
                  setError(null)
                }
              }}
              placeholder="https://example.com"
              autoComplete="off"
              spellCheck={false}
              className="h-9 w-full rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-xs text-noir-text placeholder:text-noir-muted focus:border-noir-border-hover focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
              Icon
            </span>
            <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Choose icon">
              {BOOKMARK_ICON_OPTIONS.map((option) => {
                const isSelected = icon === option.key
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={isSelected}
                    title={option.label}
                    onClick={() => setIcon(option.key)}
                    className={[
                      'flex h-10 cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                      isSelected
                        ? 'border-noir-text bg-noir-bg text-noir-text'
                        : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                    ].join(' ')}
                  >
                    <BookmarkIcon name={option.key} className="h-4 w-4" />
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[6px] border border-noir-border-hover bg-noir-bg px-3 py-2 font-mono text-[11px] text-noir-text"
            >
              {error}
            </p>
          )}

          <div className="mt-1 flex items-center justify-between gap-2 border-t border-noir-border pt-4">
            {mode === 'edit' && initialBookmark && onDelete ? (
              confirmingDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleConfirmDelete}
                    className="h-8 cursor-pointer rounded-[6px] border border-noir-text bg-noir-text px-2.5 font-mono text-[11px] font-medium text-noir-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-text"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="h-8 cursor-pointer rounded-[6px] border border-noir-border bg-noir-bg px-2.5 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-bg px-2.5 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 cursor-pointer rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 cursor-pointer rounded-[6px] border border-noir-text bg-noir-text px-3 font-mono text-[11px] font-medium text-noir-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-text"
              >
                {mode === 'edit' ? 'Save' : 'Add'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
