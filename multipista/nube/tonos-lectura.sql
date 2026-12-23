-- Multipista · tonos preparados: lo que lee la app (2026-12-23). Función nueva, solo lectura. No cambia nada existente.
-- Devuelve los tonos ya preparados de una canción, pero solo los hechos con el audio ACTUAL (si cambió el audio, no sirven)
-- y solo a cuentas que pueden usar Multipista y ver esa canción (las «por revisar» solo las ve la cuenta maestra).
create function public.mt_tonos_listos(p_cancion uuid) returns table (pista text, semitonos smallint, clave text, bytes integer)
  language sql stable security definer set search_path = ''
as $$
  select t.pista, t.semitonos, t.clave, t.bytes
    from public.mt_tonos t
    join public.mt_canciones c on c.id = t.cancion_id
   where t.cancion_id = p_cancion
     and public.mt_rol() is not null
     and (public.es_cuenta_maestra() or coalesce(c.datos->>'revisada', 'true') <> 'false')
     and t.firma = public.mt_tonos_firma(c.datos)
$$;
revoke all on function public.mt_tonos_listos(uuid) from public, anon;
grant execute on function public.mt_tonos_listos(uuid) to authenticated;
