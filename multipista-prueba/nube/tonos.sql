-- Multipista · tonos preparados (2026-12-22). Tablas y funciones nuevas (prefijo mt_). No cambia columnas ni datos existentes.
--
-- Qué hace:
--   · Cuando una canción queda autorizada (o se sube directo al catálogo, o cambian sus pistas con tono), se anota un
--     trabajo pendiente. Un programa en el computador de Matías toma los trabajos, calcula los tonos de −6 a +5 de las
--     pistas que cambian de tono, los sube al almacén de archivos (Cloudflare, mismo portero de siempre) y los anota.
--   · Ese programa se identifica con una llave propia (solo se guarda su huella). La llave no es una cuenta: solo sirve
--     para las funciones de abajo y para el portero (leer audios y escribir archivos de tono; nada más).
--   · Los músicos solo pueden LEER la lista de tonos listos (de canciones que ya pueden ver).
--
-- Pistas que NO cambian de tono (igual que en Multipista): bateria, loop (percusión), click, guia.
begin;

-- ---------- Llaves de los programas trabajadores ----------
create table public.mt_trabajadores (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  llave_hash  text not null unique,               -- sha256 de la llave; la llave misma no se guarda
  creado      timestamptz not null default now(),
  ultimo_uso  timestamptz
);
alter table public.mt_trabajadores enable row level security;
revoke all on public.mt_trabajadores from anon, authenticated;   -- sin políticas: nadie la lee desde fuera

-- ---------- Huella de las pistas que cambian de tono ----------
-- Si cambia el audio de una de esas pistas (o se agrega o quita una), la huella cambia y los tonos viejos dejan de valer.
create function public.mt_tonos_firma(p_datos jsonb) returns text
  language sql immutable set search_path = ''
as $$
  select coalesce(md5(string_agg((t->>'id') || ':' || coalesce(t->>'bytes', '0') || ':' || coalesce(t->>'clave', ''), ',' order by t->>'id')), '')
  from jsonb_array_elements(coalesce(p_datos->'tracks', '[]'::jsonb)) t
  where coalesce(t->>'ch', '') not in ('bateria', 'loop', 'click', 'guia')
$$;

-- ---------- Trabajos y tonos listos ----------
create table public.mt_tonos_trabajos (
  id          uuid primary key default gen_random_uuid(),
  cancion_id  uuid not null references public.mt_canciones (id) on delete cascade,
  firma       text not null,
  tonos       smallint[] not null default '{-6,-5,-4,-3,-2,-1,1,2,3,4,5}',
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'trabajando', 'listo', 'error')),
  intentos    smallint not null default 0,
  error       text,
  no_antes    timestamptz,                         -- tras un fallo, no se vuelve a intentar antes de esta hora
  trabajador  uuid references public.mt_trabajadores (id) on delete set null,
  creado      timestamptz not null default now(),
  tomado      timestamptz,
  terminado   timestamptz
);
create unique index mt_tonos_un_trabajo_activo on public.mt_tonos_trabajos (cancion_id) where estado in ('pendiente', 'trabajando');
create index mt_tonos_trabajos_cola on public.mt_tonos_trabajos (creado) where estado = 'pendiente';

create table public.mt_tonos (
  cancion_id  uuid not null references public.mt_canciones (id) on delete cascade,
  pista       text not null,                       -- id de la pista dentro de mt_canciones.datos.tracks
  semitonos   smallint not null check (semitonos between -12 and 12 and semitonos <> 0),
  firma       text not null,                       -- huella de la canción con la que se calculó
  clave       text not null,                       -- dónde está el archivo en el almacén
  bytes       integer not null check (bytes > 0),
  creado      timestamptz not null default now(),
  primary key (cancion_id, pista, semitonos)
);

alter table public.mt_tonos_trabajos enable row level security;
alter table public.mt_tonos enable row level security;
revoke all on public.mt_tonos_trabajos, public.mt_tonos from anon, authenticated;
grant select on public.mt_tonos_trabajos, public.mt_tonos to authenticated;
create policy mt_tonos_trabajos_ver on public.mt_tonos_trabajos
  for select to authenticated using (public.es_cuenta_maestra());
create policy mt_tonos_ver on public.mt_tonos
  for select to authenticated using (public.mt_rol() is not null
    and exists (select 1 from public.mt_canciones c where c.id = mt_tonos.cancion_id));   -- solo de canciones que esa cuenta puede ver

