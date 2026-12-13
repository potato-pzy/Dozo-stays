/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Dozo Stays app that serves /api/v1/website/*. */
  readonly VITE_APP_URL?: string
  /** How often an open tab re-checks the app for changes (ms). */
  readonly VITE_REFRESH_MS?: string
  /** Give up on a slow app after this long and show bundled stays (ms). */
  readonly VITE_FETCH_TIMEOUT_MS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
