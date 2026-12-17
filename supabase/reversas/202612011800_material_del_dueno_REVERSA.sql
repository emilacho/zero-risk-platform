-- REVERSA de 202612011800_material_del_dueno.sql (solo si Emilio pide volver atrás).
-- OJO: antes de correrla no debe quedar ninguna fila con tipo = 'material_dueno'
-- (si las hay, la restricción no se puede recrear; retirarlas o re-tipificarlas primero y DECLARARLO).

alter table public.client_videos drop constraint if exists client_videos_tipo_check;
alter table public.client_videos add constraint client_videos_tipo_check
  check (tipo in ('reel','video_feed','historia','anuncio','video_web'));

-- techo original del almacén (50 MB, el de la migración 202610311800)
update storage.buckets set file_size_limit = 52428800 where id = 'client-videos';