-- ---------- Anotar un trabajo ----------
create function public.mt_tonos_encolar(p_cancion uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
declare d jsonb; f text;
begin
  select datos into d from public.mt_canciones where id = p_cancion;
  if d is null or coalesce(d->>'revisada', 'true') = 'false' then return; end if;   -- las «por revisar» no
  f := public.mt_tonos_firma(d);
  if f = '' then return; end if;                                                    -- sin pistas que cambien de tono
  if exists (select 1 from public.mt_tonos_trabajos j
             where j.cancion_id = p_cancion and j.firma = f and j.estado in ('listo', 'pendiente', 'trabajando')) then return; end if;
  insert into public.mt_tonos_trabajos (cancion_id, firma) values (p_cancion, f) on conflict do nothing;
end $$;
revoke all on function public.mt_tonos_encolar(uuid) from public, anon, authenticated;

create function public.mt_tonos_al_cambiar() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(new.datos->>'revisada', 'true') <> 'false'
     and (tg_op = 'INSERT'
          or coalesce(old.datos->>'revisada', 'true') = 'false'
          or public.mt_tonos_firma(old.datos) is distinct from public.mt_tonos_firma(new.datos)) then
    perform public.mt_tonos_encolar(new.id);
  end if;
  return null;
exception when others then
  return null;   -- guardar o autorizar una canción nunca debe fallar por culpa de la lista de tonos
end $$;
revoke all on function public.mt_tonos_al_cambiar() from public, anon, authenticated;
create trigger mt_canciones_tonos after insert or update of datos on public.mt_canciones
  for each row execute function public.mt_tonos_al_cambiar();

-- Para las canciones que ya estaban autorizadas antes de este cambio: la cuenta maestra las anota todas (o una).
create function public.mt_tonos_encolar_catalogo(p_cancion uuid default null) returns integer
  language plpgsql security definer set search_path = ''
as $$
declare n integer := 0; r record;
begin
  if not public.es_cuenta_maestra() then raise exception 'Solo la cuenta maestra' using errcode = '42501'; end if;
  for r in select id from public.mt_canciones where p_cancion is null or id = p_cancion loop
    perform public.mt_tonos_encolar(r.id);
  end loop;
  select count(*) into n from public.mt_tonos_trabajos where estado = 'pendiente';
  return n;
end $$;
revoke all on function public.mt_tonos_encolar_catalogo(uuid) from public, anon;
grant execute on function public.mt_tonos_encolar_catalogo(uuid) to authenticated;

-- ---------- Lo que usa el programa trabajador (se identifica con su llave) ----------
create function public.mt_trabajador_id(p_llave text) returns uuid
  language sql stable security definer set search_path = ''
as $$ select id from public.mt_trabajadores where llave_hash = encode(sha256(convert_to(coalesce(p_llave, ''), 'UTF8')), 'hex') $$;
revoke all on function public.mt_trabajador_id(text) from public, anon, authenticated;

-- Lo usa el portero de Cloudflare para saber si una llave es buena.
create function public.mt_trabajador_ok(p_llave text) returns boolean
  language sql stable security definer set search_path = ''
as $$ select public.mt_trabajador_id(p_llave) is not null $$;
revoke all on function public.mt_trabajador_ok(text) from public;
grant execute on function public.mt_trabajador_ok(text) to anon, authenticated;

-- Al abrirse, el programa suelta lo que dejó a medias la vez anterior (solo hay un programa por llave).
create function public.mt_tonos_soltar(p_llave text) returns integer
  language plpgsql security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave); n integer;
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  update public.mt_tonos_trabajos set estado = case when intentos >= 3 then 'error' else 'pendiente' end,
         error = case when intentos >= 3 then 'Se interrumpió demasiadas veces' else error end
   where estado = 'trabajando' and trabajador = w;
  get diagnostics n = row_count;
  return n;
end $$;

-- Toma el trabajo más antiguo. Devuelve null si no hay nada pendiente.
create function public.mt_tonos_tomar(p_llave text) returns jsonb
  language plpgsql security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave); j public.mt_tonos_trabajos; c record; f text;
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  update public.mt_trabajadores set ultimo_uso = now() where id = w;
  -- un trabajo «trabajando» hace más de 3 horas se dio por perdido
  update public.mt_tonos_trabajos set estado = case when intentos >= 3 then 'error' else 'pendiente' end,
         error = case when intentos >= 3 then 'Se perdió: tardó más de 3 horas' else error end
   where estado = 'trabajando' and tomado < now() - interval '3 hours';
  select * into j from public.mt_tonos_trabajos
   where estado = 'pendiente' and (no_antes is null or no_antes <= now())
   order by creado limit 1 for update skip locked;
  if not found then return null; end if;
  select id, titulo, artista, datos into c from public.mt_canciones where id = j.cancion_id;
  f := public.mt_tonos_firma(c.datos);
  if f = '' or coalesce(c.datos->>'revisada', 'true') = 'false' then
    update public.mt_tonos_trabajos set estado = 'error', error = 'La canción ya no tiene pistas con tono o dejó de estar autorizada', terminado = now() where id = j.id;
    return null;
  end if;
  update public.mt_tonos_trabajos set estado = 'trabajando', tomado = now(), intentos = intentos + 1, trabajador = w, error = null, firma = f where id = j.id;
  return jsonb_build_object(
    'trabajo', j.id, 'cancion', j.cancion_id, 'titulo', c.titulo, 'artista', c.artista, 'firma', f, 'tonos', to_jsonb(j.tonos),
    'pistas', (select coalesce(jsonb_agg(jsonb_build_object('id', t->>'id', 'nombre', t->>'name', 'ch', t->>'ch', 'clave', t->>'clave',
                                                          'bytes', coalesce((t->>'bytes')::bigint, 0)) order by t->>'id'), '[]'::jsonb)
                 from jsonb_array_elements(c.datos->'tracks') t
                where coalesce(t->>'ch', '') not in ('bateria', 'loop', 'click', 'guia')));
