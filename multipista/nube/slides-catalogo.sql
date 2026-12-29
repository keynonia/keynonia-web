-- Las marcas de slides de una iglesia pasan al catálogo, y de ahí a las que nunca marcaron esa canción.
-- Solo la cuenta maestra. No cambia nada de los proyectos de las iglesias.
create function public.mt_slides_de_iglesias(p_cancion uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
begin
  if not coalesce(public.es_cuenta_maestra(), false) then raise exception 'Solo la cuenta maestra puede ver las marcas de las iglesias'; end if;
  return jsonb_build_object(
    'catalogo', (select jsonb_build_object('bpm', c.bpm, 'slides', c.datos->'slides', 'tempos', c.datos->'tempos', 'auto', c.datos->'auto',
        'tracks', (select jsonb_agg(jsonb_build_object('id', t->'id', 'ch', t->'ch', 'name', t->'name', 'clips', t->'clips')) from jsonb_array_elements(c.datos->'tracks') t))
      from public.mt_canciones c where c.id = p_cancion),
    'iglesias', coalesce((select jsonb_agg(jsonb_build_object('organizacion_id', p.organizacion_id, 'nombre', o.nombre, 'actualizado', p.actualizado,
        'datos', jsonb_build_object('bpm', p.datos->'bpm', 'slides', p.datos->'slides', 'tempos', p.datos->'tempos', 'auto', p.datos->'auto',
          'tracks', (select jsonb_agg(jsonb_build_object('id', t->'id', 'ch', t->'ch', 'name', t->'name', 'clips', t->'clips')) from jsonb_array_elements(p.datos->'tracks') t))) order by o.nombre)
      from public.mt_proyectos p join public.organizaciones o on o.id = p.organizacion_id
      where p.cancion_id = p_cancion and p.repertorio_id is null and jsonb_typeof(p.datos->'slides') = 'array' and p.datos->'slides' <> '[]'::jsonb), '[]'::jsonb));
end $$;

create function public.mt_llevar_slides(p_cancion uuid, p_organizacion uuid, p_version timestamptz) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_slides jsonb; v_version timestamptz; v_antes timestamptz; v_ahora timestamptz;
begin
  if not coalesce(public.es_cuenta_maestra(), false) then raise exception 'Solo la cuenta maestra puede cambiar el catálogo'; end if;
  select p.datos->'slides', p.actualizado into v_slides, v_version from public.mt_proyectos p
    where p.cancion_id = p_cancion and p.organizacion_id = p_organizacion and p.repertorio_id is null;
  if v_slides is null or jsonb_typeof(v_slides) <> 'array' or v_slides = '[]'::jsonb then raise exception 'Esa iglesia no tiene marcas en esta canción'; end if;
  if v_version is distinct from p_version then raise exception 'La iglesia acaba de cambiar sus marcas: míralas de nuevo'; end if;
  select c.actualizado into v_antes from public.mt_canciones c where c.id = p_cancion for update;
  if not found then raise exception 'Esa canción no está en el catálogo'; end if;
  update public.mt_canciones c set datos = jsonb_set(c.datos, '{slides}', v_slides) where c.id = p_cancion returning c.actualizado into v_ahora;
  return jsonb_build_object('slides', v_slides, 'antes', v_antes, 'actualizado', v_ahora);
end $$;

revoke all on function public.mt_slides_de_iglesias(uuid), public.mt_llevar_slides(uuid, uuid, timestamptz) from public, anon;
grant execute on function public.mt_slides_de_iglesias(uuid), public.mt_llevar_slides(uuid, uuid, timestamptz) to authenticated;
