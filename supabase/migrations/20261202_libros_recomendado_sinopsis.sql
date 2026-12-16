-- Inventario de libros del panel administrativo -> menú "Libros recomendados" del museo
-- Ejecutar una vez en Supabase (SQL Editor). Se puede volver a ejecutar sin problema.

-- 1. Columnas que usa el panel y que la tabla aún no tenía
alter table public.libros add column if not exists recomendado boolean not null default true;
alter table public.libros add column if not exists sinopsis text;

-- 2. El id lo genera la base de datos (el panel ya no lo manda)
alter table public.libros alter column id set default gen_random_uuid();

-- 3. Funciones de rol (security definer: evitan la recursión de reglas que consultan profiles).
--    Columnas reales de public.profiles: id, full_name, email, role, created_at.
create or replace function public.es_admin() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create or replace function public.es_personal_biblioteca() returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin', 'bibliotecario')) $$;

-- 4. Reglas de acceso: cualquiera puede leer (el museo es público); solo administradores y
--    bibliotecarios con sesión pueden agregar, editar o quitar libros.
alter table public.libros enable row level security;

drop policy if exists "libros_lectura_publica" on public.libros;
create policy "libros_lectura_publica" on public.libros
  for select using (true);

drop policy if exists "libros_escritura_personal" on public.libros;
create policy "libros_escritura_personal" on public.libros
  for all to authenticated
  using (public.es_personal_biblioteca())
  with check (public.es_personal_biblioteca());

-- 5. Un administrador puede asignar el rol de las cuentas que crea desde el panel (pestaña "Cuentas")
drop policy if exists "profiles_admin_actualiza" on public.profiles;
create policy "profiles_admin_actualiza" on public.profiles
  for update to authenticated
  using (public.es_admin())
  with check (public.es_admin());
