-- Material grabado del dueño (encargo 19 · Fase B · visto de Emilio 01-dic).
-- 1) `client_videos.tipo` acepta `material_dueno`: los clips que el dueño entrega (originales, enteros) conviven con los
--    videos raspados sin mezclarse (la lectura y las puertas filtran por tipo).
-- 2) El almacén `client-videos` sube su techo por archivo a 1 GiB: las tomas del dueño pesan ~0,5 GB y el techo viejo
--    de 50 MB (pensado para videos raspados) las rechazaba. El tope de 45 MB para lo RASPADO sigue en código (MAX_BYTES_DE_VIDEO).
-- Reversa versionada: supabase/reversas/202612011800_material_del_dueno_REVERSA.sql

alter table public.client_videos drop constraint if exists client_videos_tipo_check;
alter table public.client_videos add constraint client_videos_tipo_check
  check (tipo in ('reel','video_feed','historia','anuncio','video_web','material_dueno'));

update storage.buckets set file_size_limit = 1073741824 where id = 'client-videos';
