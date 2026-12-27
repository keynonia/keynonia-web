-- Salidas de audio por interfaz, guardadas en la cuenta de cada persona. Solo la propia persona las ve y las cambia.
create table public.mt_interfaces (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  interfaz    text not null check (length(interfaz) between 1 and 200),
  datos       jsonb not null check (jsonb_typeof(datos) = 'object' and length(datos::text) < 400000),
  actualizado timestamptz not null default now(),
  primary key (user_id, interfaz)
);
alter table public.mt_interfaces enable row level security;
create policy "cada persona, sus interfaces" on public.mt_interfaces for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.mt_interfaces from anon, authenticated;
grant select, insert, update, delete on public.mt_interfaces to authenticated;
