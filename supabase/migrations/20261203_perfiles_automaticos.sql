-- Perfiles automáticos: cada usuario nuevo de Supabase Auth recibe su fila en public.profiles.
-- La app nunca inserta perfiles: los crea este disparador. Sin él, ningún usuario tiene perfil,
-- la base de datos no reconoce a nadie como admin y el alta de cuentas no puede guardar el rol.
-- Ejecutar una vez en Supabase -> SQL Editor (se puede repetir sin problema).
-- Columnas reales de public.profiles: id, full_name, email, role, created_at.

-- 0. Roles permitidos: 'admin' y 'bibliotecario' (los que asigna el administrador) y 'visitor', el
--    valor por defecto de la columna, sin permisos, con el que empieza toda cuenta nueva.
--    NOT VALID: no revisa filas viejas (no se modifica ningún dato existente), solo las nuevas.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'bibliotecario', 'visitor')) not valid;
alter table public.profiles alter column role set default 'visitor';

-- 1. Función del disparador. El rol siempre empieza como 'visitor': no se toma de los datos del
--    registro, porque cualquiera podría registrarse directo contra Supabase pidiendo ser admin.
--    El administrador asigna el rol después desde la pestaña "Cuentas".
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    'visitor'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Perfiles para los usuarios que ya existen y no tienen fila
insert into public.profiles (id, email, full_name, role)
select u.id,
       u.email,
       coalesce(nullif(u.raw_user_meta_data ->> 'full_name', ''), split_part(u.email, '@', 1)),
       'visitor'
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- 3. Cada quien puede leer su propio perfil (el panel lo necesita para saber tu rol)
alter table public.profiles enable row level security;
drop policy if exists "profiles_lee_el_propio" on public.profiles;
create policy "profiles_lee_el_propio" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.es_admin());

-- 4. DESPUÉS de ejecutar lo anterior, hazte administrador (cambia el correo):
-- update public.profiles set role = 'admin'
-- where id = (select id from auth.users where email = 'TU_CORREO_DE_ADMIN');
