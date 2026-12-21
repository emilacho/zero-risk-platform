/**
 * 13-dic · ENCENDER EL KIT DE PERSONAJE, PRODUCTO Y LUGAR (DALE de Emilio 09:25Z, vía Lenovo) · la migración 202612131200 y su gemela en código (`conKitEncendido`).
 * Fixture REAL: la plantilla `video_mesa` viva (leída por REST el 13-dic por CC1: idéntica a la foto v10 de 202612102000).
 * Orden de CC7: el kit va DESPUÉS del sonido (v10→v11). 16-dic: el sonido está aplicado (CIERRO de CC7 06:03Z, viva v11 = foto v11): la migración va sobre la v11 y deja la v12.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { configDelKit, conKitEncendido, elementosConKit, KIT_MIN_PLANOS, TAMANO_DEL_KIT } from '../src/lib/oficina/video/kit'
import { validarPlantilla } from '../src/lib/oficina/plantilla'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612131200_oficina_video_kit_encendido'
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8'))
const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
/** la plantilla viva sobre la que corre la migración */
const VIVA = leer('video-mesa-v11-sonido-202612131000.json') as Plantilla & { version: number }
const lim = (pl: Pick<Plantilla, 'limites'>) => pl.limites as unknown as Record<string, unknown>
/** 16-dic · la foto de lo que la migración deja (v12): derivada en código de la v11 (CC7 la re-mide contra la viva al aplicar) */
const DESPUES = leer('video-mesa-v12-kit-202612131200.json') as Plantilla & { version: number }

/** 16-dic · 🟡 de CC6 a #1363 (como en #1361): cada guarda tiene que LANZAR. `cond` y su `RAISE EXCEPTION '…msg'` en el MISMO `IF … THEN` */
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const guarda = (cond: string, msg: string) => new RegExp(`${esc(cond)}[^;]*?THEN\\s*RAISE EXCEPTION '[^']*${esc(msg)}`)
/** cuántos `IF` hay y cuántos lanzan justo después del `THEN` (un IF vacío, o con el RAISE borrado, no cuenta) */
const ifsQueLanzan = (s: string) => ({ ifs: (s.match(/(?<!END )\bIF\b/g) ?? []).length, lanzan: (s.match(/(?<!END )\bIF\b[^;]*?THEN\s*RAISE EXCEPTION/g) ?? []).length })
const DE_LA_MESA = "FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa')"

describe('M2 · encender el kit: cada guarda LANZA (🟡 de CC6 a #1363)', () => {
  it('🔴 la ida: las 4 guardas de entrada y los 4 post-chequeos lanzan su excepción', () => {
    expect(sql).toMatch(guarda("e.estado IN ('abierto', 'en_paso')", 'hay encargos de la oficina vivos'))
    expect(sql).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(sql).toMatch(guarda(`jsonb_typeof(limites->'imagen_clave') ${DE_LA_MESA} IS DISTINCT FROM 'object'`, 'limites.imagen_clave no es un objeto'))
    expect(sql).toMatch(guarda(`limites->'imagen_clave' ? 'kit' ${DE_LA_MESA}`, 'limites.imagen_clave.kit ya existe; no se pisa'))
    expect(sql).toMatch(guarda(`limites->'imagen_clave'->'kit' ${DE_LA_MESA} IS DISTINCT FROM '{"encendido": true}'::jsonb`, 'el kit no quedó encendido'))
    expect(sql).toMatch(guarda(`limites #- '{imagen_clave,kit}' ${DE_LA_MESA} IS DISTINCT FROM (SELECT limites FROM antes_202612131200)`, 'los límites cambiaron en algo más que imagen_clave.kit'))
    expect(sql).toMatch(guarda(`pasos ${DE_LA_MESA} IS DISTINCT FROM (SELECT pasos FROM antes_202612131200)`, 'los pasos cambiaron'))
    expect(sql).toMatch(guarda(`version ${DE_LA_MESA} IS DISTINCT FROM (SELECT version + 1 FROM antes_202612131200)`, 'la versión no subió exactamente en 1'))
  })
  it('🔴 la reversa: sus 3 guardas y sus 3 post-chequeos lanzan; r8: se niega si el kit NO es exacto el de la ida (nunca borra un kit puesto a mano)', () => {
    expect(rev).toMatch(guarda("e.estado IN ('abierto', 'en_paso')", 'hay encargos de la oficina vivos'))
    expect(rev).toMatch(guarda(`WHERE familia = 'video_mesa') IS DISTINCT FROM 1`, 'no hay exactamente una plantilla video_mesa'))
    expect(rev).toMatch(guarda(`limites->'imagen_clave'->'kit' ${DE_LA_MESA} IS DISTINCT FROM '{"encendido": true}'::jsonb`, 'el kit no está como lo dejó la ida; no se borra a ciegas'))
    expect(rev).toMatch(guarda(`limites->'imagen_clave' ? 'kit' ${DE_LA_MESA}`, 'la llave kit sigue ahí'))
    expect(rev).toMatch(guarda(`limites ${DE_LA_MESA} IS DISTINCT FROM (SELECT limites #- '{imagen_clave,kit}' FROM antes_202612131200_rev)`, 'los límites cambiaron en algo más que imagen_clave.kit'))
    expect(rev).toMatch(guarda(`pasos ${DE_LA_MESA} IS DISTINCT FROM (SELECT pasos FROM antes_202612131200_rev)`, 'los pasos cambiaron'))
  })
  it('🔴 ningún IF queda vacío: en la ida (8) y en la reversa (6), cada IF lanza justo después del THEN', () => {
    expect(ifsQueLanzan(sql)).toEqual({ ifs: 8, lanzan: 8 })
    expect(ifsQueLanzan(rev)).toEqual({ ifs: 6, lanzan: 6 })
  })
})

