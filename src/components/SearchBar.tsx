import {
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  useMemo,
  useState,
} from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import type { Bookmark } from '../types/bookmark'
import { BookmarkIcon } from './BookmarkGrid'

interface SearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  query: string
  onQueryChange: (value: string) => void
  bookmarks: Bookmark[]
  onSubmit: () => void
  onOpenBookmark: (bookmark: Bookmark) => void
}

function formatDisplayUrl(rawUrl: string): string {
  return rawUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

export function SearchBar({
  inputRef,
  query,
  onQueryChange,
  bookmarks,
  onSubmit,
  onOpenBookmark,
}: SearchBarProps) {
  const [isFocused, setIsFocused] = useState(false)
  const [isDismissed, setIsDismissed] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const trimmedQuery = query.trim().toLowerCase()

  const matches = useMemo(() => {
    if (!trimmedQuery) {
      return []
    }

    return bookmarks
      .filter((bookmark) => {
        const title = bookmark.title.toLowerCase()
        const url = bookmark.url.toLowerCase()
        return title.includes(trimmedQuery) || url.includes(trimmedQuery)
      })
      .sort((a, b) => {
        const aTitle = a.title.toLowerCase()
        const bTitle = b.title.toLowerCase()
        const aPrefix = aTitle.startsWith(trimmedQuery) ? 0 : 1
        const bPrefix = bTitle.startsWith(trimmedQuery) ? 0 : 1
        return aPrefix - bPrefix
      })
      .slice(0, 6)
  }, [bookmarks, trimmedQuery])

  const showSuggestions = isFocused && !isDismissed && matches.length > 0

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (showSuggestions && activeIndex >= 0 && activeIndex < matches.length) {
      onOpenBookmark(matches[activeIndex])
      return
    }
    onSubmit()
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return
    }

    if (event.key === 'ArrowDown' && matches.length > 0) {
      event.preventDefault()
      setIsDismissed(false)
      setActiveIndex((prev) => (prev < 0 ? 0 : (prev + 1) % matches.length))
      return
    }

    if (event.key === 'ArrowUp' && matches.length > 0) {
      event.preventDefault()
      setIsDismissed(false)
      setActiveIndex((prev) => (prev < 0 ? matches.length - 1 : (prev - 1 + matches.length) % matches.length))
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      if (showSuggestions) {
        setIsDismissed(true)
        setActiveIndex(-1)
      } else {
        event.currentTarget.blur()
      }
    }
  }

  const activeOptionId =
    showSuggestions && activeIndex >= 0 && activeIndex < matches.length
      ? `bookmark-suggestion-${matches[activeIndex].id}`
      : undefined

  return (
    <div className="relative w-full max-w-[560px]">
      <form onSubmit={handleFormSubmit} className="w-full" role="search">
        <label className="flex h-11 w-full items-center gap-3 rounded-[6px] border border-noir-border bg-noir-surface px-3.5 transition-colors hover:border-noir-border-hover focus-within:border-noir-border-hover">
          <Search
            className="h-4 w-4 shrink-0 text-noir-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              onQueryChange(event.target.value)
              setIsDismissed(false)
              setActiveIndex(-1)
            }}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false)
              setActiveIndex(-1)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search, URL, or g: / gh: / yt: / mdn:"
            autoComplete="off"
            spellCheck={false}
            role="combobox"
            aria-label="Command search"
            aria-expanded={showSuggestions}
            aria-controls={showSuggestions ? 'bookmark-suggestions' : undefined}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            className="min-w-0 flex-1 bg-transparent text-sm text-noir-text placeholder:text-noir-muted focus:outline-none"
          />
          <kbd className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[4px] border border-noir-border bg-noir-bg px-1.5 font-mono text-[11px] text-noir-muted">
            /
          </kbd>
        </label>
      </form>

      {showSuggestions && (
        <ul
          id="bookmark-suggestions"
          role="listbox"
          aria-label="Matching bookmarks"
          className="absolute top-full right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-[6px] border border-noir-border bg-noir-surface"
        >
          {matches.map((bookmark, index) => {
            const isActive = index === activeIndex
            return (
              <li
                key={bookmark.id}
                id={`bookmark-suggestion-${bookmark.id}`}
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault()
                }}
                onClick={() => onOpenBookmark(bookmark)}
                className={[
                  'flex h-9 cursor-pointer items-center justify-between gap-3 border-b border-noir-border px-3.5 transition-colors last:border-b-0',
                  isActive
                    ? 'bg-noir-bg text-noir-text'
                    : 'bg-noir-surface text-noir-muted hover:bg-noir-bg hover:text-noir-text',
                ].join(' ')}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <BookmarkIcon name={bookmark.icon} className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate text-sm">{bookmark.title}</span>
                </span>
                <span className="flex min-w-0 items-center gap-2">
                  <span className="max-w-[200px] truncate font-mono text-[11px] text-noir-muted">
                    {formatDisplayUrl(bookmark.url)}
                  </span>
                  {isActive && (
                    <CornerDownLeft
                      className="h-3 w-3 shrink-0 text-noir-muted"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
