import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const schema = z.object({ user_id: z.string().uuid() }).strict();

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  if (parsed.data.user_id === user.id) return NextResponse.json({ error: "SELF_CHAT_NOT_ALLOWED" }, { status: 400 });

  const { data, error } = await supabase.rpc("nexus_create_direct_conversation", {
    other_user: parsed.data.user_id
  });
  if (error) {
    return NextResponse.json({ error: "DIRECT_CHAT_CREATE_FAILED", message: error.message }, {
      status: error.message.includes("unavailable") ? 403 : 400
    });
  }
  return NextResponse.json({ data: { conversation_id: data } });
}
