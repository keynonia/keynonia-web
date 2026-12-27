-- Manejar un equipo desde otro: canal privado por usuario. Solo la misma cuenta puede escuchar y mandar.
create policy "multipista control: escuchar lo propio" on realtime.messages for select to authenticated
  using (extension in ('broadcast', 'presence') and (select realtime.topic()) = 'multipista-control:' || (select auth.uid())::text);
create policy "multipista control: mandar a lo propio" on realtime.messages for insert to authenticated
  with check (extension in ('broadcast', 'presence') and (select realtime.topic()) = 'multipista-control:' || (select auth.uid())::text);
