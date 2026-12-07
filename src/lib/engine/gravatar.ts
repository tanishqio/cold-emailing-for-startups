import { createHash } from "node:crypto";
import { politeFetch } from "@/lib/engine/http";

// A Gravatar account exists for this address if the avatar URL answers 200
// with d=404. Supporting evidence only: it shows someone registered the address.
export async function gravatarExists(address: string): Promise<{ hit: boolean | null; url: string }> {
  const hash = createHash("sha256").update(address.trim().toLowerCase()).digest("hex");
  const url = `https://gravatar.com/avatar/${hash}?d=404`;
  const result = await politeFetch(url);
  if (!result) return { hit: null, url };
  return { hit: result.status === 200 ? true : result.status === 404 ? false : null, url };
}
