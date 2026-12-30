import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){
 const {id}=await context.params;const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const {data:room,error}=await supabase.from("nexus_game_rooms").select("id,game_key,status,is_public,max_players,join_code,state,revision,created_by,created_at").eq("id",id).maybeSingle();
 if(error)return NextResponse.json({error:"ROOM_READ_FAILED",message:error.message},{status:403});
 if(!room)return NextResponse.json({error:"ROOM_NOT_FOUND"},{status:404});
 const {data:players,error:playersError}=await supabase.from("nexus_game_players").select("user_id,seat,joined_at").eq("room_id",id).order("seat");
 if(playersError)return NextResponse.json({error:"PLAYER_LIST_FAILED",message:playersError.message},{status:403});
 return NextResponse.json({data:{room,players:players??[]}});
}
