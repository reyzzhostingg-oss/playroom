import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const requestSchema=z.object({username:z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/)}).strict();
const decisionSchema=z.object({request_id:z.string().uuid(),status:z.enum(["accepted","declined"])}).strict();
export async function GET(){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const {data:requests,error}=await supabase.from("nexus_friend_requests").select("id,sender_id,receiver_id,status,created_at").or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`).order("created_at",{ascending:false}).limit(100);
 if(error)return NextResponse.json({error:"FRIENDS_READ_FAILED",message:error.message},{status:500});
 const ids=[...new Set((requests??[]).map(r=>r.sender_id===user.id?r.receiver_id:r.sender_id))];
 const {data:profiles,error:profileError}=ids.length?await supabase.from("nexus_profiles").select("id,username,display_name,avatar_url,bio").in("id",ids):{data:[],error:null};
 if(profileError)return NextResponse.json({error:"FRIEND_PROFILES_FAILED",message:profileError.message},{status:500});
 const signedProfiles=await Promise.all((profiles??[]).map(async p=>{
  const path=p.avatar_url?.startsWith(`${p.id}/`)?p.avatar_url:null;
  if(!path)return p;
  const {data:signed}=await supabase.storage.from("avatars").createSignedUrl(path,60*60);
  return {...p,avatar_url:signed?.signedUrl??null};
 }));
 const profileById=new Map(signedProfiles.map(p=>[p.id,p]));
 const friends=(requests??[]).filter(r=>r.status==="accepted").map(r=>profileById.get(r.sender_id===user.id?r.receiver_id:r.sender_id)).filter(Boolean);
 const enrichedRequests=(requests??[]).map(r=>({...r,direction:r.receiver_id===user.id?"incoming":"outgoing",other_profile:profileById.get(r.sender_id===user.id?r.receiver_id:r.sender_id)??null}));
 return NextResponse.json({friends,requests:enrichedRequests});
}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const parsed=requestSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"INVALID_INPUT",details:parsed.error.flatten()},{status:400});
 const {data:target,error:targetError}=await supabase.from("nexus_profiles").select("id,username").eq("username",parsed.data.username.toLowerCase()).maybeSingle();
 if(targetError)return NextResponse.json({error:"PROFILE_LOOKUP_FAILED"},{status:500});
 if(!target)return NextResponse.json({error:"USER_NOT_FOUND"},{status:404});
 if(target.id===user.id)return NextResponse.json({error:"SELF_REQUEST_NOT_ALLOWED"},{status:400});
 const {data:existing}=await supabase.from("nexus_friend_requests").select("id,status").or(`and(sender_id.eq.${user.id},receiver_id.eq.${target.id}),and(sender_id.eq.${target.id},receiver_id.eq.${user.id})`).in("status",["pending","accepted"]).limit(1).maybeSingle();
 if(existing)return NextResponse.json({error:"REQUEST_ALREADY_EXISTS",status:existing.status},{status:409});
 const {data,error}=await supabase.from("nexus_friend_requests").insert({sender_id:user.id,receiver_id:target.id,status:"pending"}).select("id,sender_id,receiver_id,status,created_at").single();
 if(error)return NextResponse.json({error:"FRIEND_REQUEST_FAILED",message:error.message},{status:400});
 return NextResponse.json({data}, {status:201});
}
export async function PATCH(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const parsed=decisionSchema.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return NextResponse.json({error:"INVALID_INPUT",details:parsed.error.flatten()},{status:400});
 const {data,error}=await supabase.from("nexus_friend_requests").update({status:parsed.data.status,updated_at:new Date().toISOString()}).eq("id",parsed.data.request_id).eq("receiver_id",user.id).eq("status","pending").select("id,sender_id,receiver_id,status,updated_at").maybeSingle();
 if(error)return NextResponse.json({error:"FRIEND_REQUEST_UPDATE_FAILED",message:error.message},{status:400});
 if(!data)return NextResponse.json({error:"REQUEST_NOT_FOUND_OR_FORBIDDEN"},{status:404});
 return NextResponse.json({data});
}
