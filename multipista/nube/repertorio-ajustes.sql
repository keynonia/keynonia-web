-- Volumen del pad y «Volumen parejo» de cada repertorio. Los ve todo el equipo; los cambian el administrador y sus delegados.
-- Va después de repertorio-opciones.sql (usa sus funciones mt_ve_repertorio y mt_manda_repertorio).
create table public.mt_repertorio_ajustes (
  repertorio_id   uuid primary key references public.repertorios(id) on delete cascade,
  datos           jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object' and length(datos::text) < 1000),
  actualizado     timestamptz not null default now(),
  actualizado_por uuid default auth.uid() references auth.users(id) on delete set null
);

create function public.mt_repertorio_ajustes_sello() returns trigger
language plpgsql set search_path to '' as $$
begin
  new.actualizado := now();
  new.actualizado_por := auth.uid();
  return new;
end $$;
revoke all on function public.mt_repertorio_ajustes_sello() from public, anon, authenticated;
create trigger mt_repertorio_ajustes_sello before insert or update on public.mt_repertorio_ajustes
  for each row execute function public.mt_repertorio_ajustes_sello();

alter table public.mt_repertorio_ajustes enable row level security;
create policy mt_repertorio_ajustes_ver on public.mt_repertorio_ajustes for select to authenticated using (public.mt_ve_repertorio(repertorio_id));
create policy mt_repertorio_ajustes_crear on public.mt_repertorio_ajustes for insert to authenticated with check (public.mt_manda_repertorio(repertorio_id));
create policy mt_repertorio_ajustes_editar on public.mt_repertorio_ajustes for update to authenticated
  using (public.mt_manda_repertorio(repertorio_id)) with check (public.mt_manda_repertorio(repertorio_id));
create policy mt_repertorio_ajustes_quitar on public.mt_repertorio_ajustes for delete to authenticated using (public.mt_manda_repertorio(repertorio_id));
revoke all on public.mt_repertorio_ajustes from anon, authenticated;
grant select, insert, update, delete on public.mt_repertorio_ajustes to authenticated;
