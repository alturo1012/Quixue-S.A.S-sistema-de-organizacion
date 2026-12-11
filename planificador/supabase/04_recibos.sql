-- 04_recibos.sql: recibos adjuntos a las ventas y demás movimientos (versión 2.1).
-- Si ya corriste 01_esquema.sql antes, pega este archivo completo en SQL Editor › New query
-- y pulsa Run una sola vez. Se puede volver a correr sin perder datos.

-- 1) Columna para la lista de recibos de cada movimiento: [{ref, nombre, tipo, tam, fecha, por}]
alter table public.movimientos add column if not exists recibos jsonb not null default '[]'::jsonb;

-- 2) Adjuntar un recibo a un movimiento que ya existe.
--    Ventas y Ventas de tienda solo pueden hacerlo en los movimientos de su área; Gerencia en todos.
--    Solo agrega: quitar un recibo lo hace Gerencia (que sí puede editar movimientos).
create or replace function public.agregar_recibo(p_id text, p_recibo jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.movimientos;
begin
  select * into m from public.movimientos where id = p_id;
  if not found then raise exception 'Movimiento no encontrado' using errcode = 'P0002'; end if;
  if not (public.es_gerente() or (public.mi_area() in ('ventas', 'tienda') and m.area = public.mi_area())) then
    raise exception 'sin-permiso' using errcode = '42501';
  end if;
  if jsonb_typeof(p_recibo) <> 'object' or coalesce(p_recibo->>'ref', '') = '' then
    raise exception 'Recibo no válido' using errcode = '22023';
  end if;
  -- El archivo tiene que estar en la carpeta del área del movimiento
  if split_part(p_recibo->>'ref', '/', 1) <> coalesce(nullif(m.area, ''), 'general') then
    raise exception 'Recibo no válido' using errcode = '22023';
  end if;
  if jsonb_array_length(m.recibos) >= 10 then
    raise exception 'Máximo 10 recibos por movimiento' using errcode = 'P0001';
  end if;
  update public.movimientos
     set recibos = recibos || jsonb_build_array(p_recibo - 'url'), act = (extract(epoch from now()) * 1000)::bigint
   where id = p_id;
  return (select recibos from public.movimientos where id = p_id);
end $$;
revoke all on function public.agregar_recibo(text, jsonb) from public, anon;
grant execute on function public.agregar_recibo(text, jsonb) to authenticated;

-- 3) Archivos: los recibos van al mismo bucket privado "evidencias", en <área>/recibos/...
--    Los de movimientos generales (sin área) van en general/recibos/...: los sube Gerencia
--    y los pueden ver Ventas y Ventas de tienda, igual que ven esos movimientos.
drop policy if exists evidencias_leer on storage.objects;
create policy evidencias_leer on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and (
    public.es_gerente()
    or (storage.foldername(name))[1] = public.mi_area()
    or ((storage.foldername(name))[1] = 'general' and public.mi_area() in ('ventas', 'tienda'))));
