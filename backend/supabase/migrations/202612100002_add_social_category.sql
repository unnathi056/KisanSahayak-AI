alter table public.profiles
  add column if not exists social_category text
  check (social_category in ('general', 'obc', 'sc', 'st', 'prefer_not_to_say'));
