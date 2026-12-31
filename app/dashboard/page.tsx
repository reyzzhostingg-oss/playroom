import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardHome from "@/components/dashboard-home";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");

  const { data: profile } = await supabase.from("nexus_profiles")
    .select("username,display_name")
    .eq("id", user.id)
    .maybeSingle();

  const fallbackName = profile?.display_name || profile?.username || user.email?.split("@")[0] || "Nexus User";
  return <DashboardHome fallbackName={fallbackName} />;
}
