import { useEffect, useMemo, useRef, useState } from 'react'
import { Cloud, Settings } from 'lucide-react'
import { BookmarkGrid } from './components/BookmarkGrid'
import { BookmarkModal } from './components/BookmarkModal'
import { SearchBar } from './components/SearchBar'
import { resolveCommandInput } from './lib/search'
import { getStorageBackend, getStorageItem, setStorageItem } from './lib/storage'
import {
  BOOKMARKS_STORAGE_KEY,
  type Bookmark,
  DEFAULT_BOOKMARKS,
  isValidBookmarkArray,
} from './types/bookmark'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

interface BookmarkModalState {
  isOpen: boolean
  mode: 'add' | 'edit'
  bookmark: Bookmark | null
}

function formatClock(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

function formatDate(date: Date): string {
  return DATE_FORMATTER.format(date).toUpperCase()
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tagName = target.tagName
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  )
}

function createBookmarkId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function App() {
  const [now, setNow] = useState<Date>(() => new Date())
  const [query, setQuery] = useState('')
  const [bookmarks, setBookmarks] = useState<Bookmark[]>(DEFAULT_BOOKMARKS)
  const [modalState, setModalState] = useState<BookmarkModalState>({
    isOpen: false,
    mode: 'add',
    bookmark: null,
  })
  const searchInputRef = useRef<HTMLInputElement>(null)

  const syncLabel = useMemo(() => {
    return getStorageBackend() === 'sync' ? 'Synced · Chrome' : 'Local'
  }, [])

  useEffect(() => {
    let cancelled = false

    void getStorageItem<unknown>(BOOKMARKS_STORAGE_KEY, DEFAULT_BOOKMARKS).then((stored) => {
      if (cancelled) {
        return
      }
      if (isValidBookmarkArray(stored)) {
        setBookmarks(stored)
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
    }, 1000)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || modalState.isOpen) {
        return
      }

      if (event.key === '/' && !isEditableTarget(event.target)) {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [modalState.isOpen])

  const persistBookmarks = (next: Bookmark[]) => {
    setBookmarks(next)
    void setStorageItem(BOOKMARKS_STORAGE_KEY, next)
  }

  const handleSearchSubmit = () => {
    const targetUrl = resolveCommandInput(query)
    if (targetUrl) {
      window.location.assign(targetUrl)
    }
  }

  const handleOpenBookmark = (bookmark: Bookmark) => {
    window.location.assign(bookmark.url)
  }

  const handleOpenAddModal = () => {
    setModalState({ isOpen: true, mode: 'add', bookmark: null })
  }

  const handleOpenEditModal = (bookmark: Bookmark) => {
    setModalState({ isOpen: true, mode: 'edit', bookmark })
  }

  const handleCloseModal = () => {
    setModalState((prev) => ({ ...prev, isOpen: false }))
  }

  const handleSaveBookmark = (data: Omit<Bookmark, 'id'>, existingId?: string) => {
    if (existingId) {
      const next = bookmarks.map((item) =>
        item.id === existingId ? { ...item, ...data } : item,
      )
      persistBookmarks(next)
      return
    }

    const next = [...bookmarks, { id: createBookmarkId(), ...data }]
    persistBookmarks(next)
  }

  const handleDeleteBookmark = (id: string) => {
    const next = bookmarks.filter((item) => item.id !== id)
    persistBookmarks(next)
  }

  const handleReorderBookmarks = (fromId: string, toId: string) => {
    const fromIndex = bookmarks.findIndex((item) => item.id === fromId)
    const toIndex = bookmarks.findIndex((item) => item.id === toId)
    if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) {
      return
    }

    const next = [...bookmarks]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    persistBookmarks(next)
  }

  return (
    <div className="flex h-screen w-full flex-col bg-noir-bg text-noir-text">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-noir-border px-5">
        <span className="font-mono text-xs font-medium tracking-[0.08em] text-noir-text">
          NoirTab
        </span>

        <div className="flex items-center gap-2">
          <div
            className="flex h-7 items-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-surface px-2.5 font-mono text-[11px] text-noir-muted"
            aria-label="Weather placeholder"
          >
            <Cloud className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            <span>--°C</span>
          </div>

          <button
            type="button"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] border border-noir-border bg-noir-surface text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
            aria-label="Settings"
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="flex w-full max-w-[560px] flex-col items-center gap-10">
          <div className="flex flex-col items-center gap-2 text-center select-none">
            <time
              dateTime={now.toISOString()}
              className="font-mono text-6xl font-medium tracking-[-0.04em] text-noir-text tabular-nums sm:text-7xl"
            >
              {formatClock(now)}
            </time>
            <p className="font-mono text-xs tracking-[0.16em] text-noir-muted">
              {formatDate(now)}
            </p>
          </div>

          <SearchBar
            inputRef={searchInputRef}
            query={query}
            onQueryChange={setQuery}
            bookmarks={bookmarks}
            onSubmit={handleSearchSubmit}
            onOpenBookmark={handleOpenBookmark}
          />

          <BookmarkGrid
            bookmarks={bookmarks}
            onAdd={handleOpenAddModal}
            onEdit={handleOpenEditModal}
            onReorder={handleReorderBookmarks}
          />
        </div>
      </main>

      <BookmarkModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        initialBookmark={modalState.bookmark}
        onClose={handleCloseModal}
        onSave={handleSaveBookmark}
        onDelete={handleDeleteBookmark}
      />

      <footer className="flex h-10 shrink-0 items-center justify-between border-t border-noir-border px-5">
        <span className="font-mono text-[11px] text-noir-muted">
          {syncLabel}
        </span>

        <button
          type="button"
          className="h-6 cursor-pointer rounded-[6px] border border-noir-border bg-noir-surface px-2.5 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
        >
          Notes
        </button>
      </footer>
    </div>
  )
}

export default App
