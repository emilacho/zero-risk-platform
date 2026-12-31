-- REVERSA de 202612310820 · apaga «las frases que suenan a IA, fuera del video» en el post y el carrusel · version + 1 en cada una · CC5 · 31-dic
-- Quita `limites.frases_de_ia.fuera_del_video` de las 4 plantillas; si `frases_de_ia` queda vacío (la ida lo creó), lo quita entero y la fila vuelve
-- a ser la de antes. Misma guarda: 0 encargos vivos de cada familia, dentro del UPDATE; si falta la llave en una o hay vivos, se niega TODO.
BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.oficina_encargos IN SHARE MODE;
SELECT 1 FROM public.oficina_tipos_de_grupo WHERE familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa') FOR UPDATE;

DO $$
DECLARE n int;
BEGIN
  UPDATE public.oficina_tipos_de_grupo g
  SET limites = CASE WHEN (g.limites->'frases_de_ia') - 'fuera_del_video' = '{}'::jsonb THEN g.limites - 'frases_de_ia'
                     ELSE jsonb_set(g.limites, '{frases_de_ia}', (g.limites->'frases_de_ia') - 'fuera_del_video') END,
      version = g.version + 1
  WHERE g.familia IN ('post_img', 'post_mesa', 'carrusel_ig_v1', 'carrusel_mesa')
    AND g.limites->'frases_de_ia' ? 'fuera_del_video'
    AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = g.familia);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 4 THEN
    RAISE EXCEPTION '202612310820 REVERSA: falta la llave en alguna plantilla o hay encargos vivos (filas cambiadas: %)', n;
  END IF;
END $$;

COMMIT;
NOTIFY pgrst, 'reload schema';
