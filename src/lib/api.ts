// Client for the Dozo Stays app's read-only website feed (/api/v1/website/*).
// The app is the source of truth for listings, prices and photos; this site
// renders whatever is published there and falls back to its bundled content
// when the app cannot be reached.

import {
  isMonthly,
  type Billing,
  type Property,
  type RoomType,
} from "../data/properties"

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
    /** Beds in rooms that are in service, and beds a new tenant can take. */
    total_beds?: number
    available_beds?: number
    /** True when rooms are shared and let by the bed. */
    shared?: boolean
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
    total_beds?: number
    available_beds?: number
  }
  unit_types?: FeedUnitType[]
  whole_property_offering?: {
    availability: string
    starting_price: Price
    rates?: Price[]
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

// An app amenity only gets one of this site's feature icons when it really
// is that feature. Names decide (owners write them); a few unambiguous icons
// help when the name is unusual. Anything else keeps its own name, so the
// site never promises something the stay doesn't offer (a "Kitchen" is not
// chef-served meals, a "Desk" is not a Smart TV).
const AMENITY_BY_NAME: Array<[RegExp, string]> = [
  [/wi-?fi|internet|broadband/i, "wifi"],
  [/\b(meals?|food|breakfast|lunch|dinner|tiffin|mess|catering)\b/i, "food"],
  [/power ?backup|generator|inverter|\bups\b/i, "power"],
  [/\b(tv|television|smart ?tv)\b/i, "screen"],
  [/\b(gym|fitness)\b/i, "gym"],
  [/cctv|security|guard|surveillance/i, "cctv"],
  [/laundry|washing machine|washer/i, "laundry"],
]

const AMENITY_BY_ICON: Record<string, string> = {
  wifi: "wifi",
  "wifi-high": "wifi",
  router: "wifi",
  tv: "screen",
  "tv-minimal": "screen",
  dumbbell: "gym",
  cctv: "cctv",
  "shield-check": "cctv",
  "washing-machine": "laundry",
}

function amenityKey(amenity: Amenity): string | null {
  const byName = AMENITY_BY_NAME.find(([re]) => re.test(amenity.name))?.[1]
  if (byName) return byName
  if (/kitchen|desk|study|parking|lift|elevator/i.test(amenity.name)) {
    return null
  }
  return (amenity.icon && AMENITY_BY_ICON[amenity.icon]) || null
}

function amenityKeys(amenities: Amenity[]): string[] {
  return [
    ...new Set(
      amenities.map(amenityKey).filter((k): k is string => k !== null),
    ),
  ]
}

type ChosenPrice = {
  amount: number
  billing: Billing
}

/** The monthly price when there is one, otherwise the first listed price,
 * always with its own billing period. */
function choosePrice(prices: Price[]): ChosenPrice | null {
  const price =
    prices.find(
      (p) => p.billing_unit === "month" && p.billing_interval === 1,
    ) ?? prices[0]

  if (!price) return null

  const amount = Number(price.amount)
  if (!Number.isFinite(amount)) return null

  return {
    amount: Math.round(amount * 100) / 100,
    billing: {
      unit: price.billing_unit,
      interval: Math.max(1, price.billing_interval || 1),
    },
  }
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

function photoAlt(item: GalleryItem): string | null {
  return item.alt?.trim() || item.caption?.trim() || null
}

/**
 * "3 of 8 beds left" / "1 of 4 rooms left" / "Fully booked". Shared rooms are
 * let by the bed, single rooms by the room.
 */
export function spacesLeftLabel(
  left: number,
  total: number,
  noun: "bed" | "room",
): string {
  if (left <= 0) return "Fully booked"
  const plural = total === 1 ? noun : `${noun}s`
  return `${left} of ${total} ${plural} left`
}

function roomSpaces(unitType: FeedUnitType) {
  const inv = unitType.inventory
  // Older app versions only report rooms.
  const left = inv.available_beds ?? inv.available_units
  const total = Math.max(inv.total_beds ?? inv.total_units, left)
  const noun: "bed" | "room" = inv.shared ? "bed" : "room"
  return { left, total, noun }
}

function toRoom(unitType: FeedUnitType): RoomType | null {
  const price = choosePrice(unitType.starting_prices)
  if (price === null) return null

  const spaces = roomSpaces(unitType)
  const available = spaces.left

  return {
    slug: unitType.slug,
    name: unitType.name,
    sub: roomSub(unitType),
    // The room's own amenities, as the owner named them. Availability has
    // its own line (availabilityLabel), so it is never pushed out.
    features: unitType.amenities.map((a) => a.name).slice(0, 2),
    price: price.amount,
    billing: price.billing,
    availabilityLabel: spacesLeftLabel(spaces.left, spaces.total, spaces.noun),
    totalSpaces: spaces.total,
    spaceNoun: spaces.noun,
    icon: roomIcon(unitType),
    applyUrl: unitType.links.apply,
    available,
    gallery: unitType.gallery.map((g) => g.url),
  }
}

function wholePropertyRoom(listing: FeedListing): RoomType | null {
  const offering = listing.whole_property_offering
  if (!offering) return null

  const rates =
    offering.rates && offering.rates.length > 0
      ? offering.rates
      : [offering.starting_price]
  const price = choosePrice(rates)
  if (price === null) return null

  const available = offering.availability === "unavailable" ? 0 : 1

  return {
    slug: "entire-property",
    name: "Entire property",
    sub: listing.type_label ?? "Whole-property rental",
    features: ["Private use of the whole property"],
    price: price.amount,
    billing: price.billing,
    availabilityLabel: available > 0 ? "Available" : "Not available",
    icon: "double",
    applyUrl: listing.links.apply,
    available,
    gallery: [],
  }
}

const LADIES = /ladies|women|woman|female|girls/i

function locationLine(listing: FeedListing): string {
  const { address, city } = listing.location
  const locality = address?.split(",").pop()?.trim()

  return [locality, city].filter(Boolean).join(", ") || "Bengaluru"
}

/** Lowest monthly room price; if no room is priced monthly, the first room's
 * price with its own period. */
function startingPrice(rooms: RoomType[]): ChosenPrice | null {
  const monthly = rooms.filter((r) => isMonthly(r.billing)).map((r) => r.price)
  if (monthly.length > 0) {
    return {
      amount: Math.min(...monthly),
      billing: { unit: "month", interval: 1 },
    }
  }
  const first = rooms[0]
  return first
    ? {
        amount: first.price,
        billing: first.billing ?? { unit: "month", interval: 1 },
      }
    : null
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
  const hasRooms = rooms.length > 0

  // Whole-property listings (and hybrids) also offer the entire place.
  const whole = wholePropertyRoom(listing)
  if (whole) rooms.push(whole)
  const wholeProperty = !hasRooms && whole !== null

  const photoAlts: Record<string, string> = {}
  const collect = (items: GalleryItem[]) =>
    items.forEach((g) => {
      const alt = photoAlt(g)
      if (alt) photoAlts[g.url] = alt
    })
  collect(listing.gallery)
  for (const unitType of listing.unit_types ?? []) collect(unitType.gallery)

  const photos = [
    ...listing.gallery.map((g) => g.url),
    ...rooms.flatMap((r) => r.gallery ?? []),
  ]
  const fallback = fallbackImages[index % fallbackImages.length]
  const gallery = photos.length > 0 ? photos : [fallback]

  const isLadies = LADIES.test(
    [listing.type, listing.type_label, listing.name].filter(Boolean).join(" "),
  )
  const from = startingPrice(rooms)
  // Live availability: free beds (or rooms) across the bookable room types.
  const unitRooms = rooms.filter((r) => r.spaceNoun !== undefined)
  const spacesLeft = unitRooms.reduce((sum, r) => sum + (r.available ?? 0), 0)
  const spacesTotal = unitRooms.reduce(
    (sum, r) => sum + (r.totalSpaces ?? 0),
    0,
  )
  const noun: "bed" | "room" = unitRooms.some((r) => r.spaceNoun === "bed")
    ? "bed"
    : "room"
  const availableUnits = wholeProperty ? (whole?.available ?? 0) : spacesLeft
  const availabilityLabel = wholeProperty
    ? availableUnits > 0
      ? "Entire home available"
      : "Fully booked"
    : spacesLeftLabel(spacesLeft, spacesTotal, noun)

  return {
    id: listing.slug,
    name: listing.name,
    location: locationLine(listing),
    city: listing.location.city ?? "",
    address: [listing.location.address, listing.location.city]
      .filter(Boolean)
      .join(", "),
    price: from?.amount ?? 0,
    priceBilling: from?.billing,
    wholeProperty,
    badge: isLadies
      ? "LADIES ONLY"
      : wholeProperty
        ? "ENTIRE HOME"
        : "CO-LIVING",
    badgeColor: isLadies ? "bg-[#bb0018]" : "bg-[#434b00]",
    badgeType: isLadies ? "ladies" : "coliving",
    amenities: amenityKeys(listing.amenities).slice(0, 6),
    amenityList: listing.amenities.map((a) => ({
      key: amenityKey(a),
      name: a.name,
    })),
    image: gallery[0],
    fallbackImage: fallback,
    gallery,
    photoAlts,
    manager: `${siteName} Team`,
    overview:
      listing.description ??
      "A thoughtfully managed home with furnished rooms and a friendly resident community.",
    rooms,
    applyUrl: listing.links.apply,
    availableUnits,
    availabilityLabel,
    live: true,
  }
}
