import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  defaultLinks,
  fetchListings,
  fetchSite,
  toProperty,
  type FeedListing,
  type ImageSlot,
  type SiteInfo,
  type SiteLinks,
} from "../lib/api"
import {
  fallbackHouseImages,
  properties as sampleProperties,
  type Property,
} from "./properties"

/**
 * - "loading": first fetch in flight (pages show placeholders meanwhile)
 * - "live": data comes from the app
 * - "offline": the app could not be reached; bundled sample data is shown
 */
export type CatalogStatus = "loading" | "live" | "offline"

type Catalog = {
  status: CatalogStatus
  properties: Property[]
  links: SiteLinks
  siteName: string
  /** Backend image for a section slot, or the bundled default. */
  image: (slot: ImageSlot, fallback: string) => string
  refresh: () => Promise<void>
}

const REFRESH_MS = Number(import.meta.env.VITE_REFRESH_MS ?? 30_000)
// A sleeping app host (e.g. Render's free plan) can take a minute to wake:
// stop waiting after this long, show the bundled stays, and keep retrying.
const TIMEOUT_MS = Number(import.meta.env.VITE_FETCH_TIMEOUT_MS ?? 8_000)
const RETRY_MS = Math.min(REFRESH_MS, 10_000)
// On a slow connection a fixed timeout would abort every retry the same way,
// so each consecutive failure waits twice as long, up to this cap.
const MAX_TIMEOUT_MS = Math.max(TIMEOUT_MS, 20_000)

const CatalogContext = createContext<Catalog | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CatalogStatus>("loading")
  const [site, setSite] = useState<SiteInfo | null>(null)
  const [listings, setListings] = useState<FeedListing[] | null>(null)
  const inFlight = useRef<AbortController | null>(null)
  const failures = useRef(0)

  /** true: live data loaded, false: failed, null: superseded by a newer call. */
  const load = useCallback(async (): Promise<boolean | null> => {
    inFlight.current?.abort()
    const controller = new AbortController()
    inFlight.current = controller
    let timedOut = false
    const timeout = Math.min(TIMEOUT_MS * 2 ** failures.current, MAX_TIMEOUT_MS)
    const timer = window.setTimeout(() => {
      timedOut = true
      controller.abort()
    }, timeout)

    try {
      const [nextSite, nextListings] = await Promise.all([
        fetchSite(controller.signal),
        fetchListings(controller.signal),
      ])

      setSite(nextSite)
      setListings(nextListings)
      setStatus("live")
      failures.current = 0
      return true
    } catch (error) {
      if (controller.signal.aborted && !timedOut) return null
      failures.current += 1
      console.warn(
        "[dozo] app feed unavailable, showing bundled content",
        error,
      )
      // Keep the last good data if we had it; otherwise fall back.
      setStatus((current) => (current === "live" ? "live" : "offline"))
      return false
    } finally {
      window.clearTimeout(timer)
      if (inFlight.current === controller) inFlight.current = null
    }
  }, [])

  const refresh = useCallback(async () => {
    await load()
  }, [load])

  useEffect(() => {
    let timer: number | undefined
    let stopped = false

    // Pick up changes made in the app while this tab stays open: re-check
    // every REFRESH_MS (sooner after a failure), never while it is hidden.
    const run = async () => {
      window.clearTimeout(timer)
      const loaded = await load()
      if (stopped || loaded === null) return
      timer = window.setTimeout(tick, loaded ? REFRESH_MS : RETRY_MS)
    }
    const tick = () => {
      if (document.visibilityState === "visible") void run()
      // Hidden: wait for the tab to come back (onVisible) instead.
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") void run()
    }

    void run()
    window.addEventListener("focus", onVisible)
    document.addEventListener("visibilitychange", onVisible)

    return () => {
      stopped = true
      window.clearTimeout(timer)
      window.removeEventListener("focus", onVisible)
      document.removeEventListener("visibilitychange", onVisible)
      inFlight.current?.abort()
    }
  }, [load])

  const value = useMemo<Catalog>(() => {
    const siteName = site?.name || "Dozo Stays"
    // Sample stays only stand in when the app is unreachable; while the
    // first request is in flight pages show placeholders instead, so no one
    // clicks a sample stay that is about to disappear.
    const properties =
      listings !== null
        ? listings.map((listing, i) =>
            toProperty(listing, i, fallbackHouseImages, siteName),
          )
        : status === "offline"
          ? sampleProperties
          : []

    return {
      status,
      properties,
      links: site?.links ?? defaultLinks,
      siteName,
      image: (slot, fallback) => site?.images[slot] || fallback,
      refresh,
    }
  }, [status, site, listings, refresh])

  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  )
}

export function useCatalog(): Catalog {
  const catalog = useContext(CatalogContext)

  if (!catalog) {
    throw new Error("useCatalog must be used inside <CatalogProvider>")
  }

  return catalog
}

/** Apply link with an optional "visit" intent (pre-fills a visit request). */
export function applyLink(base: string, intent?: "visit"): string {
  if (!intent) return base
  const url = new URL(base)
  url.searchParams.set("intent", intent)
  return url.toString()
}
