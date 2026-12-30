import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const postSchema = z.object({ body: z.string().trim().min(1).max(2000) }).strict();

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "INVALID_COMMUNITY_ID" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data: posts, error } = await supabase.from("nexus_community_posts")
    .select("id,author_id,body,created_at").eq("community_id", id)
    .order("created_at", { ascending: false }).limit(60);
  if (error) return NextResponse.json({ error: "COMMUNITY_POSTS_READ_FAILED", message: error.message }, { status: 500 });

  const authorIds = [...new Set((posts ?? []).map(post => post.author_id))];
  const { data: profiles } = authorIds.length
    ? await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url").in("id", authorIds)
    : { data: [] };
  const profileMap = new Map((profiles ?? []).map(profile => [profile.id, profile]));
  return NextResponse.json({ data: (posts ?? []).map(post => ({ ...post, author: profileMap.get(post.author_id) ?? null })) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "INVALID_COMMUNITY_ID" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });

  const { data, error } = await supabase.from("nexus_community_posts")
    .insert({ community_id: id, author_id: user.id, body: parsed.data.body })
    .select("id,author_id,body,created_at").single();
  if (error) return NextResponse.json({ error: "COMMUNITY_POST_CREATE_FAILED", message: error.message }, { status: error.code === "42501" ? 403 : 400 });
  return NextResponse.json({ data }, { status: 201 });
}
