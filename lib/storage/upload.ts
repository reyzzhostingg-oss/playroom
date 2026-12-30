import { createClient } from "@/lib/supabase/client";

export type NexusBucket = "avatars"|"covers"|"chat-media"|"stories"|"attachments"|"voice-notes"|"community-media"|"cosmetics";
const limits:Record<NexusBucket,{bytes:number;mime:string[]}> = {
 avatars:{bytes:10*1024*1024,mime:["image/jpeg","image/png","image/webp","image/avif"]},
 covers:{bytes:15*1024*1024,mime:["image/jpeg","image/png","image/webp","image/avif"]},
 "chat-media":{bytes:50*1024*1024,mime:["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/mpeg","audio/mp4","audio/ogg","application/pdf","text/plain"]},
 stories:{bytes:50*1024*1024,mime:["image/jpeg","image/png","image/webp","image/avif","video/mp4","video/webm"]},
 attachments:{bytes:50*1024*1024,mime:["application/pdf","text/plain","application/zip","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]},
 "voice-notes":{bytes:25*1024*1024,mime:["audio/mpeg","audio/mp4","audio/ogg","audio/webm","audio/wav"]},
 "community-media":{bytes:50*1024*1024,mime:["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm"]},
 cosmetics:{bytes:10*1024*1024,mime:["image/png","image/webp","image/avif"]}
};
const ext:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","image/gif":"gif","video/mp4":"mp4","video/webm":"webm","audio/mpeg":"mp3","audio/mp4":"m4a","audio/ogg":"ogg","audio/webm":"webm","audio/wav":"wav","application/pdf":"pdf","text/plain":"txt","application/zip":"zip","application/msword":"doc","application/vnd.openxmlformats-officedocument.wordprocessingml.document":"docx"};

export async function uploadNexusFile(input:{bucket:NexusBucket;file:File;conversationId?:string}) {
 const {bucket,file,conversationId}=input;const rule=limits[bucket];
 if(!file.size||file.size>rule.bytes)throw new Error("Ukuran file melewati batas bucket.");
 if(!rule.mime.includes(file.type))throw new Error("Jenis file tidak diizinkan.");
 const supabase=createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)throw new Error("Silakan masuk sebelum mengunggah file.");
 let path:string;
 if(bucket==="chat-media"){
  if(!conversationId||!/^[0-9a-f-]{36}$/i.test(conversationId))throw new Error("ID percakapan diperlukan untuk media chat.");
  path=`${conversationId}/${user.id}/${crypto.randomUUID()}.${ext[file.type]||"bin"}`;
 }else path=`${user.id}/${crypto.randomUUID()}.${ext[file.type]||"bin"}`;
 const {data,error}=await supabase.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
 if(error)throw new Error(error.message);
 const {data:signed,error:signedError}=await supabase.storage.from(bucket).createSignedUrl(data.path,3600);
 if(signedError)throw new Error(signedError.message);
 return {bucket,path:data.path,signedUrl:signed.signedUrl,expiresIn:3600};
}
