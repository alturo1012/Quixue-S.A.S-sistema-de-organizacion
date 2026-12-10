-- =====================================================================
-- Planificador Qixue · Esquema para Supabase (PostgreSQL)
-- Ejecutar completo en: Supabase › SQL Editor › New query › Run
-- Se puede volver a ejecutar sin perder datos (usa "if not exists").
--
-- Quién ve qué (lo hace cumplir la base de datos con RLS, no solo la página):
--   · Gerencia (perfiles.area = 'todos'): ve y edita todo.
--   · Ventas / Marketing / Ventas de tienda: solo las actividades de su área.
--   · Ventas y Ventas de tienda: ven el inventario y solo sus propias ventas;
--     registran ventas, entradas y devoluciones de su área.
--   · Marketing no ve ventas ni inventario.
--   · Solo Gerencia crea productos, hace ajustes, anula movimientos y asigna áreas.
-- =====================================================================

-- ---------- Perfiles (un registro por usuario de Supabase Auth) ----------
create table if not exists public.perfiles (
  id      uuid primary key references auth.users (id) on delete cascade,
  nombre  text not null default '',
  email   text,
  area    text check (area in ('ventas', 'marketing', 'tienda', 'todos')),  -- null = sin asignar
  creado  timestamptz not null default now()
);

-- Área de quien hace la consulta. SECURITY DEFINER para que las políticas
-- puedan leer perfiles sin caer en recursión de RLS.
create or replace function public.mi_area()
returns text language sql stable security definer set search_path = public as $$
  select area from public.perfiles where id = auth.uid()
$$;

create or replace function public.es_gerente()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select area = 'todos' from public.perfiles where id = auth.uid()), false)
$$;

-- Al registrarse un usuario se crea su perfil (sin área: Gerencia se la asigna)
create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, nombre, email)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''), split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.crear_perfil();

-- Perfiles de usuarios que ya existían antes de correr este script
insert into public.perfiles (id, nombre, email)
select u.id, coalesce(nullif(u.raw_user_meta_data ->> 'nombre', ''), split_part(u.email, '@', 1)), u.email
from auth.users u
on conflict (id) do nothing;

-- ---------- Actividades ----------
create table if not exists public.tareas (
  id          text primary key,
  titulo      text not null,
  equipo      text not null check (equipo in ('ventas', 'marketing', 'tienda')),
  resp        text not null default '',
  fecha       date,
  estado      text not null default 'pendiente' check (estado in ('pendiente', 'curso', 'hecha')),
  nota        text not null default '',
  evidencias  jsonb not null default '[]'::jsonb,   -- [{ref, nombre, tipo, tam, fecha, por}]
  creada      bigint,
  hecha_en    bigint,
  act         bigint,
  origen      text
);
create index if not exists tareas_equipo_idx on public.tareas (equipo);

-- ---------- Productos ----------
create table if not exists public.productos (
  id         text primary key,
  sku        text unique,
  nombre     text not null,
  categoria  text not null default '',
  unidad     text not null default 'und',
  precio     numeric(14, 2) not null default 0,
  minimo     numeric(14, 2) not null default 0,   -- stock mínimo: por debajo hay alerta
  activo     boolean not null default true,
  creado     bigint,
  act        bigint,
  origen     text
);

-- ---------- Movimientos de inventario ----------
-- El stock de un producto es la suma de "delta" de sus movimientos.
create table if not exists public.movimientos (
  id          text primary key,
  tipo        text not null check (tipo in ('venta', 'entrada', 'devolucion', 'ajuste')),
  prod        text not null references public.productos (id) on delete restrict,
  sku         text not null default '',
  nombre      text not null default '',
  cant        numeric(14, 2) not null check (cant >= 0),
  delta       numeric(14, 2) not null,
  precio      numeric(14, 2) not null default 0,
  total       numeric(14, 2) not null default 0,
  area        text not null default '' check (area in ('ventas', 'tienda', '')),  -- '' = general
  resp        text not null default '',
  fecha       date not null default current_date,
  hora        bigint,
  nota        text not null default '',
  origen      text not null default 'manual',
  act         bigint,
  creado_por  uuid default auth.uid(),
  creado_en   timestamptz not null default now()
);
create index if not exists movimientos_prod_idx on public.movimientos (prod);
create index if not exists movimientos_fecha_idx on public.movimientos (fecha);

-- Stock por producto (lo calcula la base para que cada área vea el stock real
-- aunque no pueda ver las ventas de las otras áreas)
create or replace function public.stock_productos()
returns table (prod text, stock numeric) language sql stable security definer set search_path = public as $$
  select m.prod, sum(m.delta) from public.movimientos m
  where public.es_gerente() or public.mi_area() in ('ventas', 'tienda')
  group by m.prod
