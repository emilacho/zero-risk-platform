/**
 * M14 (CC1) · la migración que CABLEA al director en `video_mesa`, APAGADO (OK de Emilio · Lenovo 30-nov 21:20Z).
 * Sin base: la forma del archivo. Inserta los 3 pasos que escribe el código (`pasosDelDirector`), exactos, justo después de `video`; baja el margen en 3 (el freno por
 * pasos queda igual); NO escribe `limites.video.director`; se niega con encargos vivos o si ya están; verifica lo escrito; la reversa vive fuera de `migrations`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { pasosDelDirector } from '../src/lib/oficina/video/director'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202611302200_oficina_video_director_por_plano'
const MIGRACION = path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`)
const REVERSA = path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`)
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(MIGRACION, 'utf8'))
const rev = sinComentarios(fs.readFileSync(REVERSA, 'utf8'))

describe('M14 · el director cableado en video_mesa, apagado', () => {
  it('el número de migración es único', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202611302200'))).toEqual([`${NOMBRE}.sql`])
  })
  it('🔴 los pasos que inserta son EXACTAMENTE los del código, justo después de `video`', () => {
    const m = sql.match(/jsonb_array_elements\('(\[[^']+\])'::jsonb\) WITH ORDINALITY AS n\(q, j\)\s*WHERE p->>'clave' = 'video'/)
    expect(m).not.toBeNull()
    expect(JSON.parse(m![1])).toEqual(JSON.parse(JSON.stringify(pasosDelDirector())))
    expect(sql).toMatch(/jsonb_agg\(q ORDER BY i, j\)/)
    expect(sql).toMatch(/SELECT p AS q, 0::bigint AS j/)
  })
  it('🔴 queda APAGADO: no escribe la llave del director, se niega si ya existe y lo verifica al final', () => {
    expect(sql).not.toMatch(/\{video,director\}/)
    expect(sql).not.toMatch(/'director'\s*,\s*'true'/)
    expect(sql).toMatch(/limites->'video' \? 'director'[^;]*THEN\s*RAISE EXCEPTION '202611302200: limites\.video\.director ya existe/)
    expect(sql).toMatch(/limites->'video' \? 'director'[^;]*THEN\s*RAISE EXCEPTION '202611302200: el director quedó encendido/)
  })
  it('🔴 baja el margen en 3 (el freno por pasos queda igual) y no toca topes ni otras tablas', () => {
    expect(sql).toMatch(/limites = jsonb_set\(limites, '\{margen\}', to_jsonb\(\(limites->>'margen'\)::numeric - 3\)\)/)
    expect(pasosDelDirector()).toHaveLength(3)
    expect(sql.match(/UPDATE public\.\w+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
    expect(sql).not.toMatch(/tope_encargo_usd\s*=/)
    for (const peligro of [/DROP /i, /TRUNCATE/i, /DELETE\s+FROM/i, /ALTER TABLE/i, /INSERT INTO/i]) expect(sql).not.toMatch(peligro)
    expect(sql.trim()).toMatch(/^BEGIN;[\s\S]*COMMIT;$/)
  })
  it('se niega con encargos vivos (salvo los parados esperando al dueño), si `video` no va seguido de `cuadros_video` o si los pasos ya están; y verifica el orden', () => {
    expect(sql).toMatch(/e\.estado IN \('abierto', 'en_paso'\)/)
    expect(sql).toMatch(/t\.tipo = 'dueno'/)
    expect(sql).toMatch(/strpos\(orden, ',video,cuadros_video,'\) = 0 THEN\s*RAISE EXCEPTION/)
    expect(sql).toMatch(/strpos\(orden, ',dirigir_planos,'\) > 0/)
    expect(sql).toMatch(/strpos\(orden, ',video,cuadros_de_los_clips,dirigir_planos,unir_dirigido,cuadros_video,'\) = 0 THEN\s*RAISE EXCEPTION '202611302200: los pasos del director no quedaron/)
    expect(sql).not.toMatch(/\bLIKE\b/)
  })
  // 01-dic · CC6 🔴: la línea 41 cerraba el primer DO con `END $;` (un solo signo) y el cuerpo se tragaba el UPDATE; las pruebas por texto no lo veían
  it('🔴 cada bloque DO abre y cierra con doble signo de dólar (migración y reversa): ningún END con un solo signo', () => {
    const DOLAR = String.fromCharCode(36)
    for (const s of [sql, rev]) {
      const abre = s.split(/\bDO /).length - 1
      const bien = s.split('END ' + DOLAR + DOLAR + ';').length - 1
      const todos = s.split(/\bEND \$/).length - 1
      expect(abre).toBeGreaterThan(0)
      expect(s.split('DO ' + DOLAR + DOLAR).length - 1).toBe(abre)
      expect(bien).toBe(abre)
      expect(todos).toBe(bien)
      expect((s.split(DOLAR + DOLAR).length - 1) % 2).toBe(0)
    }
  })
  it('la reversa existe fuera de migrations, quita solo esos 3 pasos, devuelve el margen y se niega si el director está encendido', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).some((f) => /REVERSA/i.test(f))).toBe(false)
    expect(rev).toMatch(/WHERE p->>'clave' NOT IN \('cuadros_de_los_clips', 'dirigir_planos', 'unir_dirigido'\)/)
    expect(rev).toMatch(/to_jsonb\(\(limites->>'margen'\)::numeric \+ 3\)/)
    expect(rev).toMatch(/limites->'video' \? 'director'[^;]*THEN\s*RAISE EXCEPTION '202611302200 \(reversa\): el director está encendido/)
    expect(rev).toMatch(/e\.estado IN \('abierto', 'en_paso'\)/)
    expect(rev.match(/UPDATE public\.\w+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
  })
})
