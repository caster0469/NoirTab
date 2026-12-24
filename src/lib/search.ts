interface SearchEngine {
  homeUrl: string
  searchUrl: (query: string) => string
}

const SEARCH_ENGINES: Record<string, SearchEngine> = {
  g: {
    homeUrl: 'https://www.google.com/',
    searchUrl: (query) => `https://www.google.com/search?q=${encodeURIComponent(query)}`,
  },
  gh: {
    homeUrl: 'https://github.com/',
    searchUrl: (query) => `https://github.com/search?q=${encodeURIComponent(query)}`,
  },
  yt: {
    homeUrl: 'https://www.youtube.com/',
    searchUrl: (query) => `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
  },
  mdn: {
    homeUrl: 'https://developer.mozilla.org/en-US/',
    searchUrl: (query) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(query)}`,
  },
}

const PREFIX_PATTERN = /^(g|gh|yt|mdn):(.*)$/is
const PROTOCOL_PATTERN = /^https?:\/\//i
const LOCAL_HOST_PATTERN = /^(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d{1,5})?(?:[/?#].*)?$/i
const DOMAIN_PATTERN = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?::\d{1,5})?(?:[/?#].*)?$/i

function tryParseUrl(candidate: string): string | null {
  try {
    const parsed = new URL(candidate)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function resolveCommandInput(rawInput: string): string | null {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return null
  }

  const prefixMatch = trimmed.match(PREFIX_PATTERN)
  if (prefixMatch) {
    const key = prefixMatch[1].toLowerCase()
    const query = prefixMatch[2].trim()
    const engine = SEARCH_ENGINES[key]
    return query ? engine.searchUrl(query) : engine.homeUrl
  }

  if (!/\s/.test(trimmed)) {
    if (PROTOCOL_PATTERN.test(trimmed)) {
      const parsed = tryParseUrl(trimmed)
      if (parsed) {
        return parsed
      }
    }

    if (LOCAL_HOST_PATTERN.test(trimmed)) {
      const parsed = tryParseUrl(`http://${trimmed}`)
      if (parsed) {
        return parsed
      }
    }

    if (DOMAIN_PATTERN.test(trimmed)) {
      const parsed = tryParseUrl(`https://${trimmed}`)
      if (parsed) {
        return parsed
      }
    }
  }

  return SEARCH_ENGINES.g.searchUrl(trimmed)
}
