import { NextResponse, type NextRequest } from "next/server";
import { VISITOR_COOKIE, VISITOR_MAX_AGE_S, isVisitorId } from "@/lib/visitor";

// Hosted demo only: give each browser a random visitor id on its first request, so its profile,
// matches and drafts are its own (see lib/demoUser.ts). The id is also put on the request itself,
// so the page or API call that set it can already read it. Locally this does nothing.
export function proxy(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") return NextResponse.next();

  const current = request.cookies.get(VISITOR_COOKIE)?.value;
  if (current && isVisitorId(current)) return NextResponse.next();

  const id = crypto.randomUUID();
  request.cookies.set(VISITOR_COOKIE, id);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(VISITOR_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: VISITOR_MAX_AGE_S,
  });
  return response;
}

export const config = {
  // Pages and API routes; not static files, images or the favicon.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)"],
};
