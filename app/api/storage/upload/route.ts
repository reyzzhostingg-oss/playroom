import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const rules: Record<string,{max:number;types:string[]}> = {
  avatars:{max:10*1024*1024,types:["image/jpeg","image/png","image/webp","image/avif"]},
  covers:{max:15*1024*1024,types:["image/jpeg","image/png","image/webp","image/avif"]},
  "chat-media":{max:50*1024*1024,types:["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/mpeg","audio/mp4","audio/ogg","audio/webm","audio/wav","application/pdf","text/plain"]},
  stories:{max:50*1024*1024,types:["image/jpeg","image/png","image/webp","image/avif","video/mp4","video/webm"]},
  attachments:{max:50*1024*1024,types:["application/pdf","text/plain","application/zip","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]},
  "voice-notes":{max:25*1024*1024,types:["audio/mpeg","audio/mp4","audio/ogg","audio/webm","audio/wav"]},
  "community-media":{max:50*1024*1024,types:["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"]},
  cosmetics:{max:10*1024*1024,types:["image/png","image/webp","image/avif"]}
};
const extensions:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","image/gif":"gif","video/mp4":"mp4","video/webm":"webm","audio/mpeg":"mp3","audio/mp4":"m4a","audio/ogg":"ogg","audio/webm":"webm","audio/wav":"wav","application/pdf":"pdf","text/plain":"txt","application/zip":"zip","application/msword":"doc","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx"};

export async function POST(request:Request){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"UNAUTHORIZED"},{status:401});
 const form=await request.formData().catch(()=>null);
 if(!form)return NextResponse.json({error:"INVALID_FORM_DATA"},{status:400});
 const file=form.get("file");
 const bucket=form.get("bucket");
 const conversationId=form.get("conversation_id");
 if(!(file instanceof File)||typeof bucket!=="string"||!rules[bucket])return NextResponse.json({error:"INVALID_UPLOAD"},{status:400});
 const rule=rules[bucket];
 if(file.size<1||file.size>rule.max)return NextResponse.json({error:"FILE_SIZE_INVALID",maxBytes:rule.max},{status:413});
 if(!rule.types.includes(file.type))return NextResponse.json({error:"FILE_TYPE_NOT_ALLOWED"},{status:415});
 let path:string;
 if(bucket==="chat-media"){
  if(typeof conversationId!=="string"||!/^[0-9a-f-]{36}$/i.test(conversationId))return NextResponse.json({error:"CONVERSATION_REQUIRED"},{status:400});
  path=`${conversationId}/${user.id}/${crypto.randomUUID()}.${extensions[file.type]||"bin"}`;
 }else{
  path=`${user.id}/${crypto.randomUUID()}.${extensions[file.type]||"bin"}`;
 }
 const {data,error}=await supabase.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
 if(error)return NextResponse.json({error:"UPLOAD_FAILED",message:error.message},{status:403});
 const {data:signed,error:signedError}=await supabase.storage.from(bucket).createSignedUrl(data.path,3600);
 if(signedError)return NextResponse.json({data:{path:data.path,bucket},warning:"UPLOAD_OK_SIGNED_URL_FAILED"},{status:201});
 return NextResponse.json({data:{path:data.path,bucket,signedUrl:signed.signedUrl,expiresIn:3600}},{status:201});
}
