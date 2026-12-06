// Used to tell whether a startup is in India from the city or country its pages give.
const INDIAN_CITIES = new Set([
  "bengaluru", "bangalore", "mumbai", "new delhi", "delhi", "gurugram", "gurgaon", "noida", "hyderabad",
  "pune", "chennai", "kolkata", "ahmedabad", "jaipur", "kochi", "chandigarh", "indore", "coimbatore",
  "thiruvananthapuram", "trivandrum", "bhubaneswar", "lucknow", "nagpur", "surat", "vadodara", "mysuru",
  "mysore", "goa", "mohali", "visakhapatnam", "bhopal", "dehradun", "ghaziabad", "faridabad", "thane",
  "navi mumbai", "kanpur", "patna", "ranchi", "guwahati", "madurai", "mangaluru", "mangalore", "hubli",
]);

// A few well-known cities abroad, so "London" alone is enough to flag a startup.
const FOREIGN_CITIES: Record<string, string> = {
  "san francisco": "United States", "new york": "United States", "palo alto": "United States",
  "seattle": "United States", "boston": "United States", "austin": "United States", "los angeles": "United States",
  "london": "United Kingdom", "singapore": "Singapore", "dubai": "United Arab Emirates", "abu dhabi": "United Arab Emirates",
  "toronto": "Canada", "berlin": "Germany", "paris": "France", "amsterdam": "Netherlands", "sydney": "Australia",
  "tel aviv": "Israel",
};

// "Bengaluru, Karnataka" counts as Bengaluru.
export function isIndianCity(city: string | null): boolean {
  const key = city?.toLowerCase() ?? "";
  return [...INDIAN_CITIES].some((name) => key.includes(name));
}

function foreignCountry(city: string | null): string | null {
  const key = city?.toLowerCase() ?? "";
  const match = Object.keys(FOREIGN_CITIES).find((name) => key.includes(name));
  return match ? FOREIGN_CITIES[match] : null;
}

// Returns the country to store and whether to flag the startup as not in India.
export function indiaCheck(city: string | null, country: string | null): { country: string | null; notIndia: boolean } {
  // Models sometimes give a state ("Karnataka") as the country.
  if (isIndianCity(city) || INDIAN_STATE_RE.test(country ?? "")) return { country: "India", notIndia: false };
  if (country) {
    const inIndia = /india|bharat/i.test(country);
    return { country: inIndia ? "India" : country, notIndia: !inIndia };
  }
  const abroad = foreignCountry(city);
  if (abroad) return { country: abroad, notIndia: true };
  return { country: null, notIndia: false };
}

const INDIAN_STATE_RE =
  /karnataka|maharashtra|tamil nadu|telangana|andhra pradesh|kerala|gujarat|rajasthan|uttar pradesh|haryana|punjab|west bengal|madhya pradesh|odisha|bihar|assam|uttarakhand|goa|delhi/i;
