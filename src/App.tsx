import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Cloud, Search, Settings } from 'lucide-react'
import { resolveCommandInput } from './lib/search'
import { getStorageBackend } from './lib/storage'

const DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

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

export function App() {
  const [now, setNow] = useState<Date>(() => new Date())
  const [query, setQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)

  const syncLabel = useMemo(() => {
    return getStorageBackend() === 'sync' ? 'Synced · Chrome' : 'Local'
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
      if (event.ctrlKey || event.metaKey || event.altKey) {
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
  }, [])

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const targetUrl = resolveCommandInput(query)
    if (targetUrl) {
      window.location.assign(targetUrl)
    }
  }

  const handleSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.currentTarget.blur()
    }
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

          <form
            onSubmit={handleSearchSubmit}
            className="w-full max-w-[560px]"
            role="search"
          >
            <label className="flex h-11 w-full items-center gap-3 rounded-[6px] border border-noir-border bg-noir-surface px-3.5 transition-colors hover:border-noir-border-hover focus-within:border-noir-border-hover">
              <Search
                className="h-4 w-4 shrink-0 text-noir-muted"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search, URL, or g: / gh: / yt: / mdn:"
                autoComplete="off"
                spellCheck={false}
                aria-label="Command search"
                className="min-w-0 flex-1 bg-transparent text-sm text-noir-text placeholder:text-noir-muted focus:outline-none"
              />
              <kbd className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[4px] border border-noir-border bg-noir-bg px-1.5 font-mono text-[11px] text-noir-muted">
                /
              </kbd>
            </label>
          </form>

          <section
            aria-label="Bookmarks"
            className="flex min-h-[120px] w-full max-w-[560px] items-center justify-center rounded-[6px] border border-noir-border bg-noir-surface px-4 py-6"
          >
            <span className="font-mono text-[11px] tracking-[0.1em] text-noir-muted uppercase">
              Bookmarks
            </span>
          </section>
        </div>
      </main>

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
