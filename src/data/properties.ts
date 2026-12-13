import house1 from "../img/Houses/House1.png"
import house2 from "../img/Houses/House 2.png"
import house3 from "../img/Houses/House 3.png"
import house4 from "../img/Houses/House4.png"
import house5 from "../img/Houses/House5.png"
import house6 from "../img/Houses/House6.png"
import bedroomImg from "../img/productive & peace/bedroom.png"
import diningImg from "../img/productive & peace/dining.png"
import coworkingImg from "../img/productive & peace/coworking.png"

/** How often a price is charged. Bundled sample prices are monthly. */
export type Billing = {
  unit: "day" | "week" | "month" | "year"
  interval: number
}

export type RoomType = {
  /** Public slug from the app; samples fall back to the name. */
  slug?: string
  name: string
  sub: string
  features: string[]
  price: number
  /** Billing period of `price`; missing means monthly. */
  billing?: Billing
  /** Text for the availability line, e.g. "3 available" or "Fully booked". */
  availabilityLabel?: string
  icon: "single" | "shared" | "double"
  /** App deep link that starts an application for this room type. */
  applyUrl?: string
  /** Free beds (shared rooms) or rooms (single rooms) a new tenant can take. */
  available?: number
  /** All beds or rooms of this type that are in service. */
  totalSpaces?: number
  spaceNoun?: "bed" | "room"
  gallery?: string[]
}

export type Property = {
  /** Public slug from the app, or "1".."9" for the bundled sample data. */
  id: string
  name: string
  location: string
  /** City for the Location filter. */
  city: string
  address: string
  /** "Starts from" price: the lowest monthly room price when there is one. */
  price: number
  /** Billing period of `price`; missing means monthly. */
  priceBilling?: Billing
  /** True when the listing is only rented out as a whole (no rooms/beds). */
  wholeProperty?: boolean
  badge: string
  badgeColor: string
  badgeType: "coliving" | "ladies"
  amenities: string[]
  /** Live listings: every amenity with the owner's own name, and the icon
   * key when this site has an icon for it. */
  amenityList?: Array<{
    key: string | null
    name: string
  }>
  image: string
  /** Bundled image used when the app's photo cannot be loaded. */
  fallbackImage?: string
  gallery: string[]
  /** Owner-written alt text / caption per photo URL. */
  photoAlts?: Record<string, string>
  manager: string
  overview: string
  rooms: RoomType[]
  /** App deep link that starts an application for this property. */
  applyUrl?: string
  /** Free beds/rooms across the stay (live listings). */
  availableUnits?: number
  /** e.g. "7 of 20 beds left" or "Fully booked" (live listings). */
  availabilityLabel?: string
  /** True when the listing comes from the app's live feed. */
  live?: boolean
}

/** Bundled photos used when a live listing has no photos yet. */
export const fallbackHouseImages = [
  house1,
  house2,
  house3,
  house4,
  house5,
  house6,
]

/** ₹ with Indian digit grouping; paise only when the amount has them. */
export const formatINR = (n: number) =>
  `₹${n.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`

export const isMonthly = (billing?: Billing) =>
  !billing || (billing.unit === "month" && billing.interval === 1)

const SHORT_UNIT: Record<Billing["unit"], string> = {
  day: "day",
  week: "wk",
  month: "mo",
  year: "yr",
}

/** "/mo", "/wk", "/day", "/yr" or e.g. "/3 mo". */
export function perSuffix(billing?: Billing): string {
  if (!billing) return "/mo"
  const unit = SHORT_UNIT[billing.unit]
  return billing.interval === 1 ? `/${unit}` : `/${billing.interval} ${unit}`
}

/** "PER MONTH", "PER WEEK" or e.g. "PER 3 MONTHS". */
export function perLabel(billing?: Billing): string {
  if (!billing) return "PER MONTH"
  const unit = billing.unit.toUpperCase()
  return billing.interval === 1
    ? `PER ${unit}`
    : `PER ${billing.interval} ${unit}S`
}

/** Price used to sort and filter by rent: only monthly prices compare. */
export const monthlyPrice = (p: Property): number | null =>
  p.price > 0 && isMonthly(p.priceBilling) ? p.price : null

const roomsFor = (base: number): RoomType[] => [
  {
    name: "Single Bed",
    sub: "Ultimate Privacy",
    features: ["Private Bed", "Attached Bath"],
    price: base,
    icon: "single",
  },
  {
    name: "Shared Bed",
    sub: "Twin Sharing (2-Pax)",
    features: ["Twin Setup", "Fiber Internet"],
    price: Math.round((base * 0.655) / 100) * 100,
    icon: "shared",
  },
  {
    name: "Double Room",
    sub: "Premium Double Bed",
    features: ["King Size", "Private Balcony"],
    price: Math.round((base * 1.24) / 100) * 100,
    icon: "double",
  },
]

