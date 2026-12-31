-- 202612310900 · LISTA de interruptores, fila 19 · ENCIENDE «CADA EFECTO EN SU CUADRO, MIRANDO EL VIDEO ARMADO» (M6 A, #1424 de CC3) en video_mesa · CC5 ·
--   Lenovo 31-dic 07:58Z · ESCRITA, NO APLICADA. **GASTA**: NO APLICAR sin el «dale» de Emilio (lo dijo CC3 en su diseño §5 y §8; CC7 lo anotó a las 08:01Z).
-- Encargo: raw/tasks/2026-12-30-ORDEN-EMILIO-a-CC1-CC7-encender-construir-lo-que-falta.md (B) · LISTA: raw/evidencia/2026-12-30-interruptores/LISTA.md
-- Diseño: raw/evidencia/2026-12-29-m6a-efectos-mirando/DISENO-M6A-EFECTOS-MIRANDO-CC3.md. Lo mismo que hace la gemela en código sobre video_mesa
--   (`conEfectosMirando(pl, AGENTE_QUE_COLOCA_EN_LA_MESA)`, src/lib/oficina/video/efectos-mirando.ts), más la llave y el tope del agente:
--   · los 5 pasos, en este orden, justo ANTES de `cuadros_video` (el video ya está unido y subtitulado): `tiras_de_efectos` (código, saca del video
--     terminado una tira de cuadros de cada plano con efectos), `colocar_efectos_1..3` (el director de la mesa, con visión, UN paso por lote de hasta
--     20 imágenes, cada uno solo si su lote existe: juzga dónde se VE el golpe de cada efecto) y `poner_efectos` (código, pone los efectos una vez
--     sobre el video terminado, «solo sonido»);
--   · la indicación de quien coloca (2 reglas de INDICACION_DE_LA_COLOCACION) se SUMA al final de las del director de la mesa;
--   · `limites.margen` baja en 5 (el tope de pasos del motor queda igual) y `limites.video.efectos_mirando = true`.
-- Gasto: cada paso del agente lleva tope_usd 0.10 (era 0 = apagado); como mucho 3 lotes por pasada = US$ 0.30 por pasada (el techo que estimó
--   CC3: US$ 0,05–0,30). Lo requerido al abrir y la vuelta de la mirada a la mesa los cuentan (coberturaDelTope, costoDeVolver), y el freno del motor
--   nunca deja pasar de lo que le queda al encargo. Un reel de 15–30 s usa 1 o 2 lotes. Los pasos de código son US$ 0.
-- Se niega con CUALQUIER encargo vivo de la oficina, también los parados esperando al dueño (el motor guarda la posición del encargo por número
--   y relee la plantilla viva en cada vuelta: 5 pasos nuevos lo correrían 5 lugares; molde de 202611201500 y del animatic 202612302200). La tabla de
--   encargos queda bloqueada hasta el COMMIT y la condición va DENTRO del UPDATE. También se niega si no hay exactamente una plantilla video_mesa, si
--   `limites.video` no es un objeto, si la llave ya existe, si ya hay alguno de los 5 pasos, si no hay exactamente un `cuadros_video`, si las
--   indicaciones del director de la mesa no son una lista o ya traen alguna de las 2 reglas, o si el margen no es un número ≥ 5.
-- Reversa: reversas/202612310900_oficina_video_mesa_enciende_efectos_mirando_REVERSA.sql
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa' FOR UPDATE;

DO $$
BEGIN
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310900: no hay exactamente una plantilla video_mesa';
  END IF;
  IF (SELECT jsonb_typeof(limites->'video') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION '202612310900: limites.video no es un objeto; no se toca';
  END IF;
  IF (SELECT limites->'video' ? 'efectos_mirando' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN
    RAISE EXCEPTION '202612310900: limites.video.efectos_mirando ya existe; no se pisa';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' IN ('tiras_de_efectos', 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', 'poner_efectos')) > 0 THEN
    RAISE EXCEPTION '202612310900: ya hay un paso de los efectos mirando; no se repite';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) p WHERE g.familia = 'video_mesa' AND p->>'clave' = 'cuadros_video') IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION '202612310900: no hay exactamente un cuadros_video; no se sabe dónde van los pasos';
  END IF;
  IF (SELECT jsonb_typeof(indicaciones->'creative-director-mesa') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION '202612310900: las indicaciones de creative-director-mesa no son una lista; no se tocan';
  END IF;
  IF (SELECT count(*) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.indicaciones->'creative-director-mesa') r WHERE g.familia = 'video_mesa' AND r->>'regla' IN ('Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.', 'Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.')) > 0 THEN
    RAISE EXCEPTION '202612310900: creative-director-mesa ya tiene una regla de la colocación; no se repite';
  END IF;
  IF (SELECT jsonb_typeof(limites->'margen') FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'number'
     OR (SELECT (limites->>'margen')::numeric FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') < 5 THEN
    RAISE EXCEPTION '202612310900: limites.margen no es un número de al menos 5';
  END IF;
END $$;

-- foto ANTES: el post-chequeo exige que, salvo los 5 pasos, las 2 reglas, el margen y la llave, todo quede idéntico
CREATE TEMP TABLE antes_202612310900 ON COMMIT DROP AS
  SELECT pasos, indicaciones, limites, version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa';

-- los 5 pasos, IGUALES a pasosDeEfectosMirando('creative-director-mesa') del código con el tope del agente en 0.10 (la prueba lo compara)
DO $$
DECLARE n int;
BEGIN
UPDATE public.oficina_tipos_de_grupo t
   SET pasos = (
         SELECT jsonb_agg(x.p ORDER BY x.k) FROM (
           SELECT e.p, e.o * 10 AS k FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o)
           UNION ALL
           SELECT '{"clave": "tiras_de_efectos", "tipo": "codigo", "quien": "sala", "funcion": "tiras_de_efectos", "condicion": {"tipo": "siempre"}, "entrada": ["video", "guion"], "salida_artefacto": "tiras_de_efectos", "tope_usd": 0}'::jsonb,
                  e.o * 10 - 5 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_video'
           UNION ALL
           SELECT '{"clave": "colocar_efectos_1", "tipo": "agente", "quien": "creative-director-mesa", "condicion": {"tipo": "si_artefacto", "artefacto": "tiras_de_efectos", "campo": "lote_1", "igual": true}, "entrada": ["tiras_de_efectos"], "salida_artefacto": "colocacion_efectos_1", "tope_usd": 0.1, "salida": {"esquema": "colocacion_efectos.v1", "reintento_formato": 1}}'::jsonb,
                  e.o * 10 - 4 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_video'
           UNION ALL
           SELECT '{"clave": "colocar_efectos_2", "tipo": "agente", "quien": "creative-director-mesa", "condicion": {"tipo": "si_artefacto", "artefacto": "tiras_de_efectos", "campo": "lote_2", "igual": true}, "entrada": ["tiras_de_efectos"], "salida_artefacto": "colocacion_efectos_2", "tope_usd": 0.1, "salida": {"esquema": "colocacion_efectos.v1", "reintento_formato": 1}}'::jsonb,
                  e.o * 10 - 3 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_video'
           UNION ALL
           SELECT '{"clave": "colocar_efectos_3", "tipo": "agente", "quien": "creative-director-mesa", "condicion": {"tipo": "si_artefacto", "artefacto": "tiras_de_efectos", "campo": "lote_3", "igual": true}, "entrada": ["tiras_de_efectos"], "salida_artefacto": "colocacion_efectos_3", "tope_usd": 0.1, "salida": {"esquema": "colocacion_efectos.v1", "reintento_formato": 1}}'::jsonb,
                  e.o * 10 - 2 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_video'
           UNION ALL
           SELECT '{"clave": "poner_efectos", "tipo": "codigo", "quien": "sala", "funcion": "poner_efectos", "condicion": {"tipo": "siempre"}, "entrada": ["video", "tiras_de_efectos"], "salida_artefacto": "video", "tope_usd": 0}'::jsonb,
                  e.o * 10 - 1 FROM jsonb_array_elements(t.pasos) WITH ORDINALITY AS e(p, o) WHERE e.p->>'clave' = 'cuadros_video'
         ) x),
       indicaciones = jsonb_set(t.indicaciones, '{creative-director-mesa}', (t.indicaciones->'creative-director-mesa') || '[{"regla": "Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.", "aplica": "guia"}, {"regla": "Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.", "aplica": "jefe"}]'::jsonb),
       limites = jsonb_set(jsonb_set(t.limites, '{margen}', to_jsonb((t.limites->>'margen')::numeric - 5)), '{video}', (t.limites->'video') || '{"efectos_mirando": true}'::jsonb),
       version = t.version + 1
 WHERE t.familia = 'video_mesa'
   AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso'));
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '202612310900: hay encargos de la oficina vivos (también los parados esperando al dueño: el motor guarda la posición por número y los pasos nuevos la correrían), esperar a que cierren (filas cambiadas: %)', n;
  END IF;
END $$;

DO $$
BEGIN
  IF (SELECT limites->'video'->'efectos_mirando' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN
    RAISE EXCEPTION '202612310900: la llave no quedó en true (booleano)';
  END IF;
  IF (SELECT jsonb_set(jsonb_set(limites, '{video}', (limites->'video') - 'efectos_mirando'), '{margen}', to_jsonb((limites->>'margen')::numeric + 5)) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT limites FROM antes_202612310900) THEN
    RAISE EXCEPTION '202612310900: limites cambió en algo más que el margen − 5 y video.efectos_mirando; no se aplica';
  END IF;
  IF (SELECT jsonb_agg(x.p ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o) WHERE g.familia = 'video_mesa' AND coalesce(x.p->>'clave', '') NOT IN ('tiras_de_efectos', 'colocar_efectos_1', 'colocar_efectos_2', 'colocar_efectos_3', 'poner_efectos')) IS DISTINCT FROM (SELECT pasos FROM antes_202612310900) THEN
    RAISE EXCEPTION '202612310900: cambiaron los demás pasos; no se aplica';
  END IF;
  IF (SELECT jsonb_array_length(pasos) FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT jsonb_array_length(pasos) + 5 FROM antes_202612310900) THEN
    RAISE EXCEPTION '202612310900: no quedaron exactamente 5 pasos nuevos';
  END IF;
  IF (SELECT jsonb_agg(x.p->>'clave' ORDER BY x.o) FROM public.oficina_tipos_de_grupo g, jsonb_array_elements(g.pasos) WITH ORDINALITY AS x(p, o)
       WHERE g.familia = 'video_mesa' AND x.o BETWEEN (SELECT y.o FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'cuadros_video') - 5
                                                  AND (SELECT y.o FROM jsonb_array_elements(g.pasos) WITH ORDINALITY AS y(p, o) WHERE y.p->>'clave' = 'cuadros_video') - 1)
     IS DISTINCT FROM '["tiras_de_efectos", "colocar_efectos_1", "colocar_efectos_2", "colocar_efectos_3", "poner_efectos"]'::jsonb THEN
    RAISE EXCEPTION '202612310900: los 5 pasos no quedaron en orden justo antes de cuadros_video';
  END IF;
  IF (SELECT indicaciones FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')
     IS DISTINCT FROM (SELECT jsonb_set(indicaciones, '{creative-director-mesa}', (indicaciones->'creative-director-mesa') || '[{"regla": "Cuando colocas los efectos de sonido, juzgas tú en qué cuadro de la tira se VE el golpe de cada efecto (el contacto, el corte, lo que aparece): mueve el efecto a ese cuadro, déjalo si ya cae bien o quítalo si en el video no pasa nada que lo pida, con su motivo.", "aplica": "guia"}, {"regla": "Tu respuesta cumple el contrato colocacion_efectos.v1: cada cuadro que eliges existe en la tira del plano de ese efecto y su segundo es el del cuadro; lo que no cumple queda en el segundo de la hoja y la ficha lo dice.", "aplica": "jefe"}]'::jsonb) FROM antes_202612310900) THEN
    RAISE EXCEPTION '202612310900: las indicaciones cambiaron en algo más que las 2 reglas de creative-director-mesa; no se aplica';
  END IF;
  IF (SELECT version FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM (SELECT version + 1 FROM antes_202612310900) THEN
    RAISE EXCEPTION '202612310900: la versión no subió exactamente 1';
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
