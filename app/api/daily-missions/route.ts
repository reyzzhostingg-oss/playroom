import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.rpc("nexus_daily_mission_status");
  if (error) {
    return NextResponse.json({ error: "MISSIONS_LOAD_FAILED", message: error.message }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const body = await request.json().catch(() => null) as { mission_key?: unknown } | null;
  if (!body || typeof body.mission_key !== "string" || body.mission_key.length > 64) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("nexus_claim_daily_mission", {
    p_mission_key: body.mission_key
  });
  if (error) {
    const notFound = error.message.includes("MISSION_NOT_FOUND");
    return NextResponse.json(
      { error: notFound ? "MISSION_NOT_FOUND" : "MISSION_CLAIM_FAILED", message: error.message },
      { status: notFound ? 404 : 500 }
    );
  }

  const result = data as { success?: boolean; error?: string; reward_xp?: number } | null;
  if (!result?.success) {
    const reason = result?.error ?? "MISSION_CLAIM_FAILED";
    return NextResponse.json({ error: reason, data: result }, { status: reason === "MISSION_NOT_COMPLETED" || reason === "ALREADY_CLAIMED" ? 409 : 400 });
  }
  return NextResponse.json({ data: result });
}
