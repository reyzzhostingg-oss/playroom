import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const updateSchema = z.object({
  display_name: z.string().trim().min(1).max(48).optional(),
  bio: z.string().trim().max(240).optional(),
  avatar_url: z.string().url().refine(value => value.startsWith("https://"), "Avatar URL must use HTTPS").max(2048).nullable().optional(),
  avatar_path: z.string().trim().min(1).max(500).nullable().optional()
}).strict();

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at?: string;
};

async function withSignedAvatar(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profile: ProfileRow,
  userId: string
) {
  const path = profile.avatar_url?.startsWith(`${userId}/`) ? profile.avatar_url : null;
  if (!path) return { ...profile, avatar_path: null };
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, 60 * 60);
  return {
    ...profile,
    avatar_path: path,
    avatar_url: data?.signedUrl ?? null
  };
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED", message: "Silakan masuk." }, { status: 401 });

  const { data, error } = await supabase.from("nexus_profiles")
    .select("id,username,display_name,avatar_url,bio,created_at")
    .eq("id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "PROFILE_READ_FAILED", message: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ data: null });
  return NextResponse.json({ data: await withSignedAvatar(supabase, data, user.id) });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT", details: parsed.error.flatten() }, { status: 400 });
  }

  let nextAvatarValue: string | null | undefined;
  if (parsed.data.avatar_path !== undefined) {
    nextAvatarValue = parsed.data.avatar_path;
    if (nextAvatarValue && !nextAvatarValue.startsWith(`${user.id}/`)) {
      return NextResponse.json({ error: "AVATAR_PATH_NOT_OWNED" }, { status: 403 });
    }
    if (nextAvatarValue) {
      const { error: fileError } = await supabase.storage.from("avatars").createSignedUrl(nextAvatarValue, 60);
      if (fileError) return NextResponse.json({ error: "AVATAR_NOT_FOUND" }, { status: 400 });
    }
  } else if (Object.prototype.hasOwnProperty.call(parsed.data, "avatar_url")) {
    nextAvatarValue = parsed.data.avatar_url ?? null;
  }

  const { data: current } = await supabase.from("nexus_profiles")
    .select("avatar_url").eq("id", user.id).maybeSingle();
  const previousValue = current?.avatar_url ?? null;
  const updates: Record<string, unknown> = {};
  if (parsed.data.display_name !== undefined) updates.display_name = parsed.data.display_name;
  if (parsed.data.bio !== undefined) updates.bio = parsed.data.bio;
  if (nextAvatarValue !== undefined) updates.avatar_url = nextAvatarValue;
  if (!Object.keys(updates).length) {
    return NextResponse.json({ error: "NO_PROFILE_CHANGES" }, { status: 400 });
  }

  const { data, error } = await supabase.from("nexus_profiles")
    .update(updates).eq("id", user.id)
    .select("id,username,display_name,avatar_url,bio").single();
  if (error) return NextResponse.json({ error: "PROFILE_UPDATE_FAILED", message: error.message }, { status: 400 });

  const previousPath = previousValue?.startsWith(`${user.id}/`) ? previousValue : null;
  const currentPath = data.avatar_url?.startsWith(`${user.id}/`) ? data.avatar_url : null;
  if (previousPath && previousPath !== currentPath) {
    await supabase.storage.from("avatars").remove([previousPath]);
  }

  return NextResponse.json({ data: await withSignedAvatar(supabase, data, user.id) });
}
