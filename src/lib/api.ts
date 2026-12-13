// Client for the Dozo Stays app's read-only website feed (/api/v1/website/*).
// The app is the source of truth for listings, prices and photos; this site
// renders whatever is published there and falls back to its bundled content
// when the app cannot be reached.

import type { Property, RoomType } from "../data/properties"

/** Base URL of the Dozo Stays app (Laravel), e.g. https://app.dozostays.in */
export const APP_URL = (
  import.meta.env.VITE_APP_URL as string | undefined || "http://localhost:8080"
).replace(/\/+$/, "")

export const appUrl = (path: string) =>
  `${APP_URL}${path.startsWith("/") ? path : `/${path}`}`

export type ImageSlot = "hero" | "lifestyle-dining" | "lifestyle-bedroom" | "lifestyle-security" | "lifestyle-coworking" | "kitchen-dish-primary" | "kitchen-dish-secondary" | "kitchen-banner"

export type SiteImages = Partial<Record<ImageSlot, string | null>>

export type SiteLinks = {
  login: string
  apply: string
  storefront: string
}

export type SiteInfo = {
  name: string
  currency: string
  links: SiteLinks
  images: SiteImages
}

type Price = {
  amount: string
  currency: string
  billing_interval: number
  billing_unit: "day" | "week" | "month" | "year"
  billing_label: string
}

type Amenity = {
  name: string
  icon: string | null
}

type GalleryItem = {
  url: string
  alt: string | null
  caption: string | null
  position: number
  mime_type: string
}

type FeedUnitType = {
  slug: string
  name: string
  description: string | null
  bedrooms: number | null
  bathrooms: number | null
  furnishing: string | null
  amenities: Amenity[]
  gallery: GalleryItem[]
  inventory: {
    total_units: number
    available_units: number
  }
  starting_prices: Price[]
  links: { apply: string }
}

export type FeedListing = {
  slug: string
  name: string
  type: string | null
  type_label: string | null
  rental_mode: "unit" | "whole_property" | "hybrid"
  location: {
    address: string | null
    postal_code: string | null
    city: string | null
    region: string | null
  }
  description: string | null
  amenities: Amenity[]
  gallery: GalleryItem[]
  inventory?: {
    total_units: number
    available_units: number
  }
  unit_types?: FeedUnitType[]
  whole_property_offering?: {
    availability: string
    starting_price: Price
  } | null
  links: {
    apply: string
    storefront: string
  }
}

export const defaultLinks: SiteLinks = {
  login: appUrl("/login"),
  apply: appUrl("/apply"),
  storefront: appUrl("/"),
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  // "no-cache" makes the browser revalidate with the ETag every time: the
  // app answers 304 until something changed, so polling stays cheap.
  const response = await fetch(appUrl(path), {
    headers: { Accept: "application/json" },
    cache: "no-cache",
    signal,
  })

  if (!response.ok) {
    throw new Error(`${path} responded ${response.status}`)
  }

  return (await response.json()) as T
}

export async function fetchSite(signal?: AbortSignal): Promise<SiteInfo> {
  return (await getJson<{ data: SiteInfo }>("/api/v1/website/site", signal))
    .data
}

export async function fetchListings(
  signal?: AbortSignal,
): Promise<FeedListing[]> {
  return (
    await getJson<{ data: FeedListing[] }>("/api/v1/website/listings", signal)
  ).data
}

// ─── Mapping the feed into the site's Property shape ───

// Backend AmenityIcon values → the eight amenity keys this site has icons for.
const AMENITY_BY_ICON: Record<string, string> = {
  wifi: "wifi",
  "wifi-high": "wifi",
  router: "wifi",
  utensils: "food",
  "utensils-crossed": "food",
  "cooking-pot": "food",
  "chef-hat": "food",
  "hand-platter": "food",
  coffee: "food",
  zap: "power",
  plug: "power",
  tv: "screen",
  "tv-minimal": "screen",
  monitor: "screen",
  dumbbell: "gym",
  cctv: "cctv",
  shield: "cctv",
  "shield-check": "cctv",
  lock: "cctv",
  "washing-machine": "laundry",
  building: "building",
  "building-2": "building",
}

const AMENITY_BY_NAME: Array<[RegExp, string]> = [
  [/wi-?fi|internet|broadband/i, "wifi"],
  [/food|meal|kitchen|dining|breakfast/i, "food"],
  [/power|backup|generator|inverter/i, "power"],
  [/tv|television|screen|desk|study/i, "screen"],
  [/gym|fitness/i, "gym"],
  [/cctv|security|guard|biometric/i, "cctv"],
  [/laundry|washing/i, "laundry"],
  [/lift|elevator|parking|building/i, "building"],
]

function amenityKey(amenity: Amenity): string | null {
  if (amenity.icon && AMENITY_BY_ICON[amenity.icon]) {
    return AMENITY_BY_ICON[amenity.icon]
  }

  return AMENITY_BY_NAME.find(([re]) => re.test(amenity.name))?.[1] ?? null
}

