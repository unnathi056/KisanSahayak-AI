alter table public.profiles
  add column if not exists irrigation_types text[]
    check (
      irrigation_types is null
      or irrigation_types <@ array[
        'rainfed',
        'borewell',
        'open_well',
        'canal',
        'drip_irrigation',
        'sprinkler_irrigation',
        'other'
      ]::text[]
    ),
  add column if not exists irrigation_other text
    check (irrigation_other is null or length(trim(irrigation_other)) between 1 and 120);
