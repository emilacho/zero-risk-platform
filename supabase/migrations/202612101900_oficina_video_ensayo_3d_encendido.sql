-- 202612101900 · M16 · ENCENDER EL ENSAYO 3D · CC3 · encargo de Lenovo 10-dic 14:51Z (fila #11 del inventario, orden de Emilio: «instala con los CC todo lo apagado»)
-- Lo mismo que hace el código (`conEnsayoEncendido`, src/lib/oficina/video/ensayo-del-plano.ts), sobre `video_mesa`:
--   · `limites.video.ensayo_3d = true`: la mesa puede proponer un ensayo gris por plano y la propuesta ofrece «Ensayo 3D» al dueño.
--   · el paso `ensayo_3d` JUSTO ANTES del pedido de clips (`pedido_de_video`), solo si el dueño eligió «ensayo 3D» al aprobar
--     (`aprobacion_propuestas.ensayo_3d = true`, lo mismo que exige `ensayosParaElClip`). Tope 0: se dibuja en `render-html`, US$ 0.
--   · el margen sube lo que el paso puede repetirse: la suma de los `vuelve_a.max` de los pasos POSTERIORES que vuelven a uno anterior o igual.
-- No toca los demás pasos, ni los topes, ni las indicaciones, ni las demás llaves de límites. version + 1.
-- Se niega con encargos vivos (salvo los parados esperando al dueño), si no hay exactamente una plantilla video_mesa, si no hay exactamente un
--   paso `pedido_de_video`, si ya existe un paso `ensayo_3d` o la llave `limites.video.ensayo_3d`, o si el margen no es un número.
-- Reversa: reversas/202612101900_oficina_video_ensayo_3d_encendido_REVERSA.sql
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (
       EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo = 'dueno')
       AND NOT EXISTS (SELECT 1 FROM public.oficina_turnos t WHERE t.encargo_id = e.id AND t.estado IN ('pendiente', 'corriendo') AND t.tipo <> 'dueno'))) THEN
    RAISE EXCEPTION '202612101900: hay encargos de la oficina vivos; esperar a que cierren';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612101900: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'funcion' = 'pedido_de_video') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612101900: video_mesa no tiene exactamente un paso pedido_de_video; no se sabe dónde va el ensayo';
  END IF;
  IF EXISTS (SELECT 1 FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND (p->>'funcion' = 'ensayo_3d' OR p->>'clave' = 'ensayo_3d')) THEN
    RAISE EXCEPTION '202612101900: el paso ensayo_3d ya existe; no se pisa';
  END IF;
  IF (SELECT coalesce(limites->'video' ? 'ensayo_3d', false) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612101900: limites.video.ensayo_3d ya existe; no se pisa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612101900: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number' THEN
    RAISE EXCEPTION '202612101900: el margen de video_mesa no es un número; no se toca';
  END IF;
END $$;

-- foto de limites.video ANTES: el post-chequeo exige que, salvo `ensayo_3d`, quede idéntico (no se pierde `componer` ni ninguna otra llave)
CREATE TEMP TABLE antes_202612101900 ON COMMIT DROP AS
  SELECT limites->'video' AS video FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

WITH g AS (
  SELECT pasos FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa'
), ord AS (
  SELECT z.p, z.o FROM g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o)
), ped AS (
  SELECT o FROM ord WHERE p->>'funcion' = 'pedido_de_video'
), nuevos AS (
  -- el ensayo toma el lugar del pedido (orden ped.o - 0,5) y el pedido sigue detrás
  SELECT jsonb_agg(x.p ORDER BY x.o) AS pasos
    FROM (
      SELECT ord.p, ord.o::numeric AS o FROM ord
      UNION ALL
      SELECT $paso${"clave":"ensayo_3d","tipo":"codigo","quien":"sala","funcion":"ensayo_3d","condicion":{"tipo":"si_artefacto","artefacto":"aprobacion_propuestas","campo":"ensayo_3d","igual":true},"entrada":["guion","encargo"],"salida_artefacto":"ensayos_3d","tope_usd":0}$paso$::jsonb, ped.o - 0.5 FROM ped
    ) x
), repeticiones AS (
  -- con el ensayo en el lugar del pedido: cada paso desde el pedido en adelante que vuelve a uno ANTERIOR al pedido repite el ensayo
  -- (volver al propio pedido no lo repite: el ensayo queda antes)
  SELECT coalesce(sum((a.p->'vuelve_a'->>'max')::numeric), 0) AS n
    FROM ord a, ped
   WHERE a.o >= ped.o AND a.p ? 'vuelve_a'
     AND EXISTS (SELECT 1 FROM ord d WHERE d.p->>'clave' = a.p->'vuelve_a'->>'paso' AND d.o < ped.o)
)
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = nuevos.pasos,
       limites = t.limites || jsonb_build_object(
         'video', (t.limites->'video') || '{"ensayo_3d": true}'::jsonb,
         'margen', (t.limites->>'margen')::numeric + repeticiones.n),
       version = t.version + 1
  FROM nuevos, repeticiones
 WHERE t.familia = 'video_mesa';

DO $$
DECLARE
  orden text;
BEGIN
  IF (SELECT limites->'video'->'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612101900: el ensayo no quedó encendido';
  END IF;
  IF (SELECT (limites->'video') - 'ensayo_3d' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT video FROM antes_202612101900) THEN
    RAISE EXCEPTION '202612101900: limites.video cambió en algo más que ensayo_3d; no se aplica';
  END IF;
  SELECT ',' || string_agg(coalesce(p->>'funcion', p->>'clave'), ',' ORDER BY o) || ',' INTO orden
    FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY z(p, o) WHERE g.familia = 'video_mesa';
  IF strpos(orden, ',ensayo_3d,pedido_de_video,') = 0 THEN
    RAISE EXCEPTION '202612101900: el paso ensayo_3d no quedó justo antes del pedido de clips: %', orden;
  END IF;
END $$;

COMMIT;
