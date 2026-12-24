import { type DragEvent, useState } from 'react'
import {
  Bookmark as BookmarkGlyph,
  Code2,
  FileText,
  Folder,
  GitBranch,
  Globe,
  HardDrive,
  type LucideIcon,
  Mail,
  Pencil,
  Play,
  Plus,
  Terminal,
} from 'lucide-react'
import type { Bookmark, BookmarkIconKey } from '../types/bookmark'

const BOOKMARK_ICONS: Record<BookmarkIconKey, LucideIcon> = {
  'git-branch': GitBranch,
  play: Play,
  mail: Mail,
  'file-text': FileText,
  'hard-drive': HardDrive,
  terminal: Terminal,
  globe: Globe,
  code: Code2,
  folder: Folder,
  bookmark: BookmarkGlyph,
}

interface BookmarkIconProps {
  name: BookmarkIconKey
  className?: string
  strokeWidth?: number
}

export function BookmarkIcon({
  name,
  className = 'h-5 w-5',
  strokeWidth = 1.5,
}: BookmarkIconProps) {
  const Icon = BOOKMARK_ICONS[name] ?? Globe
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />
}

interface BookmarkGridProps {
  bookmarks: Bookmark[]
  onAdd: () => void
  onEdit: (bookmark: Bookmark) => void
  onReorder: (fromId: string, toId: string) => void
}

export function BookmarkGrid({ bookmarks, onAdd, onEdit, onReorder }: BookmarkGridProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverId, setDragOverId] = useState<string | null>(null)

  const clearDragState = () => {
    setDraggingId(null)
    setDragOverId(null)
  }

  const handleDragStart = (event: DragEvent<HTMLDivElement>, id: string) => {
    setDraggingId(id)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (draggingId !== targetId && dragOverId !== targetId) {
      setDragOverId(targetId)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    if (
      dragOverId === targetId &&
      !event.currentTarget.contains(event.relatedTarget as Node | null)
    ) {
      setDragOverId(null)
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>, targetId: string) => {
    event.preventDefault()
    const sourceId = draggingId || event.dataTransfer.getData('text/plain')
    if (sourceId && sourceId !== targetId) {
      onReorder(sourceId, targetId)
    }
    clearDragState()
  }

  return (
    <section
      aria-label="Bookmarks"
      className="flex w-full max-w-[560px] flex-wrap items-center justify-center gap-2"
    >
      {bookmarks.map((bookmark) => {
        const isDragging = draggingId === bookmark.id
        const isDropTarget = dragOverId === bookmark.id && draggingId !== bookmark.id

        return (
          <div
            key={bookmark.id}
            draggable
            onDragStart={(event) => handleDragStart(event, bookmark.id)}
            onDragOver={(event) => handleDragOver(event, bookmark.id)}
            onDragLeave={(event) => handleDragLeave(event, bookmark.id)}
            onDrop={(event) => handleDrop(event, bookmark.id)}
            onDragEnd={clearDragState}
            className={[
              'group relative h-[72px] w-[72px] shrink-0 rounded-[6px] border transition-colors',
              isDropTarget
                ? 'border-dashed border-noir-text bg-noir-surface'
                : 'border-noir-border bg-noir-surface hover:border-noir-border-hover',
              isDragging ? 'opacity-40' : 'opacity-100',
            ].join(' ')}
          >
            <a
              href={bookmark.url}
              draggable={false}
              title={`${bookmark.title} — ${bookmark.url}`}
              className="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-[6px] px-1.5 text-noir-muted transition-colors hover:text-noir-text focus-visible:text-noir-text focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover"
            >
              <BookmarkIcon name={bookmark.icon} className="h-[18px] w-[18px] shrink-0" />
              <span className="max-w-full truncate text-[11px] leading-tight">
                {bookmark.title}
              </span>
            </a>

            <button
              type="button"
              draggable={false}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                onEdit(bookmark)
              }}
              aria-label={`Edit ${bookmark.title}`}
              title={`Edit ${bookmark.title}`}
              className="pointer-events-none absolute top-1 right-1 flex h-4 w-4 cursor-pointer items-center justify-center rounded-[4px] border border-noir-border bg-noir-bg text-noir-muted opacity-0 transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 hover:border-noir-border-hover hover:text-noir-text focus-visible:pointer-events-auto focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:opacity-100 focus-visible:outline-none"
            >
              <Pencil className="h-2.5 w-2.5" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )
      })}

      <button
        type="button"
        onClick={onAdd}
        aria-label="Add bookmark"
        className="flex h-[72px] w-[72px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-noir-border bg-transparent px-1.5 text-noir-muted transition-colors hover:border-noir-border-hover hover:bg-noir-surface hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
      >
        <Plus className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />
        <span className="text-[11px] leading-tight">Add</span>
      </button>
    </section>
  )
}
