import { after } from "next/server";
import { enrichStartup } from "@/lib/engine/enrichStartup";
import { addStartup } from "@/lib/startups/addStartup";
import { listStartups } from "@/lib/startups/listStartups";
import { isStartupStatus } from "@/lib/startups/status";

// GET /api/startups?q=name&status=imported
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim() || undefined;
  const statusParam = params.get("status") || undefined;

  if (statusParam && !isStartupStatus(statusParam)) {
    return Response.json({ error: `Unknown status "${statusParam}".` }, { status: 400 });
  }
  const status = statusParam && isStartupStatus(statusParam) ? statusParam : undefined;

  try {
    return Response.json({ startups: await listStartups({ q, status }) });
  } catch (error) {
    console.error("Listing startups failed:", error);
    return Response.json({ error: "Could not load startups." }, { status: 500 });
  }
}

// POST /api/startups — { name, website? } from the "Add company" form.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  try {
    const result = await addStartup(body);
    if (result.ok) {
      // Enrich the new company after the response is sent, so the form answers at once.
      const id = result.startup.id;
      after(() => enrichStartup(id).catch((error) => console.error(`Enriching ${id} failed:`, error)));
      return Response.json({ startup: result.startup }, { status: 201 });
    }
    // 409 when the company already exists, 400 when the input is invalid.
    return Response.json(result, { status: result.existing ? 409 : 400 });
  } catch (error) {
    console.error("Adding startup failed:", error);
    return Response.json({ error: "Could not add the company. Please try again." }, { status: 500 });
  }
}
