-- =====================================================================
-- Planificador Qixue · Asignar el primer gerente
-- 1. Abre la página y crea tu cuenta con «Crear cuenta» (o créala en
--    Supabase › Authentication › Users › Add user).
-- 2. Cambia el correo de abajo por el tuyo y ejecuta este script.
-- Después, desde la página, Gerencia asigna el área de las demás personas
-- en Administración › Personas y áreas.
-- =====================================================================
update public.perfiles
set area = 'todos'
where lower(email) = lower('tu-correo@empresa.com');

-- Comprobar
select nombre, email, area from public.perfiles order by creado;
