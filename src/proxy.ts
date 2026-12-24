import { NextResponse, type NextRequest } from "next/server";
import { userClient } from "./lib/session";

// Refreshes the visitor's session. Without one, a shared link first leads to the start page, which then opens it.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { pathname, search } = request.nextUrl;
  if (!request.cookies.getAll().some((c) => c.name.includes("auth-token"))) {
    return pathname === "/" ? response : NextResponse.redirect(new URL(`/?${new URLSearchParams({ next: pathname + search })}`, request.url));
  }
  await userClient({
    getAll: () => request.cookies.getAll(),
    setAll(changes) {
      for (const { name, value } of changes) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of changes) response.cookies.set(name, value, options);
    },
  }).auth.getUser();
  return response;
}

export const config = { matcher: ["/", "/today/:path*", "/leads/:path*", "/jobs/:path*", "/settings/:path*", "/numbers/:path*"] };