$$;

-- Validación de cada movimiento: signo correcto y no vender más de lo disponible
create or replace function public.validar_movimiento()
returns trigger language plpgsql security definer set search_path = public as $$
declare disponible numeric;
begin
  if new.tipo = 'venta' then
    new.delta := -new.cant;
    select coalesce(sum(delta), 0) into disponible from public.movimientos where prod = new.prod and id <> new.id;
    if new.cant > disponible then
      raise exception 'Stock insuficiente: quedan % unidades', disponible using errcode = 'P0001';
    end if;
  elsif new.tipo in ('entrada', 'devolucion') then
    new.delta := new.cant;
  end if;
  if tg_op = 'INSERT' then new.creado_por := auth.uid(); end if;
  return new;
end $$;

drop trigger if exists validar_movimiento on public.movimientos;
create trigger validar_movimiento before insert or update on public.movimientos
  for each row execute function public.validar_movimiento();

-- ---------- Permisos de las tablas para usuarios con sesión ----------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.perfiles, public.tareas, public.productos, public.movimientos to authenticated;
grant execute on function public.mi_area(), public.es_gerente(), public.stock_productos() to authenticated;

-- ---------- Seguridad por filas (RLS) ----------
alter table public.perfiles    enable row level security;
alter table public.tareas      enable row level security;
alter table public.productos   enable row level security;
alter table public.movimientos enable row level security;

-- Perfiles: cada uno ve el suyo; Gerencia ve y asigna áreas a todos
drop policy if exists perfiles_leer on public.perfiles;
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_gerente());
drop policy if exists perfiles_gerencia on public.perfiles;
create policy perfiles_gerencia on public.perfiles for update to authenticated
  using (public.es_gerente()) with check (public.es_gerente());

-- Actividades: solo las del área propia; Gerencia todas
drop policy if exists tareas_area on public.tareas;
create policy tareas_area on public.tareas for all to authenticated
  using (public.es_gerente() or equipo = public.mi_area())
  with check (public.es_gerente() or equipo = public.mi_area());

-- Productos: leen Ventas, Ventas de tienda y Gerencia; solo Gerencia modifica
drop policy if exists productos_leer on public.productos;
create policy productos_leer on public.productos for select to authenticated
  using (public.es_gerente() or public.mi_area() in ('ventas', 'tienda'));
drop policy if exists productos_gerencia on public.productos;
create policy productos_gerencia on public.productos for all to authenticated
  using (public.es_gerente()) with check (public.es_gerente());

-- Movimientos: cada área ve los suyos y los generales; Gerencia todos
drop policy if exists movimientos_leer on public.movimientos;
create policy movimientos_leer on public.movimientos for select to authenticated
  using (public.es_gerente() or (public.mi_area() in ('ventas', 'tienda') and (area = public.mi_area() or area = '')));
drop policy if exists movimientos_crear on public.movimientos;
create policy movimientos_crear on public.movimientos for insert to authenticated
  with check (public.es_gerente()
    or (public.mi_area() in ('ventas', 'tienda') and area = public.mi_area() and tipo in ('venta', 'entrada', 'devolucion')));
drop policy if exists movimientos_gerencia_editar on public.movimientos;
create policy movimientos_gerencia_editar on public.movimientos for update to authenticated
  using (public.es_gerente()) with check (public.es_gerente());
drop policy if exists movimientos_gerencia_borrar on public.movimientos;
create policy movimientos_gerencia_borrar on public.movimientos for delete to authenticated
  using (public.es_gerente());

-- ---------- Evidencias (Supabase Storage) ----------
-- Bucket privado. Cada archivo va en una carpeta con el área de la actividad:
-- evidencias/<area>/<archivo>. Cada área solo ve y sube a su carpeta.
insert into storage.buckets (id, name, public, file_size_limit)
values ('evidencias', 'evidencias', false, 20971520)   -- 20 MB por archivo
on conflict (id) do nothing;

drop policy if exists evidencias_leer on storage.objects;
create policy evidencias_leer on storage.objects for select to authenticated
  using (bucket_id = 'evidencias' and (public.es_gerente() or (storage.foldername(name))[1] = public.mi_area()));
drop policy if exists evidencias_subir on storage.objects;
create policy evidencias_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'evidencias' and (public.es_gerente() or (storage.foldername(name))[1] = public.mi_area()));
drop policy if exists evidencias_borrar on storage.objects;
create policy evidencias_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'evidencias' and public.es_gerente());

-- ---------- Cambios en vivo (Realtime) ----------
do $$
declare t text;
begin
  foreach t in array array['tareas', 'productos', 'movimientos', 'perfiles'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
