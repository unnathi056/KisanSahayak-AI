alter table public.scheme_catalog
  add column created_at timestamptz;

update public.scheme_catalog
set created_at = updated_at
where created_at is null;

alter table public.scheme_catalog
  alter column created_at set default now(),
  alter column created_at set not null;

create or replace function public.set_scheme_catalog_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = greatest(now(), old.updated_at + interval '1 millisecond');
  return new;
end;
$$;

create trigger scheme_catalog_set_updated_at
before update on public.scheme_catalog
for each row execute function public.set_scheme_catalog_updated_at();

alter table public.notifications
  alter column scheme_id drop not null,
  add column event_type text not null default 'scheme_match',
  add column event_key text;

update public.notifications as notification
set event_key = 'scheme:' || notification.scheme_id || ':' ||
  to_char(scheme.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
from public.scheme_catalog as scheme
where scheme.id = notification.scheme_id;

alter table public.notifications
  alter column event_key set not null,
  add constraint notifications_event_type_check
    check (event_type in ('profile_saved', 'scheme_match', 'scheme_updated')),
  add constraint notifications_event_key_check
    check (length(trim(event_key)) between 1 and 300);

alter table public.notifications
  drop constraint notifications_user_scheme_unique,
  add constraint notifications_user_event_unique unique (user_id, event_key);
