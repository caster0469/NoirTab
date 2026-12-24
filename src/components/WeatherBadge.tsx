import { useEffect, useState } from 'react'
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Sun,
} from 'lucide-react'
import { getStorageItem, setStorageItem } from '../lib/storage'

export const WEATHER_CACHE_STORAGE_KEY = 'noirtab:weather-cache'
const CACHE_TTL_MS = 30 * 60 * 1000
const COORD_EPSILON = 0.0001

interface WeatherCache {
  temperature: number
  weatherCode: number
  label: string
  lat: number
  lon: number
  fetchedAt: number
}

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: unknown
    weather_code?: unknown
  }
}

interface WeatherBadgeProps {
  lat: number
  lon: number
  enabled: boolean
}

function getWeatherLabel(code: number): string {
  if (code === 0 || code === 1) {
    return 'Clear'
  }
  if (code === 2) {
    return 'Partly Cloudy'
  }
  if (code === 3) {
    return 'Cloudy'
  }
  if (code === 45 || code === 48) {
    return 'Fog'
  }
  if (code >= 51 && code <= 57) {
    return 'Drizzle'
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return 'Rain'
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return 'Snow'
  }
  if (code >= 95 && code <= 99) {
    return 'Storm'
  }
  return 'Cloudy'
}

function WeatherIcon({ code }: { code: number | null }) {
  const iconClass = 'h-3.5 w-3.5 shrink-0'

  if (code === null) {
    return <Cloud className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if (code === 0 || code === 1) {
    return <Sun className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if (code === 45 || code === 48) {
    return <CloudFog className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if (code >= 51 && code <= 57) {
    return <CloudDrizzle className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return <CloudSnow className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  if (code >= 95 && code <= 99) {
    return <CloudLightning className={iconClass} strokeWidth={1.5} aria-hidden="true" />
  }
  return <Cloud className={iconClass} strokeWidth={1.5} aria-hidden="true" />
}

function isMatchingCoords(cache: WeatherCache, lat: number, lon: number): boolean {
  return (
    Math.abs(cache.lat - lat) < COORD_EPSILON &&
    Math.abs(cache.lon - lon) < COORD_EPSILON
  )
}

function isValidWeatherCache(value: unknown): value is WeatherCache {
  if (!value || typeof value !== 'object') {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.temperature === 'number' &&
    Number.isFinite(candidate.temperature) &&
    typeof candidate.weatherCode === 'number' &&
    Number.isFinite(candidate.weatherCode) &&
    typeof candidate.label === 'string' &&
    typeof candidate.lat === 'number' &&
    Number.isFinite(candidate.lat) &&
    typeof candidate.lon === 'number' &&
    Number.isFinite(candidate.lon) &&
    typeof candidate.fetchedAt === 'number' &&
    Number.isFinite(candidate.fetchedAt)
  )
}

export function WeatherBadge({ lat, lon, enabled }: WeatherBadgeProps) {
  const [weather, setWeather] = useState<WeatherCache | null>(null)

  useEffect(() => {
    if (!enabled) {
      return
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      setWeather(null)
      return
    }

    let cancelled = false
    const controller = new AbortController()

    const loadWeather = async () => {
      const stored = await getStorageItem<unknown>(WEATHER_CACHE_STORAGE_KEY, null)
      const cached = isValidWeatherCache(stored) ? stored : null
      const coordsMatch = cached ? isMatchingCoords(cached, lat, lon) : false

      if (cached && coordsMatch && !cancelled) {
        setWeather(cached)
        if (Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
          return
        }
      } else if (!coordsMatch && !cancelled) {
        setWeather(null)
      }

      try {
        const endpoint = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(lat))}&longitude=${encodeURIComponent(String(lon))}&current=temperature_2m,weather_code&timezone=auto`
        const response = await fetch(endpoint, { signal: controller.signal })
        if (!response.ok) {
          return
        }

        const data = (await response.json()) as OpenMeteoResponse
        const temp = data.current?.temperature_2m
        const code = data.current?.weather_code
        if (typeof temp !== 'number' || !Number.isFinite(temp) || typeof code !== 'number' || !Number.isFinite(code)) {
          return
        }

        const nextCache: WeatherCache = {
          temperature: Math.round(temp),
          weatherCode: code,
          label: getWeatherLabel(code),
          lat,
          lon,
          fetchedAt: Date.now(),
        }

        if (!cancelled) {
          setWeather(nextCache)
        }
        await setStorageItem(WEATHER_CACHE_STORAGE_KEY, nextCache)
      } catch {
        // Silently ignore network or abort failures; fall back to cached value or "--°C".
      }
    }

    void loadWeather()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [enabled, lat, lon])

  if (!enabled) {
    return null
  }

  const labelText = weather ? `${weather.temperature}°C ${weather.label}` : '--°C'
  const ariaLabel = weather
    ? `Weather: ${weather.temperature} degrees Celsius, ${weather.label}`
    : 'Weather unavailable'

  return (
    <div
      className="flex h-7 items-center gap-1.5 rounded-[6px] border border-noir-border bg-noir-surface px-2.5 font-mono text-[11px] text-noir-muted tabular-nums"
      aria-label={ariaLabel}
      title={`${lat.toFixed(4)}, ${lon.toFixed(4)}`}
    >
      <WeatherIcon code={weather ? weather.weatherCode : null} />
      <span>{labelText}</span>
    </div>
  )
}
