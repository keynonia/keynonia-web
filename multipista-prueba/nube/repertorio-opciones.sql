-- Transiciones de cada repertorio (pasar sola a la siguiente, transición cruzada, platillos finales y pad al finalizar).
-- Son del repertorio, nunca de la canción. Las ve todo el equipo; las cambian el administrador y sus delegados.
create table public.mt_repertorio_opciones (
  repertorio_id   uuid not null references public.repertorios(id) on delete cascade,
  cancion_id      uuid not null references public.mis_canciones(id) on delete cascade,
  datos           jsonb not null default '{}'::jsonb check (jsonb_typeof(datos) = 'object' and length(datos::text) < 2000),
  actualizado     timestamptz not null default now(),
  actualizado_por uuid default auth.uid() references auth.users(id) on delete set null,
  primary key (repertorio_id, cancion_id)
);
create index mt_repertorio_opciones_cancion on public.mt_repertorio_opciones (cancion_id);

create function public.mt_ve_repertorio(p_rep uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.repertorios r where r.id = p_rep and public.es_miembro_de(r.organizacion_id))
$$;
create function public.mt_manda_repertorio(p_rep uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (
    select 1 from public.repertorios r where r.id = p_rep
      and not public.org_congelada(r.organizacion_id)
      and public.es_miembro_de(r.organizacion_id)
      and (public.es_admin_de(r.organizacion_id)
        or exists (select 1 from public.mt_delegados d where d.organizacion_id = r.organizacion_id and d.user_id = auth.uid())
        or exists (select 1 from public.organizaciones o where o.id = r.organizacion_id and o.midi_global_delegado_id = auth.uid())))
$$;
revoke all on function public.mt_ve_repertorio(uuid), public.mt_manda_repertorio(uuid) from public, anon;
grant execute on function public.mt_ve_repertorio(uuid), public.mt_manda_repertorio(uuid) to authenticated;

create function public.mt_repertorio_opciones_sello() returns trigger
language plpgsql set search_path to '' as $$
begin
  new.actualizado := now();
  new.actualizado_por := auth.uid();
  return new;
end $$;
revoke all on function public.mt_repertorio_opciones_sello() from public, anon, authenticated;
create trigger mt_repertorio_opciones_sello before insert or update on public.mt_repertorio_opciones
  for each row execute function public.mt_repertorio_opciones_sello();

alter table public.mt_repertorio_opciones enable row level security;
create policy mt_repertorio_opciones_ver on public.mt_repertorio_opciones for select to authenticated using (public.mt_ve_repertorio(repertorio_id));
create policy mt_repertorio_opciones_crear on public.mt_repertorio_opciones for insert to authenticated with check (public.mt_manda_repertorio(repertorio_id));
create policy mt_repertorio_opciones_editar on public.mt_repertorio_opciones for update to authenticated
  using (public.mt_manda_repertorio(repertorio_id)) with check (public.mt_manda_repertorio(repertorio_id));
create policy mt_repertorio_opciones_quitar on public.mt_repertorio_opciones for delete to authenticated using (public.mt_manda_repertorio(repertorio_id));
revoke all on public.mt_repertorio_opciones from anon, authenticated;
grant select, insert, update, delete on public.mt_repertorio_opciones to authenticated;
