import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.rpc("nexus_sync_achievements");
  if (error) {
    return NextResponse.json({ error: "ACHIEVEMENTS_LOAD_FAILED", message: error.message }, { status: 500 });
  }
  return NextResponse.json({ data: data ?? [] });
}
