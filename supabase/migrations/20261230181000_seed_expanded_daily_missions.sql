insert into public.nexus_daily_mission_definitions
 (mission_key,title,description,action_type,goal,reward_xp,sort_order,active)
values
 ('send_3_messages','Mulai Ngobrol','Kirim 3 pesan hari ini.','messages',3,10,5,true),
 ('send_30_messages','Obrolan Ramai','Kirim 30 pesan hari ini.','messages',30,70,25,true),
 ('send_50_messages','Komunikator','Kirim 50 pesan hari ini.','messages',50,100,35,true),
 ('post_2_stories','Pencerita Aktif','Bagikan 2 Story hari ini.','stories',2,45,40,true),
 ('post_3_stories','Story Marathon','Bagikan 3 Story hari ini.','stories',3,65,50,true),
 ('post_5_stories','Kreator Harian','Bagikan 5 Story hari ini.','stories',5,100,60,true)
on conflict (mission_key) do update set title=excluded.title,description=excluded.description,
 action_type=excluded.action_type,goal=excluded.goal,reward_xp=excluded.reward_xp,
 sort_order=excluded.sort_order,active=excluded.active;