describe('M2 · encender el kit: el código', () => {
  it('🔴 la foto v12 es EXACTO la gemela sobre la v11: kit encendido, versión + 1, pasos e indicaciones iguales', () => {
    expect(VIVA.version).toBe(11)
    expect(DESPUES.version).toBe(VIVA.version + 1)
    const { version: _v, ...gemela } = conKitEncendido(structuredClone(VIVA))
    const { version: _d, ...foto } = DESPUES
    expect(foto).toEqual(gemela)
    expect((lim(DESPUES).imagen_clave as Record<string, unknown>).kit).toEqual({ encendido: true })
  })
  it('🔴 la viva está apagada: no trae la llave `kit` y `configDelKit` da apagado', () => {
    expect(Object.keys(lim(VIVA).imagen_clave as object)).not.toContain('kit')
    expect(configDelKit(lim(VIVA)).encendido).toBe(false)
  })
  it('🔴 encendida: `configDelKit` da encendido, con los valores por omisión (2 planos, lámina apaisada)', () => {
    expect(configDelKit(lim(conKitEncendido(structuredClone(VIVA))))).toEqual({ encendido: true, min_planos: KIT_MIN_PLANOS, size: TAMANO_DEL_KIT, cuatro_piezas: false })
  })
  it('🔴 solo agrega `imagen_clave.kit`: los pasos, las demás llaves de imagen_clave y los demás límites quedan iguales', () => {
    const c = conKitEncendido(structuredClone(VIVA))
    expect(c.pasos).toEqual(VIVA.pasos)
    const { kit, ...restoIc } = lim(c).imagen_clave as Record<string, unknown>
    expect(kit).toEqual({ encendido: true })
    expect(restoIc).toEqual(lim(VIVA).imagen_clave)
    const { imagen_clave: _a, ...resto } = lim(c)
    const { imagen_clave: _b, ...restoViva } = lim(VIVA)
    expect(resto).toEqual(restoViva)
    expect(c.limites.margen).toBe(VIVA.limites.margen)
  })
  it('🔴 encender no agrega ningún reparo de la validación de plantillas y no muta la viva', () => {
    const antes = structuredClone(VIVA)
    const c = conKitEncendido(VIVA)
    expect(VIVA).toEqual(antes)
    expect(validarPlantilla(c)).toEqual(validarPlantilla(structuredClone(VIVA)))
  })
  it('🔴 no se enciende dos veces, ni pisa un kit puesto a mano, ni inventa `imagen_clave`', () => {
    expect(() => conKitEncendido(conKitEncendido(structuredClone(VIVA)))).toThrow(/ya tiene limites\.imagen_clave\.kit/)
    const aMano = structuredClone(VIVA)
    ;(lim(aMano).imagen_clave as Record<string, unknown>).kit = { encendido: false, min_planos: 3 }
    expect(() => conKitEncendido(aMano)).toThrow(/no se pisa/)
    const sinIc = structuredClone(VIVA)
    delete lim(sinIc).imagen_clave
    expect(() => conKitEncendido(sinIc)).toThrow(/no hay dónde encender/)
    expect(() => conKitEncendido({ ...structuredClone(VIVA), limites: { ...VIVA.limites, imagen_clave: [] } })).toThrow(/no hay dónde encender/)
  })
  it('🔴 con la plantilla encendida, un elemento creado que vuelve en 2 planos lleva lámina; uno con foto real o en un solo plano, no', () => {
    const cfg = configDelKit(lim(conKitEncendido(structuredClone(VIVA))))
    const planos = [{ n: 1, personajes: ['a', 'b', 'c'] }, { n: 2, personajes: ['a', 'b'] }, { n: 3, personajes: [] }]
    const personajes = [
      { id: 'a', nombre: 'creado', fotos_ids: [] },
      { id: 'b', nombre: 'con foto', fotos_ids: ['f1'] },
      { id: 'c', nombre: 'un plano', fotos_ids: [] },
    ] as unknown as Parameters<typeof elementosConKit>[0]['personajes']
    const con = elementosConKit({ personajes, planos, tieneFotoReal: (id) => id === 'f1', min_planos: cfg.min_planos })
    expect(con.map((c) => c.id)).toEqual(['a'])
  })
})

