insert into public.nexus_achievement_catalog
  (achievement_key,title,description,icon,requirement_type,requirement_value,reward_xp,sort_order)
values
  ('first_message','Langkah Pertama','Kirim pesan pertamamu.','💬','messages',1,10,10),
  ('chat_starter','Pembuka Obrolan','Kirim 10 pesan.','🌱','messages',10,20,20),
  ('chat_regular','Aktif Mengobrol','Kirim 50 pesan.','🔥','messages',50,50,30),
  ('chat_veteran','Veteran Chat','Kirim 250 pesan.','⚡','messages',250,100,40),
  ('chat_legend','Legenda Percakapan','Kirim 1000 pesan.','👑','messages',1000,250,50),
  ('first_story','Momen Pertama','Bagikan Story pertamamu.','📸','stories',1,15,60),
  ('story_creator','Story Creator','Bagikan 10 Story.','🎞️','stories',10,50,70),
  ('story_star','Bintang Story','Bagikan 50 Story.','🌟','stories',50,125,80),
  ('xp_100','Mulai Bersinar','Kumpulkan 100 XP.','✨','xp',100,20,90),
  ('xp_500','Semangat Tinggi','Kumpulkan 500 XP.','💎','xp',500,50,100),
  ('xp_1000','Nexus Elite','Kumpulkan 1000 XP.','🏅','xp',1000,100,110),
  ('xp_5000','Nexus Legend','Kumpulkan 5000 XP.','🏆','xp',5000,300,120)
on conflict (achievement_key) do update set
 title=excluded.title, description=excluded.description, icon=excluded.icon,
 requirement_type=excluded.requirement_type, requirement_value=excluded.requirement_value,
 reward_xp=excluded.reward_xp, sort_order=excluded.sort_order;
