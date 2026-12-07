// Reads one string field from JSON that is still being streamed, e.g. '{"subject":"Hi","body":"Hel'
// gives "Hel" for "body". Used to show the email as the model writes it.
export function partialJsonString(raw: string, key: string): string {
  const match = new RegExp(`"${key}"\\s*:\\s*"`).exec(raw);
  if (!match) return "";
  let out = "";
  for (let i = match.index + match[0].length; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '"') break; // end of the string value
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break; // the escape is not complete yet
    if (next === "u") {
      const hex = raw.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 5;
      continue;
    }
    out += next === "n" ? "\n" : next === "t" ? "\t" : next === "r" ? "" : next;
    i++;
  }
  return out;
}
