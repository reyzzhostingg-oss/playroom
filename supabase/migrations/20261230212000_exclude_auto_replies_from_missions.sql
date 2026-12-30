-- Automated replies must not advance user-authored message missions.
do $$
declare
  v_definition text;
  v_old text := 'where m.sender_id = v_user_id and m.created_at >= v_start and m.created_at < v_end';
  v_new text := 'where m.sender_id = v_user_id and m.is_automated = false and m.created_at >= v_start and m.created_at < v_end';
begin
  v_definition := pg_catalog.pg_get_functiondef('public.nexus_claim_daily_mission(text)'::regprocedure);
  if position(v_old in v_definition) = 0 then
    raise exception 'MISSION_PATCH_TARGET_NOT_FOUND';
  end if;
  execute replace(v_definition, v_old, v_new);
end;
$$;
revoke all on function public.nexus_claim_daily_mission(text) from public, anon;
grant execute on function public.nexus_claim_daily_mission(text) to authenticated;
