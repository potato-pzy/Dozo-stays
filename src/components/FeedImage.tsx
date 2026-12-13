import { useState, type ImgHTMLAttributes } from "react"

type FeedImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string
  /** Bundled image shown if `src` (usually served by the app) fails to load. */
  fallback: string
}

/**
 * An <img> for pictures that come from the Dozo Stays app. If the app can't
 * serve one (asleep, storage reset, photo just removed), the visitor sees the
 * site's own image instead of a broken one. A new `src` is tried afresh.
 */
export function FeedImage({ src, fallback, ...rest }: FeedImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const usingFallback = failedSrc === src && src !== fallback

  return (
    <img
      {...rest}
      src={usingFallback ? fallback : src}
      data-fallback={usingFallback ? "" : undefined}
      onError={() => {
        if (!usingFallback) setFailedSrc(src)
      }}
    />
  )
}