export const properties: Property[] = [
  {
    id: "1",
    name: "The Urban Oasis",
    location: "HSR Layout, Sector 2",
    city: "Bangalore",
    address: "Sector 2, HSR Layout, Bengaluru",
    price: 14500,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "food", "power", "cctv"],
    image: house1,
    gallery: [house1, diningImg, bedroomImg],
    manager: "Rajesh Kumar",
    overview:
      "Designed for modern professionals and students, this property combines the comfort of home with the sophistication of a premium hotel. Enjoy spacious rooms, high-speed fiber internet, and a community-driven atmosphere in the heart of HSR Layout.",
    rooms: roomsFor(14500),
  },
  {
    id: "2",
    name: "Flora Residences",
    location: "Koramangala 4th Block",
    city: "Bangalore",
    address: "4th Block, Koramangala, Bengaluru",
    price: 12000,
    badge: "LADIES ONLY",
    badgeColor: "bg-[#bb0018]",
    badgeType: "ladies",
    amenities: ["wifi", "food", "gym", "cctv"],
    image: house2,
    gallery: [house2, bedroomImg, coworkingImg],
    manager: "Priya Sharma",
    overview:
      "A safe, thoughtfully managed residence for women in the middle of Koramangala's café-lined streets. Bright private rooms, chef-served meals, biometric access and a warm resident community make settling in effortless.",
    rooms: roomsFor(12000),
  },
  {
    id: "3",
    name: "The Nexus Hub",
    location: "Indiranagar, 100ft Road",
    city: "Bangalore",
    address: "100ft Road, Indiranagar, Bengaluru",
    price: 18900,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "power", "cctv"],
    image: house3,
    gallery: [house3, coworkingImg, diningImg],
    manager: "Arun Menon",
    overview:
      "Live steps from Indiranagar's food, metro and nightlife. The Nexus Hub pairs design-led rooms with a buzzing co-working lounge, daily housekeeping and round-the-clock security for professionals who want it all.",
    rooms: roomsFor(18900),
  },
  {
    id: "4",
    name: "Evolve Living",
    location: "BTM Layout 2nd Stage",
    city: "Bangalore",
    address: "2nd Stage, BTM Layout, Bengaluru",
    price: 9500,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "food", "cctv", "building"],
    image: house4,
    gallery: [house4, bedroomImg, diningImg],
    manager: "Divya Nair",
    overview:
      "Smart, budget-friendly co-living in BTM Layout with everything covered — meals, WiFi, housekeeping and power backup. Ideal for students and first-jobbers who want comfort without the premium price tag.",
    rooms: roomsFor(9500),
  },
  {
    id: "5",
    name: "Serene Heights",
    location: "Whitefield, EPIP Zone",
    city: "Bangalore",
    address: "EPIP Zone, Whitefield, Bengaluru",
    price: 15000,
    badge: "LADIES ONLY",
    badgeColor: "bg-[#bb0018]",
    badgeType: "ladies",
    amenities: ["wifi", "cctv", "laundry", "food"],
    image: house5,
    gallery: [house5, coworkingImg, bedroomImg],
    manager: "Karthik Rao",
    overview:
      "A calm, secure women's residence minutes from Whitefield's IT parks. Skyline-view lounges, quiet study zones, in-house meals and dependable facility staff make it a favourite with working professionals.",
    rooms: roomsFor(15000),
  },
  {
    id: "6",
    name: "Common Ground",
    location: "JP Nagar, 4th Phase",
    city: "Bangalore",
    address: "4th Phase, JP Nagar, Bengaluru",
    price: 11800,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "laundry", "power", "cctv"],
    image: house6,
    gallery: [house6, diningImg, coworkingImg],
    manager: "Ananya Iyer",
    overview:
      "Community-first living in green JP Nagar — shared lounges, movie nights, a library corner and home-style food. Walk to parks and the metro while paying one simple monthly bill.",
    rooms: roomsFor(11800),
  },
  {
    id: "7",
    name: "The Willow House",
    location: "HSR Layout, Bangalore",
    city: "Bangalore",
    address: "27th Main, HSR Layout, Bengaluru",
    price: 18000,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "food", "power", "cctv"],
    image: house1,
    gallery: [house1, bedroomImg, diningImg],
    manager: "Meera Joshi",
    overview:
      "Our trending address in HSR Layout — a leafy, light-filled house with high-speed WiFi in every corner, chef-served meals and a rooftop sit-out made for slow Sunday mornings.",
    rooms: roomsFor(18000),
  },
  {
    id: "8",
    name: "Skyline Studios",
    location: "Indiranagar, Bangalore",
    city: "Bangalore",
    address: "100ft Road, Indiranagar, Bengaluru",
    price: 25000,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "power", "cctv", "gym"],
    image: house2,
    gallery: [house2, coworkingImg, diningImg],
    manager: "Vikram Reddy",
    overview:
      "Premium studio living with floor-to-ceiling city views. In-unit laundry, gym access, fiber internet and daily housekeeping — built for CXOs, founders and anyone who wants the skyline as a roommate.",
    rooms: roomsFor(25000),
  },
  {
    id: "9",
    name: "The Heritage Loft",
    location: "Koramangala, Bangalore",
    city: "Bangalore",
    address: "80ft Road, Koramangala, Bengaluru",
    price: 15000,
    badge: "CO-LIVING",
    badgeColor: "bg-[#434b00]",
    badgeType: "coliving",
    amenities: ["wifi", "food", "cctv", "laundry"],
    image: house3,
    gallery: [house3, bedroomImg, coworkingImg],
    manager: "Sana Sheikh",
    overview:
      "A newly opened creative loft with studio corners, a roof garden and warm brick-and-wood interiors. Home-style food, fast WiFi and a calendar full of resident events in the heart of Koramangala.",
    rooms: roomsFor(15000),
  },
]
