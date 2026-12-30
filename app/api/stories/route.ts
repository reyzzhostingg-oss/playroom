import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 15 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"]);

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const { data, error } = await supabase.from("nexus_stories")
    .select("id,user_id,media_url,caption,created_at,expires_at")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(60);
  if (error) return NextResponse.json({ error: "STORIES_READ_FAILED", message: error.message }, { status: 500 });

  const rows = await Promise.all((data ?? []).map(async story => {
    const { data: signed, error: signError } = await supabase.storage.from("stories").createSignedUrl(story.media_url, 60 * 30);
    return { ...story, media_url: signError ? null : signed?.signedUrl ?? null };
  }));
  return NextResponse.json({ data: rows });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const caption = String(form.get("caption") ?? "").trim().slice(0, 180);
  if (!(file instanceof File)) return NextResponse.json({ error: "FILE_REQUIRED" }, { status: 400 });
  if (!ALLOWED.has(file.type)) return NextResponse.json({ error: "UNSUPPORTED_FILE_TYPE" }, { status: 415 });
  if (file.size > MAX_BYTES || file.size === 0) return NextResponse.json({ error: "FILE_TOO_LARGE", max_bytes: MAX_BYTES }, { status: 413 });

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage.from("stories").upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) return NextResponse.json({ error: "STORY_UPLOAD_FAILED", message: uploadError.message }, { status: 400 });

  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase.from("nexus_stories").insert({
    user_id: user.id, media_url: path, caption: caption || null, expires_at: expiresAt
  }).select("id,user_id,media_url,caption,created_at,expires_at").single();

  if (error) {
    await supabase.storage.from("stories").remove([path]);
    return NextResponse.json({ error: "STORY_CREATE_FAILED", message: error.message }, { status: 400 });
  }
  const { data: signed } = await supabase.storage.from("stories").createSignedUrl(path, 60 * 30);
  return NextResponse.json({ data: { ...data, media_url: signed?.signedUrl ?? null } }, { status: 201 });
}