describe('M2 · encender el kit: la migración y su reversa', () => {
  it('🔴 lo que escribe la migración es lo mismo que agrega el código', () => {
    const m = sql.match(/\(t\.limites->'imagen_clave'\) \|\| '(\{.*?\})'::jsonb/)
    expect(m).not.toBeNull()
    const c = conKitEncendido(structuredClone(VIVA))
    expect({ ...(lim(VIVA).imagen_clave as object), ...JSON.parse(m![1]) }).toEqual(lim(c).imagen_clave)
    expect(sql).toMatch(/IS DISTINCT FROM '\{"encendido": true\}'::jsonb/)
  })
  it('🔴 la ida y la vuelta se niegan con encargos vivos y con una plantilla que no es la esperada; suben la versión en 1', () => {
    for (const s of [sql, rev]) {
      expect(s).toMatch(/oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)/)
      expect(s).toMatch(/count\(\*\) FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM 1/)
      expect(s).toMatch(/version = t\.version \+ 1/)
      expect(s).toMatch(/WHERE t\.familia = 'video_mesa';/)
      expect(s).toMatch(/BEGIN;[\s\S]*COMMIT;/)
    }
    // cada guarda DISPARA su error (no basta con que la condición esté escrita): sabotajes k5 y k6
    for (const [s, p] of [[sql, '202612131200'], [rev, '202612131200 REVERSA']] as const) {
      expect(s).toMatch(new RegExp(`t\\.tipo <> 'dueno'\\)\\)\\) THEN\\s+RAISE EXCEPTION '${p}: hay encargos de la oficina vivos; esperar a que cierren';`))
      expect(s).toMatch(new RegExp(`IS DISTINCT FROM \\(SELECT pasos FROM antes_202612131200(_rev)? *\\) THEN\\s+RAISE EXCEPTION '${p}: los pasos cambiaron; no se aplica';`))
    }
    expect(sql).toMatch(/limites\.imagen_clave\.kit ya existe; no se pisa/)
    expect(sql).toMatch(/limites\.imagen_clave no es un objeto/)
    expect(sql).toMatch(/la versión no subió exactamente en 1/)
    expect(rev).toMatch(/el kit no está como lo dejó la ida; no se borra a ciegas/)
  })
  it('🔴 la ida y la vuelta tocan SOLO `imagen_clave.kit`: post-chequeo de límites y pasos contra la foto de antes', () => {
    expect(sql).toMatch(/limites #- '\{imagen_clave,kit\}' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT limites FROM antes_202612131200\)/)
    expect(sql).toMatch(/SELECT pasos FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT pasos FROM antes_202612131200\)/)
    expect(rev).toMatch(/SET limites = t\.limites #- '\{imagen_clave,kit\}'/)
    expect(rev).toMatch(/IS DISTINCT FROM \(SELECT limites #- '\{imagen_clave,kit\}' FROM antes_202612131200_rev\)/)
    expect(rev).toMatch(/SELECT pasos FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT pasos FROM antes_202612131200_rev\)/)
    // ni pasos nuevos, ni margen, ni topes
    for (const s of [sql, rev]) {
      expect(s).not.toMatch(/SET pasos/)
      expect(s).not.toMatch(/'margen'/)
      expect(s).not.toMatch(/tope_usd/)
    }
  })
})
