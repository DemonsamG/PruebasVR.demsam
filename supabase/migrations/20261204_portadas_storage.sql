-- Portadas de libros: espacio público en Supabase Storage para las fotos que se suben desde el panel.
-- Ejecutar una vez en Supabase -> SQL Editor (se puede repetir sin problema).
-- Requiere la función public.es_personal_biblioteca() de 20261202_libros_recomendado_sinopsis.sql.

-- 1. Bucket público "portadas" (cualquiera puede ver las imágenes; máx. 5 MB, solo imágenes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portadas', 'portadas', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Reglas: leer es público; subir, reemplazar o borrar solo admin y bibliotecario
drop policy if exists "portadas_lectura_publica" on storage.objects;
create policy "portadas_lectura_publica" on storage.objects
  for select using (bucket_id = 'portadas');

drop policy if exists "portadas_subir_personal" on storage.objects;
create policy "portadas_subir_personal" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portadas' and public.es_personal_biblioteca());

drop policy if exists "portadas_editar_personal" on storage.objects;
create policy "portadas_editar_personal" on storage.objects
  for update to authenticated
  using (bucket_id = 'portadas' and public.es_personal_biblioteca())
  with check (bucket_id = 'portadas' and public.es_personal_biblioteca());

drop policy if exists "portadas_borrar_personal" on storage.objects;
create policy "portadas_borrar_personal" on storage.objects
  for delete to authenticated
  using (bucket_id = 'portadas' and public.es_personal_biblioteca());
