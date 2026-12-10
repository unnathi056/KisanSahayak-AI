alter table public.profiles
  add column annual_family_income numeric(14, 2)
  check (annual_family_income >= 0);
