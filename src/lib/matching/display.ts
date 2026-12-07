// Short words like "ai" or "api" read better in capitals ("AI", "API").
export function displayTerm(term: string): string {
  return term.length <= 3 ? term.toUpperCase() : term;
}
