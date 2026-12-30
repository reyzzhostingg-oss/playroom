-- Guarantee at most one ringing/active call per conversation, even under concurrent requests.
create unique index if not exists nexus_calls_one_active_per_conversation
  on public.nexus_calls (conversation_id)
  where status in ('ringing', 'active');
