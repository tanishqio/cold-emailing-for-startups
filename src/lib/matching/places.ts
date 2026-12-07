// Turns free-text places ("Bengaluru, Karnataka", "Bangalore, India", "Delhi or remote")
// into one key per city, so the user's preference and the startup's city can be compared.
// Delhi, Noida and Gurugram count as one area (NCR), like Mohali and Chandigarh.

const CITY_NAMES: Record<string, string[]> = {
  "delhi ncr": ["new delhi", "delhi", "noida", "gurugram", "gurgaon", "ghaziabad", "faridabad", "ncr"],
  bengaluru: ["bengaluru", "bangalore"],
  mumbai: ["mumbai", "bombay", "navi mumbai", "thane"],
  pune: ["pune"],
  hyderabad: ["hyderabad", "secunderabad"],
  chennai: ["chennai", "madras"],
  kolkata: ["kolkata", "calcutta"],
  ahmedabad: ["ahmedabad", "gandhinagar"],
  jaipur: ["jaipur"],
  lucknow: ["lucknow"],
  chandigarh: ["chandigarh", "mohali", "panchkula"],
  kochi: ["kochi", "cochin"],
  indore: ["indore"],
  jammu: ["jammu"],
  bhubaneswar: ["bhubaneswar"],
  coimbatore: ["coimbatore"],
};

// Display names for the keys above.
const CITY_LABELS: Record<string, string> = {
  "delhi ncr": "Delhi NCR",
  bengaluru: "Bengaluru",
  mumbai: "Mumbai",
  pune: "Pune",
  hyderabad: "Hyderabad",
  chennai: "Chennai",
  kolkata: "Kolkata",
  ahmedabad: "Ahmedabad",
  jaipur: "Jaipur",
  lucknow: "Lucknow",
  chandigarh: "Chandigarh",
  kochi: "Kochi",
  indore: "Indore",
  jammu: "Jammu",
  bhubaneswar: "Bhubaneswar",
  coimbatore: "Coimbatore",
};

// The first known city in the text, or null.
export function cityKey(text: string | null | undefined): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const [key, names] of Object.entries(CITY_NAMES)) {
    if (names.some((name) => new RegExp(`\\b${name}\\b`).test(lower))) return key;
  }
  return null;
}

export function cityLabel(key: string): string {
  return CITY_LABELS[key] ?? key;
}

export function mentionsRemote(text: string | null | undefined): boolean {
  return !!text && /\b(remote|anywhere|wfh|work from home)\b/i.test(text);
}
