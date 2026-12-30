import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const createSchema = z.object({
  name: z.string().trim().min(3).max(60),
  description: z.string().trim().max(280).default("")
}).strict();

function makeSlug(value: string) {
  return value.normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const slug = new URL(request.url).searchParams.get("slug");
  if (slug) {
    const { data: community, error } = await supabase.from("nexus_communities")
      .select("id,name,slug,description,created_by,created_at")
      .eq("slug", slug).eq("is_public", true).maybeSingle();
    if (error) return NextResponse.json({ error: "COMMUNITY_READ_FAILED", message: error.message }, { status: 500 });
    if (!community) return NextResponse.json({ error: "COMMUNITY_NOT_FOUND" }, { status: 404 });
    const { data: membership } = await supabase.from("nexus_community_members")
      .select("role,joined_at").eq("community_id", community.id).eq("user_id", user.id).maybeSingle();
    return NextResponse.json({ data: { ...community, membership: membership ?? null } });
  }

  const [{ data: communities, error }, { data: memberships, error: membershipError }] = await Promise.all([
    supabase.from("nexus_communities").select("id,name,slug,description,created_by,created_at")
      .eq("is_public", true).order("created_at", { ascending: false }).limit(100),
    supabase.from("nexus_community_members").select("community_id,role").eq("user_id", user.id)
  ]);
  if (error) return NextResponse.json({ error: "COMMUNITIES_READ_FAILED", message: error.message }, { status: 500 });
  if (membershipError) return NextResponse.json({ error: "COMMUNITY_MEMBERSHIP_READ_FAILED", message: membershipError.message }, { status: 500 });
  const membershipMap = new Map((memberships ?? []).map(item => [item.community_id, item.role]));
  return NextResponse.json({ data: (communities ?? []).map(item => ({ ...item, membership_role: membershipMap.get(item.id) ?? null })) });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  const slug = makeSlug(parsed.data.name);
  if (!slug) return NextResponse.json({ error: "INVALID_NAME" }, { status: 400 });

  const { data, error } = await supabase.rpc("nexus_create_community", {
    p_name: parsed.data.name,
    p_slug: slug,
    p_description: parsed.data.description
  });
  if (error) {
    const duplicate = error.code === "23505";
    return NextResponse.json({ error: duplicate ? "SLUG_ALREADY_USED" : "COMMUNITY_CREATE_FAILED", message: error.message }, { status: duplicate ? 409 : 400 });
  }
  return NextResponse.json({ data }, { status: 201 });
}
