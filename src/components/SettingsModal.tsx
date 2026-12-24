import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import { Download, RotateCcw, Upload, X } from 'lucide-react'
import {
  type Bookmark,
  isValidBookmarkArray,
} from '../types/bookmark'
import { isValidTaskArray, type NoteTask } from './NotesDrawer'

export const SETTINGS_STORAGE_KEY = 'noirtab:settings'

export type ClockFormat = '24h' | '12h'
export type SearchEngineKey = 'g' | 'gh' | 'yt' | 'mdn'

export interface NoirSettings {
  clockFormat: ClockFormat
  showSeconds: boolean
  showWeather: boolean
  weatherLat: number
  weatherLon: number
  defaultSearchEngine: SearchEngineKey
}

export const DEFAULT_SETTINGS: NoirSettings = {
  clockFormat: '24h',
  showSeconds: false,
  showWeather: true,
  weatherLat: 35.6895,
  weatherLon: 139.6917,
  defaultSearchEngine: 'g',
}

interface CityPreset {
  name: string
  lat: number
  lon: number
}

const CITY_PRESETS: readonly CityPreset[] = [
  { name: 'Tokyo', lat: 35.6895, lon: 139.6917 },
  { name: 'Osaka', lat: 34.6937, lon: 135.5023 },
  { name: 'London', lat: 51.5072, lon: -0.1276 },
  { name: 'New York', lat: 40.7128, lon: -74.006 },
  { name: 'SF', lat: 37.7749, lon: -122.4194 },
] as const

const SEARCH_ENGINE_OPTIONS: readonly { key: SearchEngineKey; label: string }[] = [
  { key: 'g', label: 'Google' },
  { key: 'gh', label: 'GitHub' },
  { key: 'yt', label: 'YouTube' },
  { key: 'mdn', label: 'MDN' },
] as const

const SEARCH_ENGINE_SET = new Set<string>(SEARCH_ENGINE_OPTIONS.map((item) => item.key))

function isValidLat(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -90 && value <= 90
}

function isValidLon(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= -180 && value <= 180
}

export function sanitizeSettings(value: unknown): NoirSettings {
  if (!value || typeof value !== 'object') {
    return DEFAULT_SETTINGS
  }
  const candidate = value as Record<string, unknown>

  return {
    clockFormat: candidate.clockFormat === '12h' ? '12h' : '24h',
    showSeconds: typeof candidate.showSeconds === 'boolean' ? candidate.showSeconds : DEFAULT_SETTINGS.showSeconds,
    showWeather: typeof candidate.showWeather === 'boolean' ? candidate.showWeather : DEFAULT_SETTINGS.showWeather,
    weatherLat: isValidLat(candidate.weatherLat) ? candidate.weatherLat : DEFAULT_SETTINGS.weatherLat,
    weatherLon: isValidLon(candidate.weatherLon) ? candidate.weatherLon : DEFAULT_SETTINGS.weatherLon,
    defaultSearchEngine:
      typeof candidate.defaultSearchEngine === 'string' && SEARCH_ENGINE_SET.has(candidate.defaultSearchEngine)
        ? (candidate.defaultSearchEngine as SearchEngineKey)
        : DEFAULT_SETTINGS.defaultSearchEngine,
  }
}

export interface NoirExportPayload {
  version: 1
  exportedAt: string
  bookmarks: Bookmark[]
  notes: string
  tasks: NoteTask[]
  settings: NoirSettings
}

export interface NoirImportData {
  bookmarks?: Bookmark[]
  notes?: string
  tasks?: NoteTask[]
  settings?: NoirSettings
}

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
  settings: NoirSettings
  onSettingsChange: (next: NoirSettings) => void
  bookmarks: Bookmark[]
  notes: string
  tasks: NoteTask[]
  onImportData: (data: NoirImportData) => void
  onResetAll: () => void
}

