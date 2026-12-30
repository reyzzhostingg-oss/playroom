import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const [{ data: wallet, error: walletError }, { data: history, error: historyError }] = await Promise.all([
    supabase.from("nexus_user_wallets").select("xp,coins,updated_at").eq("user_id", user.id).maybeSingle(),
    supabase.from("nexus_xp_transactions").select("amount,reason,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(25)
  ]);
  if (walletError) return NextResponse.json({ error: "XP_READ_FAILED", message: walletError.message }, { status: 500 });
  if (historyError) return NextResponse.json({ error: "XP_HISTORY_FAILED", message: historyError.message }, { status: 500 });

  const xp = Number(wallet?.xp ?? 0);
  const level = Math.floor(xp / 100) + 1;
  return NextResponse.json({
    data: { xp, coins: Number(wallet?.coins ?? 0), level, current_level_xp: xp % 100, next_level_xp: 100, progress_percent: xp % 100, history: history ?? [] }
  });
}
