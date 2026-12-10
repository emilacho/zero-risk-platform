/**
 * 10-dic · fila #11 del inventario (encargo de Lenovo 14:51Z) · ENCENDER EL ENSAYO 3D · la migración 202612101900 y su gemela en código (`conEnsayoEncendido`).
 * Fixtures REALES: la plantilla `video_mesa` viva (v7, leída el 10-dic) y lo que la migración escribió sobre ella en un ensayo DESHECHO
 * (una transacción terminada en excepción: nada quedó escrito). En el mismo ensayo, la reversa devolvió la v7 exacta (pasos y límites).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { conEnsayoEncendido, ensayoEncendido, FUNCION_ENSAYO_3D, PASO_DEL_ENSAYO_3D, ARTEFACTO_ENSAYOS } from '../src/lib/oficina/video/ensayo-del-plano'
import { ARTEFACTO_APROBACION } from '../src/lib/oficina/video/aprobacion'
import { evaluar } from '../src/lib/oficina/motor'
import { FUNCIONES_CON_GASTO, FUNCIONES_REGISTRADAS, validarPlantilla } from '../src/lib/oficina/plantilla'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612101900_oficina_video_ensayo_3d_encendido'
const MIGRACION = path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`)
const REVERSA = path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`)
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(MIGRACION, 'utf8'))
const rev = sinComentarios(fs.readFileSync(REVERSA, 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
const V7 = leer('video-mesa-v7-2026-12-10.json') as Plantilla & { version: number }
const IDA = leer('video-mesa-v8-ensayo-202612101900.json') as { pasos: Plantilla['pasos']; limites: Plantilla['limites']; version: number }
const claves = (pl: Pick<Plantilla, 'pasos'>) => pl.pasos.map((p) => p.clave)

describe('fila #11 · encender el ensayo 3D: el código', () => {
  it('🔴 el código da EXACTAMENTE lo que escribió la migración sobre la plantilla viva', () => {
    const c = conEnsayoEncendido(structuredClone(V7))
    expect(c.pasos).toEqual(IDA.pasos)
    expect(c.limites).toEqual(IDA.limites)
    expect(IDA.version).toBe(V7.version + 1)
  })
  it('🔴 la viva está apagada y la encendida, encendida; encender no agrega ningún reparo de la validación de plantillas', () => {
    expect(ensayoEncendido(V7)).toBe(false)
    const c = conEnsayoEncendido(structuredClone(V7))
    expect(ensayoEncendido(c)).toBe(true)
    // la validación genérica ya trae 4 reparos sobre la viva (es de otras familias: `mesa`, `cuadros_de_los_clips`…); el ensayo no suma ninguno
    expect(validarPlantilla(c)).toEqual(validarPlantilla(structuredClone(V7)))
  })
  it('🔴 el paso va JUSTO antes del pedido de clips; los demás pasos no cambian ni de orden', () => {
    const c = conEnsayoEncendido(structuredClone(V7))
    const i = claves(c).indexOf('ensayo_3d')
    expect(c.pasos[i + 1].funcion).toBe('pedido_de_video')
    expect(c.pasos.filter((p) => p.clave !== 'ensayo_3d')).toEqual(V7.pasos)
  })
  it('🔴 el paso corre solo si el dueño eligió «ensayo 3D» al aprobar, deja `ensayos_3d` y no gasta', () => {
    expect(PASO_DEL_ENSAYO_3D).toMatchObject({ tipo: 'codigo', funcion: FUNCION_ENSAYO_3D, salida_artefacto: ARTEFACTO_ENSAYOS, tope_usd: 0 })
    expect(FUNCIONES_REGISTRADAS).toContain(FUNCION_ENSAYO_3D)
    expect(FUNCIONES_CON_GASTO).not.toContain(FUNCION_ENSAYO_3D)
    const conAprobacion = (datos: unknown) => ({ artefactos: datos === undefined ? {} : { [ARTEFACTO_APROBACION]: { datos } } }) as unknown as Parameters<typeof evaluar>[1]
    expect(evaluar(PASO_DEL_ENSAYO_3D.condicion, conAprobacion({ estado: 'aprobada', ensayo_3d: true }))).toBe(true)
    expect(evaluar(PASO_DEL_ENSAYO_3D.condicion, conAprobacion({ estado: 'aprobada', ensayo_3d: false }))).toBe(false)
    expect(evaluar(PASO_DEL_ENSAYO_3D.condicion, conAprobacion({ estado: 'aprobada' }))).toBe(false)
    expect(evaluar(PASO_DEL_ENSAYO_3D.condicion, conAprobacion(undefined))).toBe(false)
  })
  it('🔴 el margen sube lo que el paso puede repetirse: en la viva, pedido 1 + mirar_video 1 + jefatura 6 = 8', () => {
    const c = conEnsayoEncendido(structuredClone(V7))
    expect(c.limites.margen - V7.limites.margen).toBe(8)
  })
  it('🔴 volver AL PROPIO pedido no repite el ensayo (queda antes); volver a uno anterior, sí', () => {
    const base = structuredClone(V7) as Plantilla
    const iv = base.pasos.findIndex((p) => p.clave === 'video')
    const sinVueltas = { ...base, pasos: base.pasos.map((p) => { const { vuelve_a: _v, ...x } = p; return x }) } as Plantilla
    const alPedido = structuredClone(sinVueltas)
    alPedido.pasos[iv] = { ...alPedido.pasos[iv], vuelve_a: { paso: 'pedido', max: 5, si: { tipo: 'siempre' } } }
    expect(conEnsayoEncendido(alPedido).limites.margen - alPedido.limites.margen).toBe(0)
    const aLaMesa = structuredClone(sinVueltas)
    aLaMesa.pasos[iv] = { ...aLaMesa.pasos[iv], vuelve_a: { paso: 'mesa', max: 5, si: { tipo: 'siempre' } } }
    expect(conEnsayoEncendido(aLaMesa).limites.margen - aLaMesa.limites.margen).toBe(5)
    const antes = structuredClone(sinVueltas)
    const ia = antes.pasos.findIndex((p) => p.clave === 'aprobar_propuestas')
    antes.pasos[ia] = { ...antes.pasos[ia], vuelve_a: { paso: 'mesa', max: 9, si: { tipo: 'siempre' } } }
    expect(conEnsayoEncendido(antes).limites.margen - antes.limites.margen).toBe(0)
  })
  it('🔴 la llave nueva entra en `limites.video` sin tocar las demás llaves de video ni de límites', () => {
    const c = conEnsayoEncendido(structuredClone(V7))
    const { ensayo_3d, ...restoVideo } = c.limites.video as Record<string, unknown>
    expect(ensayo_3d).toBe(true)
    expect(restoVideo).toEqual(V7.limites.video)
    const { margen: _m1, video: _v1, ...resto } = c.limites
    const { margen: _m2, video: _v2, ...restoViva } = V7.limites
    expect(resto).toEqual(restoViva)
  })
  it('🔴 no se enciende dos veces ni sin pedido de clips', () => {
    const c = conEnsayoEncendido(structuredClone(V7))
    expect(() => conEnsayoEncendido(c)).toThrow(/ya tiene/)
    const soloLlave = structuredClone(V7) as Plantilla
    soloLlave.limites = { ...soloLlave.limites, video: { ...(soloLlave.limites.video as object), ensayo_3d: false } } as Plantilla['limites']
    expect(() => conEnsayoEncendido(soloLlave)).toThrow(/limites\.video\.ensayo_3d/)
    const sinPedido = { ...structuredClone(V7), pasos: V7.pasos.filter((p) => p.funcion !== 'pedido_de_video') } as Plantilla
    expect(() => conEnsayoEncendido(sinPedido)).toThrow(/pedido de clips/)
  })
})

describe('fila #11 · encender el ensayo 3D: la migración y su reversa', () => {
  it('🔴 el paso que escribe la migración es el mismo del código', () => {
    const m = sql.match(/\$paso\$(\{.*?\})\$paso\$/)
    expect(m).not.toBeNull()
    expect(JSON.parse(m![1])).toEqual(PASO_DEL_ENSAYO_3D)
  })
  it('🔴 la ida y la vuelta se niegan con encargos vivos y con una plantilla que no es la esperada', () => {
    for (const s of [sql, rev]) {
      expect(s).toMatch(/oficina_encargos e WHERE e\.estado IN \('abierto', 'en_paso'\)/)
      expect(s).toMatch(/count\(\*\) FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM 1/)
      expect(s).toMatch(/,ensayo_3d,pedido_de_video,/)
      expect(s).toMatch(/version = t\.version \+ 1/)
    }
    expect(sql).toMatch(/el paso ensayo_3d ya existe/)
    expect(sql).toMatch(/limites\.video\.ensayo_3d ya existe/)
    expect(rev).toMatch(/no hay exactamente un paso ensayo_3d/)
  })
  it('🔴 la ida y la vuelta cuentan las repeticiones igual: desde el pedido en adelante, hacia un paso ANTERIOR al pedido', () => {
    const regla = /WHERE a\.o >= ped\.o AND a\.p \? 'vuelve_a'\s+AND EXISTS \(SELECT 1 FROM ord d WHERE d\.p->>'clave' = a\.p->'vuelve_a'->>'paso' AND d\.o < ped\.o\)/
    expect(sql).toMatch(regla)
    expect(rev).toMatch(regla)
    expect(sql).toMatch(/'margen', \(t\.limites->>'margen'\)::numeric \+ repeticiones\.n/)
    expect(rev).toMatch(/'margen', \(t\.limites->>'margen'\)::numeric - repeticiones\.n/)
  })
  it('🔴 10-dic · REPAROS CC5 e11/e15 · ida y vuelta tocan SOLO la llave del ensayo dentro de limites.video (conservan `componer` y las demás)', () => {
    expect(sql).toContain(`'video', (t.limites->'video') || '{"ensayo_3d": true}'::jsonb,`)
    expect(rev).toContain(`'video', (t.limites->'video') - 'ensayo_3d',`)
    // y el post-chequeo SQL lo exige contra una foto tomada ANTES del UPDATE (la v8 viva tiene `componer`, que el fixture v7 no trae)
    expect(sql).toMatch(/CREATE TEMP TABLE antes_202612101900 ON COMMIT DROP AS\s+SELECT limites->'video' AS video FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa';\s+WITH g AS/)
    expect(sql).toMatch(/IF \(SELECT \(limites->'video'\) - 'ensayo_3d' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT video FROM antes_202612101900\) THEN\s+RAISE EXCEPTION '202612101900: limites\.video cambió/)
    expect(rev).toMatch(/CREATE TEMP TABLE antes_202612101900_rev ON COMMIT DROP AS\s+SELECT limites->'video' AS video FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa';\s+WITH g AS/)
    expect(rev).toMatch(/IF \(SELECT limites->'video' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) IS DISTINCT FROM \(SELECT video - 'ensayo_3d' FROM antes_202612101900_rev\) THEN\s+RAISE EXCEPTION '202612101900 REVERSA: limites\.video cambió/)
  })
  it('🔴 10-dic · REPAROS CC5 e9/e17 · cada guarda FRENA (RAISE EXCEPTION), no avisa', () => {
    const frenos = (s: string, pref: string, mensajes: string[]) => { for (const m of mensajes) expect(s, m).toContain(`RAISE EXCEPTION '${pref}${m}`) }
    frenos(sql, '202612101900: ', ['hay encargos de la oficina vivos', 'no hay exactamente una plantilla video_mesa', 'video_mesa no tiene exactamente un paso pedido_de_video', 'el paso ensayo_3d ya existe', 'limites.video.ensayo_3d ya existe', 'limites.video no es un objeto', 'el margen de video_mesa no es un número', 'el ensayo no quedó encendido', 'el paso ensayo_3d no quedó justo antes', 'limites.video cambió'])
    frenos(rev, '202612101900 REVERSA: ', ['hay encargos de la oficina vivos', 'no hay exactamente una plantilla video_mesa', 'el ensayo no está encendido', 'no hay exactamente un paso ensayo_3d', 'el ensayo ya no está justo antes', 'la llave del ensayo no se quitó', 'el paso del ensayo no se quitó', 'limites.video cambió'])
    expect(`${sql}\n${rev}`).not.toMatch(/RAISE (NOTICE|WARNING|INFO|LOG|DEBUG)/)
  })
  it('🔴 el número de la migración es único en la carpeta', () => {
    expect(fs.readdirSync(path.join(RAIZ, 'supabase/migrations')).filter((f) => f.startsWith('202612101900'))).toEqual([`${NOMBRE}.sql`])
  })
})
