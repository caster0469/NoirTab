import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Settings } from 'lucide-react'
import { BookmarkGrid } from './components/BookmarkGrid'
import { BookmarkModal } from './components/BookmarkModal'
import {
  isValidTaskArray,
  NOTES_STORAGE_KEY,
  NotesDrawer,
  type NoteTask,
  TASKS_STORAGE_KEY,
} from './components/NotesDrawer'
import { SearchBar } from './components/SearchBar'
import {
  type ClockFormat,
  DEFAULT_SETTINGS,
  type NoirImportData,
  type NoirSettings,
  sanitizeSettings,
  type SearchEngineKey,
  SETTINGS_STORAGE_KEY,
  SettingsModal,
} from './components/SettingsModal'
import { WEATHER_CACHE_STORAGE_KEY, WeatherBadge } from './components/WeatherBadge'
import { resolveCommandInput } from './lib/search'
import {
  getStorageBackend,
  getStorageItem,
  removeStorageItem,
  setStorageItem,
} from './lib/storage'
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

const PREFIX_PATTERN = /^(g|gh|yt|mdn):/i
const PROTOCOL_PATTERN = /^https?:\/\//i
const LOCAL_HOST_PATTERN = /^(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?(?:[/?#].*)?$/i
const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#].*)?$/i

interface BookmarkModalState {
  isOpen: boolean
  mode: 'add' | 'edit'
  bookmark: Bookmark | null
}

function formatClock(
  date: Date,
  format: ClockFormat,
  showSeconds: boolean,
): { time: string; period: string | null } {
  const rawHours = date.getHours()
  const period = format === '12h' ? (rawHours >= 12 ? 'PM' : 'AM') : null
  const displayHours = format === '12h' ? rawHours % 12 || 12 : rawHours
  const hours = format === '24h' ? String(displayHours).padStart(2, '0') : String(displayHours)
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = showSeconds ? `:${String(date.getSeconds()).padStart(2, '0')}` : ''
  return { time: `${hours}:${minutes}${seconds}`, period }
}

function formatDate(date: Date): string {
  return DATE_FORMATTER.format(date).toUpperCase()
}

function resolveWithDefaultEngine(rawInput: string, defaultEngine: SearchEngineKey): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return null
  }

  const hasExplicitPrefix = PREFIX_PATTERN.test(trimmed)
  const looksLikeUrl =
    !/\s/.test(trimmed) &&
    (PROTOCOL_PATTERN.test(trimmed) ||
      LOCAL_HOST_PATTERN.test(trimmed) ||
      DOMAIN_PATTERN.test(trimmed))

  if (hasExplicitPrefix || looksLikeUrl || defaultEngine === 'g') {
    return resolveCommandInput(trimmed)
  }

  return resolveCommandInput(`${defaultEngine}:${trimmed}`)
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
  const [settings, setSettings] = useState<NoirSettings>(DEFAULT_SETTINGS)
  const [notes, setNotes] = useState('')
  const [tasks, setTasks] = useState<NoteTask[]>([])
  const [isNotesOpen, setIsNotesOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [modalState, setModalState] = useState<BookmarkModalState>({
    isOpen: false,
    mode: 'add',
    bookmark: null,
  })
  const searchInputRef = useRef<HTMLInputElement>(null)
  const notesSaveTimerRef = useRef<number | null>(null)

  const syncLabel = useMemo(() => {
    return getStorageBackend() === 'sync' ? 'Synced · Chrome' : 'Local'
  }, [])

  useEffect(() => {
    let cancelled = false

    void Promise.all([
      getStorageItem<unknown>(BOOKMARKS_STORAGE_KEY, DEFAULT_BOOKMARKS),
      getStorageItem<unknown>(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS),
      getStorageItem<unknown>(NOTES_STORAGE_KEY, ''),
      getStorageItem<unknown>(TASKS_STORAGE_KEY, []),
    ]).then(([storedBookmarks, storedSettings, storedNotes, storedTasks]) => {
      if (cancelled) {
        return
      }
      if (isValidBookmarkArray(storedBookmarks)) {
        setBookmarks(storedBookmarks)
      }
      setSettings(sanitizeSettings(storedSettings))
      if (typeof storedNotes === 'string') {
        setNotes(storedNotes)
      }
      if (isValidTaskArray(storedTasks)) {
        setTasks(storedTasks)
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    return () => {
      if (notesSaveTimerRef.current !== null) {
        window.clearTimeout(notesSaveTimerRef.current)
      }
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
      if (modalState.isOpen || isSettingsOpen) {
        return
      }

      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'j') {
        event.preventDefault()
        setIsNotesOpen((prev) => !prev)
        return
      }

      if (event.ctrlKey || event.metaKey || event.altKey || isNotesOpen) {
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
  }, [modalState.isOpen, isSettingsOpen, isNotesOpen])

  const clearPendingNotesSave = () => {
    if (notesSaveTimerRef.current !== null) {
      window.clearTimeout(notesSaveTimerRef.current)
      notesSaveTimerRef.current = null
    }
  }

  const persistBookmarks = (next: Bookmark[]) => {
    setBookmarks(next)
    void setStorageItem(BOOKMARKS_STORAGE_KEY, next)
  }

  const handleSettingsChange = (next: NoirSettings) => {
    setSettings(next)
    void setStorageItem(SETTINGS_STORAGE_KEY, next)
  }

  const handleNotesChange = (next: string) => {
    setNotes(next)
    clearPendingNotesSave()
    notesSaveTimerRef.current = window.setTimeout(() => {
      notesSaveTimerRef.current = null
      void setStorageItem(NOTES_STORAGE_KEY, next)
    }, 300)
  }

  const handleTasksChange = (next: NoteTask[]) => {
    setTasks(next)
    void setStorageItem(TASKS_STORAGE_KEY, next)
  }

  const handleImportData = (data: NoirImportData) => {
    if (data.bookmarks) {
      persistBookmarks(data.bookmarks)
    }
    if (typeof data.notes === 'string') {
      clearPendingNotesSave()
      setNotes(data.notes)
      void setStorageItem(NOTES_STORAGE_KEY, data.notes)
    }
    if (data.tasks) {
      handleTasksChange(data.tasks)
    }
    if (data.settings) {
      handleSettingsChange(data.settings)
    }
  }

  const handleResetAll = () => {
    clearPendingNotesSave()
    setBookmarks(DEFAULT_BOOKMARKS)
    setNotes('')
    setTasks([])
    setSettings(DEFAULT_SETTINGS)
    void Promise.all([
      removeStorageItem(BOOKMARKS_STORAGE_KEY),
      removeStorageItem(NOTES_STORAGE_KEY),
      removeStorageItem(TASKS_STORAGE_KEY),
      removeStorageItem(SETTINGS_STORAGE_KEY),
      removeStorageItem(WEATHER_CACHE_STORAGE_KEY),
    ])
  }

  const handleSearchSubmit = () => {
    const targetUrl = resolveWithDefaultEngine(query, settings.defaultSearchEngine)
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

  const handleCloseModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, isOpen: false }))
  }, [])

  const handleCloseNotes = useCallback(() => {
    setIsNotesOpen(false)
  }, [])

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false)
  }, [])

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

  const clock = formatClock(now, settings.clockFormat, settings.showSeconds)

  return (
    <div className="flex h-screen w-full flex-col bg-noir-bg text-noir-text">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-noir-border px-5">
        <span className="font-mono text-xs font-medium tracking-[0.08em] text-noir-text">
          NoirTab
        </span>

        <div className="flex items-center gap-2">
          <WeatherBadge
            lat={settings.weatherLat}
            lon={settings.weatherLon}
            enabled={settings.showWeather}
          />

          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Settings"
            aria-haspopup="dialog"
            aria-expanded={isSettingsOpen}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] border border-noir-border bg-noir-surface text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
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
              {clock.time}
              {clock.period && (
                <span className="ml-2 text-lg font-normal tracking-[0.06em] text-noir-muted sm:text-xl">
                  {clock.period}
                </span>
              )}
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

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        settings={settings}
        onSettingsChange={handleSettingsChange}
        bookmarks={bookmarks}
        notes={notes}
        tasks={tasks}
        onImportData={handleImportData}
        onResetAll={handleResetAll}
      />

      <NotesDrawer
        isOpen={isNotesOpen}
        onClose={handleCloseNotes}
        notes={notes}
        onNotesChange={handleNotesChange}
        tasks={tasks}
        onTasksChange={handleTasksChange}
      />

      <footer className="flex h-10 shrink-0 items-center justify-between border-t border-noir-border px-5">
        <span className="font-mono text-[11px] text-noir-muted">
          {syncLabel}
        </span>

        <button
          type="button"
          onClick={() => setIsNotesOpen((prev) => !prev)}
          aria-expanded={isNotesOpen}
          className={[
            'h-6 cursor-pointer rounded-[6px] border px-2.5 font-mono text-[11px] transition-colors focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none',
            isNotesOpen
              ? 'border-noir-text bg-noir-surface text-noir-text'
              : 'border-noir-border bg-noir-surface text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
          ].join(' ')}
        >
          Notes
        </button>
      </footer>
    </div>
  )
}

export default App
