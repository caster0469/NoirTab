export type BookmarkIconKey =
  | 'git-branch'
  | 'play'
  | 'mail'
  | 'file-text'
  | 'hard-drive'
  | 'terminal'
  | 'globe'
  | 'code'
  | 'folder'
  | 'bookmark'

export interface Bookmark {
  id: string
  title: string
  url: string
  icon: BookmarkIconKey
}

export interface BookmarkIconOption {
  key: BookmarkIconKey
  label: string
}

export const BOOKMARKS_STORAGE_KEY = 'noirtab:bookmarks'

export const BOOKMARK_ICON_OPTIONS: readonly BookmarkIconOption[] = [
  { key: 'git-branch', label: 'Git' },
  { key: 'play', label: 'Video' },
  { key: 'mail', label: 'Mail' },
  { key: 'file-text', label: 'Docs' },
  { key: 'hard-drive', label: 'Drive' },
  { key: 'terminal', label: 'Terminal' },
  { key: 'globe', label: 'Web' },
  { key: 'code', label: 'Code' },
  { key: 'folder', label: 'Folder' },
  { key: 'bookmark', label: 'Bookmark' },
] as const

export const DEFAULT_BOOKMARKS: Bookmark[] = [
  {
    id: 'github',
    title: 'GitHub',
    url: 'https://github.com',
    icon: 'git-branch',
  },
  {
    id: 'youtube',
    title: 'YouTube',
    url: 'https://www.youtube.com',
    icon: 'play',
  },
  {
    id: 'gmail',
    title: 'Gmail',
    url: 'https://mail.google.com',
    icon: 'mail',
  },
  {
    id: 'docs',
    title: 'Docs',
    url: 'https://docs.google.com',
    icon: 'file-text',
  },
  {
    id: 'drive',
    title: 'Drive',
    url: 'https://drive.google.com',
    icon: 'hard-drive',
  },
  {
    id: 'localhost',
    title: 'Localhost',
    url: 'http://localhost:3000',
    icon: 'terminal',
  },
]

const ICON_KEY_SET = new Set<string>(BOOKMARK_ICON_OPTIONS.map((option) => option.key))
const PROTOCOL_PATTERN = /^[a-z][a-z\d+.-]*:\/\//i
const LOCAL_HOST_PATTERN = /^(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?(?:[/?#].*)?$/i

export function isBookmarkIconKey(value: unknown): value is BookmarkIconKey {
  return typeof value === 'string' && ICON_KEY_SET.has(value)
}

export function normalizeBookmarkUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed || /\s/.test(trimmed)) {
    return null
  }

  let candidate = trimmed
  if (!PROTOCOL_PATTERN.test(trimmed)) {
    candidate = LOCAL_HOST_PATTERN.test(trimmed) ? `http://${trimmed}` : `https://${trimmed}`
  }

  try {
    const parsed = new URL(candidate)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export function isValidBookmarkArray(value: unknown): value is Bookmark[] {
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
      typeof candidate.title === 'string' &&
      candidate.title.trim().length > 0 &&
      typeof candidate.url === 'string' &&
      candidate.url.trim().length > 0 &&
      isBookmarkIconKey(candidate.icon)
    )
  })
}
