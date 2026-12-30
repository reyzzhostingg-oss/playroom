import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const STUN_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

function base64(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function createTurnCredential(userId: string, secret: string, ttlSeconds: number) {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const username = `${expiresAt}:${userId}`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(username));
  return { username, credential: base64(new Uint8Array(signature)), expires_at: expiresAt };
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

  const urls = (process.env.TURN_URLS ?? "")
    .split(",")
    .map(value => value.trim())
    .filter(value => /^turns?:/i.test(value));

  const sharedSecret = process.env.TURN_SHARED_SECRET;
  const ttlParsed = Number(process.env.TURN_TTL_SECONDS ?? "3600");
  const ttlSeconds = Number.isFinite(ttlParsed) ? Math.max(300, Math.min(86400, Math.floor(ttlParsed))) : 3600;

  if (!urls.length || !sharedSecret) {
    return NextResponse.json({
      data: { ice_servers: STUN_SERVERS, turn_enabled: false, credential_ttl_seconds: 0 }
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const auth = await createTurnCredential(user.id, sharedSecret, ttlSeconds);
    return NextResponse.json({
      data: {
        ice_servers: [
          ...STUN_SERVERS,
          { urls: urls.length === 1 ? urls[0] : urls, username: auth.username, credential: auth.credential }
        ],
        turn_enabled: true,
        credential_ttl_seconds: ttlSeconds,
        expires_at: auth.expires_at
      }
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "TURN_CREDENTIAL_FAILED" }, { status: 500 });
  }
}
