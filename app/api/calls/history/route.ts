import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_calls")
    .select("id,conversation_id,started_by,call_type,status,created_at,nexus_conversations(title,kind)")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) return NextResponse.json({ error: "CALL_HISTORY_READ_FAILED", message: error.message }, { status: 403 });
  return NextResponse.json({ data: data ?? [], current_user_id: user.id });
}
