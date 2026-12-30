import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const schema=z.object({join_code:z.string().trim().length(6).regex(/^[A-Z0-9]+$/i)}).strict();
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"INVALID_INPUT",details:parsed.error.flatten()},{status:400});
 const {data:joined,error}=await supabase.rpc("nexus_join_game_room",{p_join_code:parsed.data.join_code.toUpperCase()});
 if(error)return NextResponse.json({error:"ROOM_JOIN_FAILED",message:error.message},{status:400});
 const roomId=joined?.room_id as string;
 const {data:room, error:roomError}=await supabase.from("nexus_game_rooms").select("id,game_key,status,is_public,max_players,join_code,state,revision").eq("id",roomId).single();
 if(roomError)return NextResponse.json({error:"ROOM_READ_FAILED",message:roomError.message},{status:403});
 const {data:players}=await supabase.from("nexus_game_players").select("user_id,seat,joined_at").eq("room_id",roomId).order("seat");
 return NextResponse.json({data:{room,players:players??[],seat:joined.seat,already_joined:joined.already_joined}});
}
