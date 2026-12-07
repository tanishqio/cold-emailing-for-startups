// Colours and data for /landing-v2.

export const C = {
  black: "#0A0A0A",
  white: "#FFFFFF",
  grey: "#8A8A8A",
  line: "#D9D9D9",
  blue: "#2F5BFF", // globe glow (bottom left) and the Section 2 gradient
  deepBlue: "#0B1A4A",
  orange: "#FF5A1F", // globe arcs, city dots and the warm rim light (top right)
  peach: "#FFB48A",
  sphere: "#05070F",
} as const;

// Existing routes (src/app/(app)/* and src/app/startups).
export const ROUTES = {
  upload: "/upload",
  startups: "/startups",
  people: "/people",
  emails: "/emails",
  tracker: "/tracker",
  profile: "/profile",
} as const;

// The links in the landing page header, in order.
export const NAV = [
  { href: ROUTES.startups, label: "Startups" },
  { href: ROUTES.people, label: "People" },
  { href: ROUTES.emails, label: "Emails" },
  { href: ROUTES.tracker, label: "Tracker" },
  { href: ROUTES.profile, label: "Profile" },
] as const;

export const LINKS = {
  linkedin: "https://www.linkedin.com/in/tanishqbhakar/",
  github: "https://github.com/tanishqio",
  x: "https://x.com/tanzeeeero",
} as const;

export type City = {
  name: string;
  lat: number;
  lng: number;
  // Where the label chip sits relative to the dot, in px. null = no label (too close to another city).
  label: { dx: number; dy: number } | null;
};

export const CITIES: City[] = [
  { name: "Delhi", lat: 28.61, lng: 77.21, label: { dx: 0, dy: -26 } },
  { name: "Mumbai", lat: 19.08, lng: 72.88, label: { dx: -58, dy: -6 } },
  { name: "Pune", lat: 18.52, lng: 73.86, label: null },
  { name: "Hyderabad", lat: 17.39, lng: 78.49, label: { dx: 62, dy: -10 } },
  { name: "Bengaluru", lat: 12.97, lng: 77.59, label: { dx: -40, dy: 24 } },
  { name: "Chennai", lat: 13.08, lng: 80.27, label: null },
  { name: "Singapore", lat: 1.35, lng: 103.82, label: { dx: 0, dy: -26 } },
  { name: "Dubai", lat: 25.2, lng: 55.27, label: { dx: 0, dy: -26 } },
];

const at = (name: string) => CITIES.find((c) => c.name === name)!;

// city: short arcs between Indian cities. sweep: long solid arcs leaving India. dotted: long dotted
// arcs that rise high over the top of the globe.
export type ArcKind = "city" | "sweep" | "dotted";
export type Arc = { startLat: number; startLng: number; endLat: number; endLng: number; alt: number; order: number; kind: ArcKind };

const ARC_PAIRS: [string, string, number][] = [
  ["Bengaluru", "Delhi", 0.18],
  ["Bengaluru", "Mumbai", 0.1],
  ["Mumbai", "Delhi", 0.12],
  ["Hyderabad", "Pune", 0.08],
  ["Chennai", "Delhi", 0.2],
  ["Bengaluru", "Hyderabad", 0.07],
  ["Bengaluru", "Singapore", 0.3],
  ["Chennai", "Singapore", 0.26],
  ["Mumbai", "Dubai", 0.24],
  ["Delhi", "Dubai", 0.26],
];

// Far-away ends for the long arcs (no dot or label on the globe).
const FAR: Record<string, [number, number]> = {
  London: [51.51, -0.13],
  Tokyo: [35.68, 139.69],
  Nairobi: [-1.29, 36.82],
  Sydney: [-33.87, 151.21],
  "San Francisco": [37.77, -122.42],
  "New York": [40.71, -74.0],
  Berlin: [52.52, 13.4],
};

const LONG_ARCS: [string, string, number, ArcKind][] = [
  ["Delhi", "San Francisco", 0.95, "sweep"],
  ["Bengaluru", "Sydney", 0.55, "sweep"],
  ["Mumbai", "London", 0.5, "sweep"],
  ["Delhi", "Tokyo", 0.55, "dotted"],
  ["Hyderabad", "New York", 0.8, "dotted"],
  ["Mumbai", "Nairobi", 0.4, "dotted"],
  ["Delhi", "Berlin", 0.7, "dotted"],
];

export const ARCS: Arc[] = [
  ...ARC_PAIRS.map(([from, to, alt], i) => ({
    startLat: at(from).lat,
    startLng: at(from).lng,
    endLat: at(to).lat,
    endLng: at(to).lng,
    alt,
    order: (i % 5) * 0.6,
    kind: "city" as const,
  })),
  ...LONG_ARCS.map(([from, to, alt, kind], i) => ({
    startLat: at(from).lat,
    startLng: at(from).lng,
    endLat: FAR[to][0],
    endLng: FAR[to][1],
    alt,
    order: i * 0.37,
    kind,
  })),
];

// Small deterministic random numbers (the same on every render), for star specks.
export function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
