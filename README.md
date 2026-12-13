# Dozo Stays — marketing website

React 19 + Vite + Tailwind CSS 4 site for Dozo Stays (Home, Stays, Stay details, Chef's Table, Co-Living, About).

## Connected to the Dozo Stays app

Stays, prices, room types, availability, property photos and the homepage / Chef's Table section images come **live from the Dozo Stays app** (repo `dozo-stays-app`) through its read-only feed:

- `GET {VITE_APP_URL}/api/v1/website/site`: business name, app links, section images
- `GET {VITE_APP_URL}/api/v1/website/listings`: published stays

Changing a photo or image in the app shows up here without a rebuild. Open tabs re-check every `VITE_REFRESH_MS` (default 30 s) and when the tab regains focus; hidden tabs don't check. Book Now, Schedule a Visit, Login and Resident Portal open the app (`/apply`, `/login`).

The site never shows a broken page when the app misbehaves:

- If the app takes longer than `VITE_FETCH_TIMEOUT_MS` (default 8 s; a sleeping host can take a minute to wake), the bundled sample stays appear, and live stays replace them as soon as the app answers.
- If the app can't be reached at all, the bundled sample stays and images (`src/data/properties.ts`, `src/img/`) are shown, marked "sample listings".
- Any image from the app that fails to load is replaced by a bundled one (`src/components/FeedImage.tsx`).

Code: `src/lib/api.ts` (feed client and mapping), `src/data/catalog.tsx` (`CatalogProvider` / `useCatalog`).

## Setup

```bash
cp .env.example .env      # set VITE_APP_URL to the app's URL
pnpm install
pnpm dev                  # http://localhost:8443
pnpm build                # dist/; VITE_* values are baked in at build time
```

## Deploying

`pnpm build` (and so `figma make deploy`) reads `VITE_APP_URL` from `.env.production`, which points at the deployed app. To build against another app, set the `VITE_APP_URL` environment variable for that build. A production build fails if `VITE_APP_URL` is missing or isn't an http(s) URL, so the site can't ship pointing at localhost.

The app must allow this site's origin: `CORS_ALLOWED_ORIGINS` in the app's environment (default `*`).

End-to-end tests for the two systems together live in the app repo (`e2e/website/`).
