create table if not exists public.scheme_document_checklist (
  user_id uuid not null references auth.users(id) on delete cascade,
  scheme_id text not null references public.scheme_catalog(id) on delete cascade,
  document_key text not null check (length(trim(document_key)) between 1 and 120),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, scheme_id, document_key)
);

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'scheme_document_checklist_set_updated_at'
      and tgrelid = 'public.scheme_document_checklist'::regclass
      and not tgisinternal
  ) then
    create trigger scheme_document_checklist_set_updated_at
      before update on public.scheme_document_checklist
      for each row execute function public.set_updated_at();
  end if;
end;
$$;

alter table public.scheme_document_checklist enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'scheme_document_checklist'
      and policyname = 'users manage own scheme document checklist'
  ) then
    create policy "users manage own scheme document checklist"
      on public.scheme_document_checklist
      for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;
end;
$$;

revoke all on public.scheme_document_checklist from anon, authenticated;
grant select, insert, update, delete on public.scheme_document_checklist to authenticated;