end $$;

-- Qué tonos de ese trabajo ya estaban listos (para retomar sin repetir).
create function public.mt_tonos_hechos(p_llave text, p_trabajo uuid) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave);
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('pista', t.pista, 'semitonos', t.semitonos))
                     from public.mt_tonos t join public.mt_tonos_trabajos j on j.cancion_id = t.cancion_id and j.firma = t.firma
                    where j.id = p_trabajo), '[]'::jsonb);
end $$;

-- Anota un tono listo (el archivo ya está subido al almacén).
create function public.mt_tonos_pista_lista(p_llave text, p_trabajo uuid, p_pista text, p_semitonos smallint, p_clave text, p_bytes integer) returns void
  language plpgsql security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave); j public.mt_tonos_trabajos;
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  select * into j from public.mt_tonos_trabajos where id = p_trabajo and estado = 'trabajando' and trabajador = w;
  if not found then raise exception 'Ese trabajo no está en curso' using errcode = '22023'; end if;
  if p_clave !~ ('^canciones/' || j.cancion_id::text || '/[0-9a-f-]{36}_t[pm][0-9]{1,2}\.ogg$') then raise exception 'Nombre de archivo no válido' using errcode = '22023'; end if;
  insert into public.mt_tonos (cancion_id, pista, semitonos, firma, clave, bytes)
  values (j.cancion_id, p_pista, p_semitonos, j.firma, p_clave, p_bytes)
  on conflict (cancion_id, pista, semitonos) do update set firma = excluded.firma, clave = excluded.clave, bytes = excluded.bytes, creado = now();
end $$;

create function public.mt_tonos_terminar(p_llave text, p_trabajo uuid) returns void
  language plpgsql security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave); j public.mt_tonos_trabajos;
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  update public.mt_tonos_trabajos set estado = 'listo', terminado = now(), error = null
   where id = p_trabajo and estado = 'trabajando' and trabajador = w returning * into j;
  if found then perform public.mt_tonos_encolar(j.cancion_id); end if;   -- si el audio cambió mientras tanto, se vuelve a anotar
end $$;

create function public.mt_tonos_fallar(p_llave text, p_trabajo uuid, p_error text, p_reintentar boolean default true) returns void
  language plpgsql security definer set search_path = ''
as $$
declare w uuid := public.mt_trabajador_id(p_llave);
begin
  if w is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  update public.mt_tonos_trabajos
     set estado = case when p_reintentar and intentos < 3 then 'pendiente' else 'error' end,
         no_antes = case when p_reintentar and intentos < 3 then now() + (intentos * interval '10 minutes') end,
         error = left(coalesce(p_error, 'Error'), 500),
         terminado = case when p_reintentar and intentos < 3 then null else now() end
   where id = p_trabajo and estado = 'trabajando' and trabajador = w;
end $$;

create function public.mt_tonos_estado(p_llave text) returns jsonb
  language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.mt_trabajador_id(p_llave) is null then raise exception 'Llave inválida' using errcode = '28000'; end if;
  return jsonb_build_object(
    'pendientes', (select count(*) from public.mt_tonos_trabajos where estado = 'pendiente'),
    'trabajando', (select count(*) from public.mt_tonos_trabajos where estado = 'trabajando'),
    'listos',     (select count(*) from public.mt_tonos_trabajos where estado = 'listo'),
    'errores',    (select count(*) from public.mt_tonos_trabajos where estado = 'error'));
end $$;

revoke all on function public.mt_tonos_soltar(text), public.mt_tonos_tomar(text), public.mt_tonos_hechos(text, uuid),
  public.mt_tonos_pista_lista(text, uuid, text, smallint, text, integer), public.mt_tonos_terminar(text, uuid),
  public.mt_tonos_fallar(text, uuid, text, boolean), public.mt_tonos_estado(text) from public;
grant execute on function public.mt_tonos_soltar(text), public.mt_tonos_tomar(text), public.mt_tonos_hechos(text, uuid),
  public.mt_tonos_pista_lista(text, uuid, text, smallint, text, integer), public.mt_tonos_terminar(text, uuid),
  public.mt_tonos_fallar(text, uuid, text, boolean), public.mt_tonos_estado(text) to anon, authenticated;

commit;

-- La llave del programa se registra aparte (solo su huella):
--   insert into public.mt_trabajadores (nombre, llave_hash) values ('Computador de Matías', '<sha256 de la llave>');
