-- 202612220100 · M16 (C) · EL GRIS EN LA PROPUESTA · CC4 · decisión de Emilio 21-dic (M16: «el dueño ve el gris en la propuesta»), visto de Lenovo 22-dic 00:32Z.
-- ESCRITA Y SIN APLICAR (la base está inactiva; se aplica solo con el GO de Lenovo/Emilio y después de certificar).
-- Lo mismo que hace el código (`conEnsayoEnLaPropuesta`, src/lib/oficina/video/ensayo-del-plano.ts), sobre `video_mesa`:
--   · el paso `ensayo_3d_propuestas` JUSTO ANTES de la parada del dueño (`aprobar_propuestas`): dibuja el gris de cada propuesta en `render-html`, US$ 0;
--   · `limites.video.ensayo_en_la_propuesta = true` (sin la llave, el paso pasa de largo sin llamar a nada);
--   · el margen sube lo que el paso puede repetirse: la suma de los `vuelve_a.max` de los pasos desde la parada en adelante que vuelven a uno anterior a ella.
-- Pide el ensayo 3D ya encendido (202612101900). No toca los demás pasos, ni los topes, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- GUARDA (como 202611201500 · CC7 22-dic 17:51Z): el motor ubica al encargo por POSICIÓN (`ultimo`) y lee la plantilla viva; meter o quitar un paso
--   corre un lugar todo lo que sigue. Por eso se niega con CUALQUIER encargo vivo de video_mesa, también el que solo espera al dueño,
--   con la tabla de encargos bloqueada (SHARE) y la fila de la plantilla FOR UPDATE hasta el COMMIT.
-- Se niega con encargos vivos de video_mesa, si no hay exactamente una plantilla video_mesa, si el ensayo 3D no está encendido,
--   si no hay exactamente un paso `aprobar_propuestas`, si ya existe el paso o la llave, o si el margen no es un número.
-- Reversa: reversas/202612220100_oficina_video_gris_en_la_propuesta_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
-- nadie crea ni mueve un encargo mientras dura esta transacción (si alguien está escribiendo, espera 5 s y se niega)
LOCK TABLE public.oficina_encargos IN SHARE MODE;
-- la fila de video_mesa queda bloqueada: nadie más la cambia entre la revisión y el cambio
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612220100: hay encargos vivos de video_mesa (también los que esperan al dueño); esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612220100: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT limites->'video'->'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb
     OR NOT EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'ensayo_3d') THEN
    RAISE EXCEPTION '202612220100: el ensayo 3D no está encendido en video_mesa; sin él la mesa no escribe escenas';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'aprobar_propuestas') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612220100: video_mesa no tiene exactamente un paso aprobar_propuestas; no se sabe dónde va el gris';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND (p->>'funcion' = 'ensayo_3d_propuestas' OR p->>'clave' = 'ensayo_3d_propuestas')) THEN
    RAISE EXCEPTION '202612220100: el paso ensayo_3d_propuestas ya existe; no se pisa';
  END IF;
  IF (SELECT coalesce(limites->'video' ? 'ensayo_en_la_propuesta', false) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612220100: limites.video.ensayo_en_la_propuesta ya existe; no se pisa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612220100: el margen de video_mesa no es un número; no se toca';
  END IF;
END $$;

-- foto de limites.video ANTES: el post-chequeo exige que, salvo `ensayo_en_la_propuesta`, quede idéntico
CREATE TEMP TABLE antes_202612220100 ON COMMIT DROP AS
  SELECT limites->'video' AS video FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), apr AS (
  SELECT o FROM ord WHERE p->>'funcion' = 'aprobar_propuestas'
), nuevos AS (
  -- el gris toma el lugar de la parada (orden apr.o - 0,5) y la parada sigue detrás
  SELECT jsonb_agg(x.p ORDER BY x.o) AS pasos
    FROM (
      SELECT ord.p, ord.o::numeric AS o FROM ord
      UNION ALL
      SELECT $paso${"clave":"ensayo_3d_propuestas","tipo":"codigo","quien":"sala","funcion":"ensayo_3d_propuestas","condicion":{"tipo":"siempre"},"entrada":["propuestas_video"],"salida_artefacto":"ensayos_3d_propuestas","tope_usd":0}$paso$::jsonb, apr.o - 0.5 FROM apr
    ) x
), repeticiones AS (
  -- cada paso desde la parada del dueño en adelante que vuelve a uno ANTERIOR a la parada repite el gris de las propuestas
  SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
    FROM ord a, apr
   WHERE a.o >= apr.o AND a.p ? 'vuelve_a'
     AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o < apr.o)
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') || '{"ensayo_en_la_propuesta": true}'::jsonb,
         'margen', (t.limites->>'margen')::numeric + repeticiones.n),
       version = t.version + 1
  FROM nuevos, repeticiones
 WHERE t.familia = 'video_mesa';

DO $$
DECLARE
  orden text;
BEGIN
  IF (SELECT limites->'video'->'ensayo_en_la_propuesta' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612220100: el gris en la propuesta no quedó encendido';
  END IF;
  IF (SELECT (limites->'video') - 'ensayo_en_la_propuesta' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video FROM antes_202612220100) THEN
    RAISE EXCEPTION '202612220100: limites.video cambió en algo más que ensayo_en_la_propuesta; no se aplica';
  END IF;
  SELECT ',' || string_agg(coalesce(p->>'funcion', p->>'clave'), ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',ensayo_3d_propuestas,aprobar_propuestas,') = 0 THEN
    RAISE EXCEPTION '202612220100: el paso ensayo_3d_propuestas no quedó justo antes de la parada del dueño: %', orden;
  END IF;
END $$;

COMMIT;
