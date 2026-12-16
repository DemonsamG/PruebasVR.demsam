-- Diagnóstico: ¿por qué Supabase no me deja guardar libros?
-- Ejecutar en Supabase -> SQL Editor. Cambia el correo en la línea marcada (aparece 2 veces).

-- 1. ¿Tu usuario tiene perfil y qué valor exacto tiene "role"? (entre corchetes para ver espacios o mayúsculas)
select u.id, u.email, p.id is not null as tiene_perfil, '[' || coalesce(p.role, '(vacío)') || ']' as role_exacto
from auth.users u
left join public.profiles p on p.id = u.id
where u.email = 'TU_CORREO_DE_ADMIN';            -- <- cambia aquí

-- 2. ¿Qué dicen las funciones de rol si las ejecuta tu usuario?
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from auth.users where email = 'TU_CORREO_DE_ADMIN'), 'role', 'authenticated')::text,   -- <- y aquí
  true);
select public.es_admin() as es_admin, public.es_personal_biblioteca() as es_personal;

-- 3. Cuerpo actual de las funciones (debe decir role, no rol)
select proname, prosrc from pg_proc where proname in ('es_admin', 'es_personal_biblioteca');

-- 4. Todas las reglas de libros y profiles (una regla RESTRICTIVE puede bloquear aunque otra permita)
select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('libros', 'profiles')
order by tablename, policyname;
