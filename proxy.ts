import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const EXEMPT_PATHS = ["/maintenance", "/login", "/register", "/auth", "/api/admin"];

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (EXEMPT_PATHS.some(path => pathname === path || pathname.startsWith(path + "/"))) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    }
  });

  const { data, error } = await supabase.rpc("nexus_maintenance_status");
  response.headers.set("Cache-Control", "private, no-store");
  if (error || !data || !data.enabled) return response;

  const { data: { user } } = await supabase.auth.getUser();
  let isAdmin = false;
  if (user) {
    const { data: roleRow } = await supabase.from("nexus_user_roles")
      .select("role").eq("user_id", user.id).maybeSingle();
    isAdmin = ["owner", "super_admin", "admin"].includes(roleRow?.role ?? "");
  }
  if (isAdmin) return response;

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({
      error: "MAINTENANCE_MODE",
      message: data.message || "NEXUS CHAT sedang dalam pemeliharaan."
    }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }

  return NextResponse.rewrite(new URL("/maintenance", request.url), {
    headers: { "Cache-Control": "private, no-store" }
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"]
};
