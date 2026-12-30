import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const schema=z.object({game_key:z.enum(["uno","chess","ludo","snakes_ladders"]),visibility:z.enum(["public","private"]).default("private"),max_players:z.number().int().min(2).max(4)}).strict();
export async function GET(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const url=new URL(request.url);const game=url.searchParams.get("game");
 let query=supabase.from("nexus_game_rooms").select("id,game_key,status,is_public,max_players,join_code,created_at,revision").eq("is_public",true).eq("status","waiting").order("created_at",{ascending:false}).limit(30);
 if(game&&["uno","chess","ludo","snakes_ladders"].includes(game))query=query.eq("game_key",game);
 const {data,error}=await query;if(error)return NextResponse.json({error:"ROOM_LIST_FAILED",message:error.message},{status:500});
 return NextResponse.json({data:data??[]});
}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"INVALID_INPUT",details:parsed.error.flatten()},{status:400});
 const {data,error}=await supabase.rpc("nexus_create_game_room",{p_game_key:parsed.data.game_key,p_is_public:parsed.data.visibility==="public",p_max_players:parsed.data.max_players});
 if(error)return NextResponse.json({error:"ROOM_CREATE_FAILED",message:error.message},{status:400});
 const room=data?.room;
 if(!room?.id)return NextResponse.json({error:"ROOM_CREATE_INVALID_RESPONSE"},{status:500});
 return NextResponse.json({data:room,seat:data.seat},{status:201});
}