function amenityKeys(amenities: Amenity[]): string[] {
  return [
    ...new Set(
      amenities.map(amenityKey).filter((k): k is string => k !== null),
    ),
  ]
}

/** Monthly price when there is one, otherwise the first listed price. */
function monthlyAmount(prices: Price[]): number | null {
  const price =
    prices.find(
      (p) => p.billing_unit === "month" && p.billing_interval === 1,
    ) ?? prices[0]

  if (!price) return null

  const amount = Number(price.amount)
  return Number.isFinite(amount) ? Math.round(amount) : null
}

function roomIcon(unitType: FeedUnitType): RoomType["icon"] {
  const name = unitType.name.toLowerCase()

  if (/shar|twin|triple|dorm|bunk/.test(name)) return "shared"
  if (/double|queen|king|couple|deluxe/.test(name)) return "double"
  return "single"
}

function roomSub(unitType: FeedUnitType): string {
  if (unitType.description) {
    const firstSentence = unitType.description.split(/(?<=\.)\s/)[0]
    return firstSentence.length > 60
      ? `${firstSentence.slice(0, 57).trimEnd()}…`
      : firstSentence
  }

  const parts = [
    unitType.furnishing ? unitType.furnishing.replace(/_/g, " ") : null,
    unitType.bedrooms ? `${unitType.bedrooms} bed` : null,
  ].filter(Boolean)

  return parts.length > 0 ? parts.join(" · ") : "Furnished room"
}

function toRoom(unitType: FeedUnitType): RoomType | null {
  const price = monthlyAmount(unitType.starting_prices)
  if (price === null) return null

  const features = unitType.amenities.map((a) => a.name)
  const available = unitType.inventory.available_units

  return {
    name: unitType.name,
    sub: roomSub(unitType),
    features: [
      features[0] ??
        (available > 0 ? `${available} available` : "Fully booked"),
      features[1] ?? (unitType.bathrooms ? "Attached bath" : "Housekeeping"),
    ],
    price,
    icon: roomIcon(unitType),
    applyUrl: unitType.links.apply,
    available,
    gallery: unitType.gallery.map((g) => g.url),
  }
}

const LADIES = /ladies|women|woman|female|girls/i

function locationLine(listing: FeedListing): string {
  const { address, city } = listing.location
  const locality = address?.split(",").pop()?.trim()

  return [locality, city].filter(Boolean).join(", ") || "Bengaluru"
}

/**
 * Turns a published listing into the Property shape the pages already
 * render. `fallbackImages` fill in when a listing has no photos yet, so the
 * design never shows an empty card.
 */
export function toProperty(
  listing: FeedListing,
  index: number,
  fallbackImages: string[],
  siteName: string,
): Property {
  const rooms = (listing.unit_types ?? [])
    .map(toRoom)
    .filter((r): r is RoomType => r !== null)

  const wholeProperty = listing.whole_property_offering?.starting_price
  if (rooms.length === 0 && wholeProperty) {
    const price = monthlyAmount([wholeProperty])
    if (price !== null) {
      rooms.push({
        name: "Entire property",
        sub: listing.type_label ?? "Whole-property rental",
        features: ["Private use", "Managed stay"],
        price,
        icon: "double",
        applyUrl: listing.links.apply,
        available:
          listing.whole_property_offering?.availability === "unavailable"
            ? 0
            : 1,
        gallery: [],
      })
    }
  }

  const photos = [
    ...listing.gallery.map((g) => g.url),
    ...rooms.flatMap((r) => r.gallery ?? []),
  ]
  const fallback = fallbackImages[index % fallbackImages.length]
  const gallery = photos.length > 0 ? photos : [fallback]

  const isLadies = LADIES.test(
    [listing.type, listing.type_label, listing.name].filter(Boolean).join(" "),
  )
  const prices = rooms.map((r) => r.price)
  const availableUnits =
    listing.inventory?.available_units ??
    rooms.reduce((sum, r) => sum + (r.available ?? 0), 0)

  return {
    id: listing.slug,
    name: listing.name,
    location: locationLine(listing),
    city: listing.location.city ?? "",
    address: [listing.location.address, listing.location.city]
      .filter(Boolean)
      .join(", "),
    price: prices.length > 0 ? Math.min(...prices) : 0,
    badge: isLadies ? "LADIES ONLY" : "CO-LIVING",
    badgeColor: isLadies ? "bg-[#bb0018]" : "bg-[#434b00]",
    badgeType: isLadies ? "ladies" : "coliving",
    amenities: amenityKeys(listing.amenities).slice(0, 6),
    image: gallery[0],
    fallbackImage: fallback,
    gallery,
    manager: `${siteName} Team`,
    overview:
      listing.description ??
      "A thoughtfully managed home with furnished rooms, fast WiFi and a friendly resident community.",
    rooms,
    applyUrl: listing.links.apply,
    availableUnits,
    live: true,
  }
}