function isPresetMatch(preset: CityPreset, lat: number, lon: number): boolean {
  return Math.abs(preset.lat - lat) < 0.0001 && Math.abs(preset.lon - lon) < 0.0001
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onSettingsChange,
  bookmarks,
  notes,
  tasks,
  onImportData,
  onResetAll,
}: SettingsModalProps) {
  const [latInput, setLatInput] = useState(String(settings.weatherLat))
  const [lonInput, setLonInput] = useState(String(settings.weatherLon))
  const [coordError, setCoordError] = useState<string | null>(null)
  const [dataMessage, setDataMessage] = useState<string | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) {
      return
    }
    setLatInput(String(settings.weatherLat))
    setLonInput(String(settings.weatherLon))
    setCoordError(null)
    setDataMessage(null)
    setConfirmingReset(false)
  }, [isOpen, settings.weatherLat, settings.weatherLon])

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

  const handleSelectPreset = (preset: CityPreset) => {
    setLatInput(String(preset.lat))
    setLonInput(String(preset.lon))
    setCoordError(null)
    onSettingsChange({
      ...settings,
      weatherLat: preset.lat,
      weatherLon: preset.lon,
    })
  }

  const handleApplyCoords = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedLat = Number(latInput.trim())
    const parsedLon = Number(lonInput.trim())

    if (!latInput.trim() || !isValidLat(parsedLat)) {
      setCoordError('Latitude must be between -90 and 90.')
      return
    }
    if (!lonInput.trim() || !isValidLon(parsedLon)) {
      setCoordError('Longitude must be between -180 and 180.')
      return
    }

    setCoordError(null)
    onSettingsChange({
      ...settings,
      weatherLat: parsedLat,
      weatherLon: parsedLon,
    })
    setDataMessage('Coordinates updated.')
  }

  const handleExport = () => {
    const payload: NoirExportPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      bookmarks,
      notes,
      tasks,
      settings,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const dateStamp = new Date().toISOString().slice(0, 10)
    link.href = url
    link.download = `noirtab-backup-${dateStamp}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setDataMessage('Exported JSON backup.')
  }

  const handleImportClick = () => {
    fileInputRef.current?.click()
  }

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as unknown
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setDataMessage('Invalid JSON backup file.')
        return
      }

      const record = parsed as Record<string, unknown>
      const imported: NoirImportData = {}
      let count = 0

      if ('bookmarks' in record && isValidBookmarkArray(record.bookmarks)) {
        imported.bookmarks = record.bookmarks
        count += 1
      }
      if ('notes' in record && typeof record.notes === 'string') {
        imported.notes = record.notes
        count += 1
      }
      if ('tasks' in record && isValidTaskArray(record.tasks)) {
        imported.tasks = record.tasks
        count += 1
      }
      if ('settings' in record && record.settings && typeof record.settings === 'object') {
        imported.settings = sanitizeSettings(record.settings)
        count += 1
      }

      if (count === 0) {
        setDataMessage('No valid NoirTab data found in file.')
        return
      }

      onImportData(imported)
      setConfirmingReset(false)
      setDataMessage('Imported JSON backup.')
    } catch {
      setDataMessage('Failed to read JSON file.')
    }
  }

  const handleResetConfirm = () => {
    onResetAll()
    setConfirmingReset(false)
    setCoordError(null)
    setDataMessage('All data reset to defaults.')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="flex max-h-[calc(100vh-2rem)] w-full max-w-[420px] flex-col overflow-hidden rounded-[6px] border border-noir-border bg-noir-surface"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-noir-border px-5 py-3.5">
          <h2
            id="settings-modal-title"
            className="font-mono text-xs font-medium tracking-[0.1em] text-noir-text uppercase"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-[4px] border border-noir-border bg-noir-bg text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5">
          {/* Clock */}
          <section className="flex flex-col gap-3">
            <h3 className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
              Clock
            </h3>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-noir-text">Format</span>
              <div className="grid grid-cols-2 gap-1" role="group" aria-label="Clock format">
                {(['24h', '12h'] as const).map((format) => {
                  const isActive = settings.clockFormat === format
                  return (
                    <button
                      key={format}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onSettingsChange({ ...settings, clockFormat: format })}
                      className={[
                        'h-7 min-w-[52px] cursor-pointer rounded-[6px] border px-2.5 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                        isActive
                          ? 'border-noir-text bg-noir-text font-medium text-noir-bg'
                          : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                      ].join(' ')}
                    >
                      {format}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-noir-text">Show seconds</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showSeconds}
                onClick={() => onSettingsChange({ ...settings, showSeconds: !settings.showSeconds })}
                className={[
                  'h-7 min-w-[52px] cursor-pointer rounded-[6px] border px-2.5 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                  settings.showSeconds
                    ? 'border-noir-text bg-noir-text font-medium text-noir-bg'
                    : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                ].join(' ')}
              >
                {settings.showSeconds ? 'ON' : 'OFF'}
              </button>
            </div>
          </section>

          {/* Weather */}
          <section className="flex flex-col gap-3 border-t border-noir-border pt-4">
            <h3 className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
              Weather
            </h3>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-noir-text">Show weather</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.showWeather}
                onClick={() => onSettingsChange({ ...settings, showWeather: !settings.showWeather })}
                className={[
                  'h-7 min-w-[52px] cursor-pointer rounded-[6px] border px-2.5 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                  settings.showWeather
                    ? 'border-noir-text bg-noir-text font-medium text-noir-bg'
                    : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                ].join(' ')}
              >
                {settings.showWeather ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Preset cities">
              {CITY_PRESETS.map((preset) => {
                const isSelected = isPresetMatch(preset, settings.weatherLat, settings.weatherLon)
                return (
                  <button
                    key={preset.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPreset(preset)}
                    className={[
                      'h-6 cursor-pointer rounded-[4px] border px-2 font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                      isSelected
                        ? 'border-noir-text bg-noir-bg text-noir-text'
                        : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                    ].join(' ')}
                  >
                    {preset.name}
                  </button>
                )
              })}
            </div>

            <form onSubmit={handleApplyCoords} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2" noValidate>
              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-noir-muted uppercase">Lat</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={latInput}
                  onChange={(event) => {
                    setLatInput(event.target.value)
                    if (coordError) {
                      setCoordError(null)
                    }
                  }}
                  aria-label="Weather latitude"
                  className="h-8 w-full rounded-[6px] border border-noir-border bg-noir-bg px-2.5 font-mono text-xs text-noir-text focus:border-noir-border-hover focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-[10px] text-noir-muted uppercase">Lon</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={lonInput}
                  onChange={(event) => {
                    setLonInput(event.target.value)
                    if (coordError) {
                      setCoordError(null)
                    }
                  }}
                  aria-label="Weather longitude"
                  className="h-8 w-full rounded-[6px] border border-noir-border bg-noir-bg px-2.5 font-mono text-xs text-noir-text focus:border-noir-border-hover focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="h-8 cursor-pointer rounded-[6px] border border-noir-border bg-noir-bg px-2.5 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                Apply
              </button>
            </form>

            {coordError && (
              <p role="alert" className="font-mono text-[11px] text-noir-text">
                {coordError}
              </p>
            )}
          </section>

          {/* Search Engine */}
          <section className="flex flex-col gap-3 border-t border-noir-border pt-4">
            <h3 className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
              Default Search
            </h3>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Default search engine">
              {SEARCH_ENGINE_OPTIONS.map((option) => {
                const isActive = settings.defaultSearchEngine === option.key
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onSettingsChange({ ...settings, defaultSearchEngine: option.key })}
                    className={[
                      'h-8 cursor-pointer rounded-[6px] border font-mono text-[11px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-border-hover',
                      isActive
                        ? 'border-noir-text bg-noir-text font-medium text-noir-bg'
                        : 'border-noir-border bg-noir-bg text-noir-muted hover:border-noir-border-hover hover:text-noir-text',
                    ].join(' ')}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </section>

          {/* Data Management */}
          <section className="flex flex-col gap-3 border-t border-noir-border pt-4">
            <h3 className="font-mono text-[11px] tracking-[0.06em] text-noir-muted uppercase">
              Data
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                <Download className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Export JSON</span>
              </button>

              <button
                type="button"
                onClick={handleImportClick}
                className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Import JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(event) => void handleImportFile(event)}
                className="hidden"
                aria-hidden="true"
              />
            </div>

            {confirmingReset ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetConfirm}
                  className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-noir-text bg-noir-text px-3 font-mono text-[11px] font-medium text-noir-bg transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-noir-text"
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="h-8 cursor-pointer rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setConfirmingReset(true)
                  setDataMessage(null)
                }}
                className="flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-bg px-3 font-mono text-[11px] text-noir-muted transition-colors hover:border-noir-border-hover hover:text-noir-text focus-visible:border-noir-border-hover focus-visible:text-noir-text focus-visible:outline-none"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Reset all data</span>
              </button>
            )}

            {dataMessage && (
              <p
                role="status"
                className="rounded-[6px] border border-noir-border bg-noir-bg px-3 py-2 font-mono text-[11px] text-noir-muted"
              >
                {dataMessage}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
