/**
 * M14 (CC1) · PRENDER EL DIRECTOR (OK de Emilio · Lenovo 01-dic 07:19Z) · la migración 202612010800 y su gemela en código (`conDirectorEncendido`).
 * Fixtures REALES: la plantilla `video_mesa` viva (v6, tras 202611302200) y lo que la migración escribió sobre ella en un ensayo deshecho (transacción que termina
 * en excepción · nada quedó escrito). La ida y vuelta (migración + reversa) se ensayó igual y devolvió la v6 exacta.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { aplicarTopesPorDuracion, coberturaDelTope } from '../src/lib/oficina/topes-por-duracion'
import { conDirector, conDirectorEncendido, directorEncendido, pasosDelDirector, RESERVA_POR_VIDEO_DEL_DIRECTOR_USD, TOPE_DEL_TURNO_DEL_DIRECTOR_USD } from '../src/lib/oficina/video/director'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612010800_oficina_video_director_encendido'
const MIGRACION = path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`)
const REVERSA = path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`)
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(MIGRACION, 'utf8'))
const rev = sinComentarios(fs.readFileSync(REVERSA, 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
const V6 = leer('video-mesa-v6-2026-12-01.json') as Plantilla & { version: number }
const ENSAYO = leer('video-mesa-v7-ensayo-202612010800.json') as { pasos: Plantilla['pasos']; limites: Plantilla['limites']; version: number }
const norm = (x: unknown) => JSON.parse(JSON.stringify(x), (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v))
const paso = (pl: Pick<Plantilla, 'pasos'>, clave: string) => pl.pasos.find((p) => p.clave === clave) as Plantilla['pasos'][number] & Record<string, unknown>

describe('M14 · prender el director: el código', () => {
  it('🔴 el código da EXACTAMENTE lo que escribió la migración sobre la plantilla viva', () => {
    const c = conDirectorEncendido(structuredClone(V6))
    expect(norm(c.pasos)).toEqual(norm(ENSAYO.pasos))
    expect(norm(c.limites)).toEqual(norm(ENSAYO.limites))
    expect(ENSAYO.version).toBe(V6.version + 1)
  })
  it('🔴 la viva está apagada y la encendida, encendida', () => {
    expect(directorEncendido(V6)).toBe(false)
    expect(directorEncendido(conDirectorEncendido(structuredClone(V6)))).toBe(true)
  })
  it('🔴 `unir_dirigido` lleva EL MISMO tope que `video` (fijo y por segundo) y `dirigir_planos` el suyo; los demás pasos no cambian', () => {
    const c = conDirectorEncendido(structuredClone(V6))
    const v = paso(c, 'video'), u = paso(c, 'unir_dirigido')
    expect(u.tope_usd).toBe(v.tope_usd)
    expect(u.tope_usd_por_segundo).toEqual(v.tope_usd_por_segundo)
    expect(u.tope_usd_por_segundo).toBeDefined()
    expect(paso(c, 'dirigir_planos').tope_usd).toBe(TOPE_DEL_TURNO_DEL_DIRECTOR_USD)
    const otros = (pl: Plantilla) => pl.pasos.filter((p) => !['dirigir_planos', 'unir_dirigido'].includes(p.clave))
    expect(otros(c)).toEqual(otros(V6))
    expect(c.pasos.map((p) => p.clave)).toEqual(V6.pasos.map((p) => p.clave))
  })
  it('🔴 si `video` tiene parte FIJA (en la viva es 0), `unir_dirigido` la copia y el encargo la suma', () => {
    const conFijo = structuredClone(V6) as Plantilla
    const iv = conFijo.pasos.findIndex((p) => p.clave === 'video')
    conFijo.pasos[iv] = { ...conFijo.pasos[iv], tope_usd: 2.5 }
    const c = conDirectorEncendido(conFijo)
    expect(paso(c, 'unir_dirigido').tope_usd).toBe(2.5)
    expect(+(c.limites.tope_encargo_usd - conFijo.limites.tope_encargo_usd).toFixed(4)).toBe(+(TOPE_DEL_TURNO_DEL_DIRECTOR_USD + 2.5).toFixed(4))
    const ap = aplicarTopesPorDuracion(c, 15)
    expect(coberturaDelTope(ap.plantilla, ap.plantilla.limites.tope_encargo_usd).cubre).toBe(true)
    expect(paso(ap.plantilla, 'unir_dirigido').tope_usd).toBe(paso(ap.plantilla, 'video').tope_usd)
  })
  it('🔴 con la pieza de cualquier largo, el tope del encargo sigue cubriendo la pasada entera, y la cotización ve el tope de `video`', () => {
    const c = conDirectorEncendido(structuredClone(V6))
    for (const seg of [8, 15, 30, 60, 120]) {
      const antes = aplicarTopesPorDuracion(structuredClone(V6), seg)
      const ap = aplicarTopesPorDuracion(structuredClone(c), seg)
      expect(ap.errores).toEqual([])
      const cob = coberturaDelTope(ap.plantilla, ap.plantilla.limites.tope_encargo_usd)
      expect(cob.cubre, cob.detalle).toBe(true)
      const v = paso(ap.plantilla, 'video'), u = paso(ap.plantilla, 'unir_dirigido')
      expect(u.tope_usd).toBe(v.tope_usd)
      expect((ap.plantilla.limites.video as { tope_por_video_usd?: number }).tope_por_video_usd).toBe(v.tope_usd)
      // sube EXACTAMENTE el director + rehacer todo una vez (lo que ya cubría antes, sigue igual)
      expect(+(ap.plantilla.limites.tope_encargo_usd - antes.plantilla.limites.tope_encargo_usd).toFixed(4)).toBe(+(TOPE_DEL_TURNO_DEL_DIRECTOR_USD + v.tope_usd).toFixed(4))
    }
  })
  it('🔴 el margen sube 3 por pasada (la primera + las vueltas que vuelven antes de `video`); la reserva sube lo esperado', () => {
    const c = conDirectorEncendido(structuredClone(V6))
    const i = V6.pasos.findIndex((p) => p.clave === 'video')
    const vueltas = V6.pasos.filter((p, k) => k > i && p.vuelve_a && V6.pasos.findIndex((x) => x.clave === p.vuelve_a!.paso) <= i).reduce((s, p) => s + p.vuelve_a!.max, 0)
    expect(vueltas).toBe(7) // mirar_video 1 + jefatura 6, en la viva
    expect(c.limites.margen - V6.limites.margen).toBe(pasosDelDirector().length * (1 + vueltas))
    expect(+(Number((c.limites as Record<string, unknown>).reserva_por_pieza_usd) - Number((V6.limites as Record<string, unknown>).reserva_por_pieza_usd)).toFixed(4)).toBe(RESERVA_POR_VIDEO_DEL_DIRECTOR_USD)
  })
  it('se niega si el director no está cableado, si ya está encendido o si las cifras por segundo no se pueden sumar', () => {
    const sinCablear = { ...structuredClone(V6), pasos: V6.pasos.filter((p) => !pasosDelDirector().some((d) => d.clave === p.clave)) }
    expect(() => conDirectorEncendido(sinCablear)).toThrow(/no tiene al director cableado/)
    expect(() => conDirectorEncendido(conDirector(sinCablear))).not.toThrow()
    // cada uno de los 3 pasos tiene que estar, en su lugar: sin `unir_dirigido` (o fuera de orden) no se enciende
    for (const falta of pasosDelDirector().map((d) => d.clave)) {
      expect(() => conDirectorEncendido({ ...structuredClone(V6), pasos: V6.pasos.filter((p) => p.clave !== falta) }), falta).toThrow(/no tiene al director cableado/)
    }
    const k = V6.pasos.findIndex((p) => p.clave === 'unir_dirigido')
    const desordenada = structuredClone(V6)
    ;[desordenada.pasos[k], desordenada.pasos[k + 1]] = [desordenada.pasos[k + 1], desordenada.pasos[k]]
    expect(() => conDirectorEncendido(desordenada)).toThrow(/no tiene al director cableado/)
    expect(() => conDirectorEncendido(conDirectorEncendido(structuredClone(V6)))).toThrow(/ya tiene al director encendido/)
    const distinta = structuredClone(V6) as Plantilla
    ;(distinta.limites as Record<string, unknown>).tope_encargo_usd_por_segundo = { '720p': 1 }
    expect(() => conDirectorEncendido(distinta)).toThrow(/no se pueden sumar/)
    // 01-dic · 🟡 CC6 c11 · el encargo con una resolución que `video` no trae (claves DE MÁS) tampoco se suma
    const deMas = structuredClone(V6) as Plantilla
    ;(deMas.limites as Record<string, unknown>).tope_encargo_usd_por_segundo = { '480p': 1, '720p': 5.395, '1080p': 5.435 }
    expect(() => conDirectorEncendido(deMas)).toThrow(/no se pueden sumar/)
    // 01-dic · 🟡 CC6 c13 · `video` con tope por plano: el encargo no tiene parte por plano donde sumarlo
    const porPlano = structuredClone(V6) as Plantilla
    const iv = porPlano.pasos.findIndex((p) => p.clave === 'video')
    porPlano.pasos[iv] = { ...porPlano.pasos[iv], tope_usd_por_plano: 0.4 } as Plantilla['pasos'][number]
    expect(() => conDirectorEncendido(porPlano)).toThrow(/tope por plano/)
  })
  // 01-dic · 🟡 CC6 c8 · una vuelta posterior que regresa a `video` MISMO también repite los 3 pasos del director (la regla es «≤ video», como el SQL `d.o <= vid.o`)
  it('🔴 una vuelta que vuelve a `video` mismo cuenta como pasada', () => {
    const pl = structuredClone(V6) as Plantilla
    const k = pl.pasos.findIndex((p) => p.clave === 'cuadros_video')
    pl.pasos[k] = { ...pl.pasos[k], vuelve_a: { si: { tipo: 'siempre' }, paso: 'video', max: 2 } } as Plantilla['pasos'][number]
    const base = conDirectorEncendido(structuredClone(V6)).limites.margen - V6.limites.margen
    expect(base).toBe(3 * 8)
    expect(conDirectorEncendido(pl).limites.margen - V6.limites.margen).toBe(3 * (8 + 2))
  })
})

describe('M14 · prender el director: la migración y su reversa', () => {
  it('el número de migración es único y la reversa vive fuera de `migrations`', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612010800'))).toEqual([`${NOMBRE}.sql`])
    expect(fs.existsSync(REVERSA)).toBe(true)
  })
  it('🔴 las cifras del SQL son las del código (1,5 · 4,2 · 3 pasos)', () => {
    expect(TOPE_DEL_TURNO_DEL_DIRECTOR_USD).toBe(1.5)
    expect(RESERVA_POR_VIDEO_DEL_DIRECTOR_USD).toBe(4.2)
    expect(pasosDelDirector()).toHaveLength(3)
    for (const s of [sql, rev]) {
      expect(s).toMatch(/'tope_encargo_usd', round\(\(t\.limites->>'tope_encargo_usd'\)::numeric [+-] 1\.5 [+-] \(vid\.p->>'tope_usd'\)::numeric, 4\)/)
      expect(s).toMatch(/\(t\.limites->>'reserva_por_pieza_usd'\)::numeric [+-] 4\.2, 4\)/)
      expect(s).toMatch(/\(t\.limites->>'margen'\)::numeric [+-] 3 \* pasadas\.n/)
    }
    expect(sql).toMatch(/WHEN 'dirigir_planos' THEN jsonb_set\(ord\.p, '\{tope_usd\}', '1\.5'::jsonb\)/)
    expect(sql).toMatch(/WHEN 'unir_dirigido' THEN jsonb_set\(jsonb_set\(ord\.p, '\{tope_usd\}', vid\.p->'tope_usd'\), '\{tope_usd_por_segundo\}', vid\.p->'tope_usd_por_segundo', true\)/)
    expect(sql).toMatch(/\(t\.limites->'video'\) \|\| '\{"director": true\}'::jsonb/)
    expect(rev).toMatch(/\(t\.limites->'video'\) - 'director'/)
  })
  it('🔴 se niega con encargos vivos (salvo los que esperan al dueño), sin el cableado, con la llave ya puesta o con topes tocados; y verifica lo escrito', () => {
    for (const [s, prefijo] of [[sql, '202612010800'], [rev, '202612010800 REVERSA']] as const) {
      expect(s).toMatch(/e\.estado IN \('abierto', 'en_paso'\)/)
      expect(s).toMatch(/t\.tipo = 'dueno'/)
      // 01-dic · 🟡 CC6 s4/r3 · la guarda no se puede apagar (`IF false AND EXISTS …`): su comienzo exacto, una sola vez
      expect(s.split("IF EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND NOT (").length - 1).toBe(1)
      expect(s).not.toMatch(/IF\s+(?!EXISTS \(SELECT 1 FROM public\.oficina_encargos)[^;]*public\.oficina_encargos/)
      expect(s).toMatch(new RegExp(`e\\.estado IN \\('abierto', 'en_paso'\\)[\\s\\S]*?\\)\\)\\) THEN\\s*RAISE EXCEPTION '${prefijo}: hay encargos de la oficina vivos; esperar a que cierren';`))
    }
    expect(sql).toMatch(/strpos\(orden, ',video,cuadros_de_los_clips,dirigir_planos,unir_dirigido,'\) = 0 THEN\s*RAISE EXCEPTION/)
    expect(sql).toMatch(/limites->'video' \? 'director'[^;]*THEN\s*RAISE EXCEPTION '202612010800: limites\.video\.director ya existe/)
    expect(sql).toMatch(/RAISE EXCEPTION '202612010800: los topes del director no están en 0/)
    expect(sql).toMatch(/RAISE EXCEPTION '202612010800: el director no quedó encendido/)
    expect(sql).toMatch(/RAISE EXCEPTION '202612010800: unir_dirigido no quedó con el mismo tope que video/)
    expect(rev).toMatch(/RAISE EXCEPTION '202612010800 REVERSA: el director no está encendido/)
    expect(rev).toMatch(/RAISE EXCEPTION '202612010800 REVERSA: los topes del director no volvieron a 0/)
  })
  it('🔴 solo toca `oficina_tipos_de_grupo` de `video_mesa`, en una transacción, sin nada peligroso', () => {
    for (const s of [sql, rev]) {
      expect(s.match(/UPDATE public\.\w+/g)).toEqual(['UPDATE public.oficina_tipos_de_grupo'])
      expect(s).toMatch(/WHERE t\.familia = 'video_mesa';/)
      for (const peligro of [/DROP /i, /TRUNCATE/i, /DELETE\s+FROM/i, /ALTER TABLE/i, /INSERT INTO/i]) expect(s).not.toMatch(peligro)
      expect(s.trim()).toMatch(/^BEGIN;[\s\S]*COMMIT;$/)
    }
  })
  it('🔴 cada bloque DO abre y cierra con doble signo de dólar (migración y reversa)', () => {
    const DOLAR = String.fromCharCode(36)
    for (const s of [sql, rev]) {
      const abre = s.split(/\bDO /).length - 1
      expect(abre).toBeGreaterThan(0)
      expect(s.split('DO ' + DOLAR + DOLAR).length - 1).toBe(abre)
      expect(s.split('END ' + DOLAR + DOLAR + ';').length - 1).toBe(abre)
      expect(s.split(/\bEND \$/).length - 1).toBe(abre)
    }
  })
})
