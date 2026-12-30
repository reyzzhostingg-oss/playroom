import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const staffRoles = new Set(["owner", "super_admin", "admin", "moderator"]);

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const { data: actor, error: roleError } = await supabase.from("nexus_user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError) return NextResponse.json({ error: "ROLE_CHECK_FAILED" }, { status: 500 });
  if (!actor || !staffRoles.has(actor.role)) return NextResponse.json({ error: "STAFF_REQUIRED" }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const status = (params.get("status") || "").trim();
  const gameKey = (params.get("game") || "").trim();
  const limit = Math.min(Math.max(Number(params.get("limit")) || 50, 1), 100);
  const offset = Math.max(Number(params.get("offset")) || 0, 0);
  if (status && !/^[a-z0-9_-]{1,32}$/i.test(status)) return NextResponse.json({ error: "INVALID_STATUS" }, { status: 400 });
  if (gameKey && !/^[a-z0-9_-]{1,32}$/i.test(gameKey)) return NextResponse.json({ error: "INVALID_GAME_KEY" }, { status: 400 });

  const { data, error } = await supabase.rpc("admin_game_overview", {
    p_status: status || null,
    p_game_key: gameKey || null,
    p_limit: limit,
    p_offset: offset
  });
  if (error) return NextResponse.json({ error: "GAME_OVERVIEW_FAILED", message: error.message }, { status: 500 });
  return NextResponse.json({ data, role: actor.role }, { headers: { "Cache-Control": "private, no-store" } });
}
