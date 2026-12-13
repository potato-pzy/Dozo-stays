import { useEffect, useState, type ImgHTMLAttributes } from "react"

type FeedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string
  /** Bundled image shown if `src` (usually served by the app) fails to load. */
  fallback: string
}

/** Waits before trying a failed photo again (a busy or waking app, a
 * rate-limited burst) before settling on the fallback for good. */
const RETRY_DELAYS_MS = [3_000, 10_000]

function withRetry(src: string, attempt: number): string {
  try {
    const url = new URL(src, window.location.href)
    url.searchParams.set("retry", String(attempt))
    return url.toString()
  } catch {
    return src
  }
}

type LoadState = {
  src: string
  failed: boolean
  /** URL of a later attempt that did load. */
  recovered: string | null
  /** No more retries: the recovered copy failed too. */
  done: boolean
}

const fresh = (src: string): LoadState => ({
  src,
  failed: false,
  recovered: null,
  done: false,
})

/**
 * An <img> for pictures that come from the Dozo Stays app. If the app can't
 * serve one (asleep, busy, storage reset, photo just removed), the visitor
 * sees the site's own image instead of a broken one, while the photo is
 * quietly tried again a couple of times off-screen and swapped in if it
 * loads. A new `src` is tried afresh. Lazy-loaded by default; pass
 * loading="eager" for the photo a page opens on.
 */
export function FeedImage({
  src,
  fallback,
  loading = "lazy",
  decoding = "async",
  ...rest
}: FeedImageProps) {
  const [state, setState] = useState<LoadState>(() => fresh(src))

  const current = state.src === src ? state : fresh(src)
  if (state.src !== src) setState(current)

  const usingFallback =
    current.failed && current.recovered === null && src !== fallback
  const retrying = usingFallback && !current.done

  useEffect(() => {
    if (!retrying) return

    let cancelled = false
    let attempt = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const scheduleNext = () => {
      if (cancelled || attempt >= RETRY_DELAYS_MS.length) return
      const delay = RETRY_DELAYS_MS[attempt]
      attempt += 1
      const url = withRetry(src, attempt)

      timer = setTimeout(() => {
        const probe = new Image()
        probe.onload = () => {
          if (cancelled) return
          setState((s) => (s.src === src ? { ...s, recovered: url } : s))
        }
        probe.onerror = scheduleNext
        probe.src = url
      }, delay)
    }

    scheduleNext()

    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [retrying, src])

  return (
    <img
      {...rest}
      loading={loading}
      decoding={decoding}
      src={usingFallback ? fallback : (current.recovered ?? src)}
      data-fallback={usingFallback ? "" : undefined}
      onError={() => {
        if (usingFallback) return
        setState({
          src,
          failed: true,
          recovered: null,
          // If even the copy that loaded off-screen fails here, stop.
          done: current.recovered !== null,
        })
      }}
    />
  )
}
