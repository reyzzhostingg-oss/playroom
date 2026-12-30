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
 const {data:room,error}=await supabase.from("nexus_game_rooms").insert({game_key:parsed.data.game_key,created_by:user.id,max_players:parsed.data.max_players,is_public:parsed.data.visibility==="public",status:"waiting",state:{phase:"lobby",players:[],history:[]}}).select("id,game_key,status,is_public,max_players,join_code,created_at,state").single();
 if(error)return NextResponse.json({error:"ROOM_CREATE_FAILED",message:error.message},{status:400});
 const {error:playerError}=await supabase.from("nexus_game_players").insert({room_id:room.id,user_id:user.id,seat:0});
 if(playerError){await supabase.from("nexus_game_rooms").delete().eq("id",room.id);return NextResponse.json({error:"ROOM_OWNER_SEAT_FAILED",message:playerError.message},{status:500});}
 return NextResponse.json({data:room,seat:0},{status:201});
}
