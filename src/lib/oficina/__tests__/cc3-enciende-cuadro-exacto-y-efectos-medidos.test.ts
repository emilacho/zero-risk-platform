/**
 * 30-dic · CC3 · filas 17 y 18 de la LISTA de interruptores (Lenovo 21:08Z, grupo (a) «arreglos que no gastan»; reparto de CC7 21:05Z).
 *   17 · 202612302310 enciende `limites.video.cuadro_exacto` en video_mesa y video_grabado (las dos plantillas que unen clips).
 *   18 · 202612302315 enciende `limites.video.efectos_medidos` en video_mesa (el grabado no lo lee).
 * Prueba en seco, sin base y US$ 0: se lee el SQL y se simula sobre la FOTO de las filas vivas (leídas en solo lectura el 30-dic:
 * video_mesa v14, video_grabado v3). Después, la llave EXACTA que escribe cada migración recorre el camino real con puertos falsos
 * hasta el pedido al unidor. Ojo: en un encargo con `dry_run` la plantilla no se lee (`pl` es null) y los dos interruptores cuentan
 * como apagados, por eso el camino se recorre con `dry_run: false` y puertos falsos.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { VOZ_DEL_GANCHO } from '../mesa/pedidos'
import { abrirEncargo } from '../orquestador'
import { sondearVideos } from '../orquestador-video'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Estado, Plantilla } from '../tipos'
import { cuadroExactoEncendido } from '../video/cuadro-exacto'
import { VERSION_DE_LA_LISTA_DE_CORTES } from '../video/cortes'
import { ABAJO_DE_LA_VOZ_DB, efectosMedidosEncendido } from '../video/mezcla'
import { cortarYComponer } from '../video/paso-grabado'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { jugar, type Turno } from './mesa-arnes'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'
import { brazo, hecho, PLANTILLA_B } from './s2-4-arnes'
import MESA_VIVA from './fixtures/video-mesa-fila-viva-2026-12-30-v14.json'
import GRABADO_VIVO from './fixtures/video-grabado-fila-viva-2026-12-30-v3.json'

const RAIZ = path.join(__dirname, '..', '..', '..', '..')
const leer = (...p: string[]) => fs.readFileSync(path.join(RAIZ, 'supabase', ...p), 'utf8').replace(/\r\n/g, '\n')
const sinComentarios = (s: string): string => s.split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n')
const elUpdate = (sql: string): string => /UPDATE public\.oficina_tipos_de_grupo g[\s\S]*?GET DIAGNOSTICS n = ROW_COUNT;/.exec(sinComentarios(sql))![0]
const plano = <T>(x: T): T => JSON.parse(JSON.stringify(x))
type Fila = { familia: string; version: number; activo: boolean; pasos: unknown[]; indicaciones: unknown; limites: Record<string, unknown> & { video?: Record<string, unknown> } }
const fila = (x: unknown): Fila => plano(x) as Fila
const comoPlantilla = (f: Fila) => f as unknown as Plantilla

const MIG = {
  cuadro: { ida: leer('migrations', '202612302310_oficina_video_enciende_cuadro_exacto.sql'), vuelta: leer('reversas', '202612302310_oficina_video_enciende_cuadro_exacto_REVERSA.sql') },
  efectos: { ida: leer('migrations', '202612302315_oficina_video_mesa_enciende_efectos_medidos.sql'), vuelta: leer('reversas', '202612302315_oficina_video_mesa_enciende_efectos_medidos_REVERSA.sql') },
}

// las familias que toca el UPDATE, leídas del WHERE (`g.familia IN (...)` o `g.familia = '...'`)
function familiasDelUpdate(sql: string): string[] {
  const u = elUpdate(sql)
  const en = /WHERE g\.familia IN \(([^)]+)\)/.exec(u)
  if (en) return [...en[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
  const una = /WHERE g\.familia = '([a-z_]+)'/.exec(u)
  return una ? [una[1]] : []
}
// lo que hace el SET de la ida: `jsonb_set(g.limites, '{video,<llave>}', '<valor>'::jsonb, true)` → la ruta y el valor salen del SQL
function idaSimulada(sql: string, f: Fila): Fila {
  if (!familiasDelUpdate(sql).includes(f.familia)) return f
  const m = /SET limites = jsonb_set\(g\.limites, '\{video,([a-z_]+)\}', '([^']+)'::jsonb, true\), version = g\.version \+ 1/.exec(elUpdate(sql))
  expect(m, 'el SET de la ida no tiene la forma esperada').not.toBeNull()
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: { ...(f.limites.video ?? {}), [m![1]]: JSON.parse(m![2]) } } }
}
// lo que hace el SET de la reversa: `(g.limites->'video') - '<llave>'`, solo si la llave está
function vueltaSimulada(sql: string, f: Fila): Fila {
  if (!familiasDelUpdate(sql).includes(f.familia)) return f
  const m = /SET limites = jsonb_set\(g\.limites, '\{video\}', \(g\.limites->'video'\) - '([a-z_]+)'\), version = g\.version \+ 1/.exec(elUpdate(sql))
  expect(m, 'el SET de la reversa no tiene la forma esperada').not.toBeNull()
  if (!(m![1] in (f.limites.video ?? {}))) return f
  const { [m![1]]: _fuera, ...resto } = f.limites.video ?? {}
  return { ...f, version: f.version + 1, limites: { ...f.limites, video: resto } }
}
// las llaves de `limites.video` que la ida agrega a una fila (con su valor exacto)
const loQueAgrega = (sql: string, f: Fila): Record<string, unknown> => {
  const d = idaSimulada(sql, f).limites.video ?? {}
  return Object.fromEntries(Object.entries(d).filter(([k]) => !(k in (f.limites.video ?? {}))))
}

describe('las fotos son las filas vivas de hoy (solo lectura, 30-dic)', () => {
  it('video_mesa v14 activa y video_grabado v3 inactivo; ninguna trae todavía las dos llaves', () => {
    const m = fila(MESA_VIVA), g = fila(GRABADO_VIVO)
    expect([m.familia, m.version, m.activo, g.familia, g.version, g.activo]).toEqual(['video_mesa', 14, true, 'video_grabado', 3, false])
    for (const f of [m, g]) {
      expect(f.limites.video).not.toHaveProperty('cuadro_exacto')
      expect(f.limites.video).not.toHaveProperty('efectos_medidos')
      expect(cuadroExactoEncendido(comoPlantilla(f))).toBe(false)
      expect(efectosMedidosEncendido(comoPlantilla(f))).toBe(false)
    }
    // la guarda de 202612302315: el sonido de la mesa ya está encendido (si no, no habría efectos que medir)
    expect(m.limites.video!.sonido).toBe(true)
  })
})

describe('17 · 202612302310 · cuadro exacto en video_mesa y video_grabado', () => {
  it('🔴 sobre las dos filas vivas: SOLO aparece `cuadro_exacto: true`; pasos, indicaciones, activo y las demás llaves quedan iguales; version + 1', () => {
    expect(familiasDelUpdate(MIG.cuadro.ida).sort()).toEqual(['video_grabado', 'video_mesa'])
    for (const antes of [fila(MESA_VIVA), fila(GRABADO_VIVO)]) {
      const despues = idaSimulada(MIG.cuadro.ida, antes)
      expect(cuadroExactoEncendido(comoPlantilla(despues))).toBe(true)
      expect(efectosMedidosEncendido(comoPlantilla(despues))).toBe(false)
      expect(despues.limites.video).toEqual({ ...antes.limites.video, cuadro_exacto: true })
      expect({ ...despues.limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
      expect([despues.pasos, despues.indicaciones, despues.activo]).toEqual([antes.pasos, antes.indicaciones, antes.activo])
      expect(despues.version).toBe(antes.version + 1)
    }
  })
  it('🔴 la reversa devuelve las dos filas vivas tal cual (sin la llave), sin tocar pasos', () => {
    for (const antes of [fila(MESA_VIVA), fila(GRABADO_VIVO)]) {
      const vuelta = vueltaSimulada(MIG.cuadro.vuelta, idaSimulada(MIG.cuadro.ida, antes))
      expect(vuelta.limites).toEqual(antes.limites)
      expect(vuelta.pasos).toEqual(antes.pasos)
      expect(vuelta.version).toBe(antes.version + 2)
    }
  })
  it('🔴 guarda: las dos familias, 0 vivos DENTRO del UPDATE con la tabla bloqueada, y exactamente 2 filas o se niega todo', () => {
    const s = sinComentarios(MIG.cuadro.ida)
    expect(s).toContain(`IS DISTINCT FROM 2 THEN`)
    expect(s).toContain(`limites->'video' ? 'cuadro_exacto') THEN`)
    expect(elUpdate(MIG.cuadro.ida)).toContain(`'{video,cuadro_exacto}', 'true'::jsonb, true)`)
    for (const sql of [MIG.cuadro.ida, MIG.cuadro.vuelta]) {
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia IN ('video_mesa', 'video_grabado'));`)
      expect(sinComentarios(sql)).toMatch(/IF n <> 2 THEN\s+RAISE EXCEPTION/)
    }
  })
})

describe('18 · 202612302315 · efectos medidos solo en video_mesa', () => {
  it('🔴 sobre la fila viva de la mesa: SOLO aparece `efectos_medidos: true`; el grabado no se toca', () => {
    expect(familiasDelUpdate(MIG.efectos.ida)).toEqual(['video_mesa'])
    const antes = fila(MESA_VIVA)
    const despues = idaSimulada(MIG.efectos.ida, antes)
    expect(efectosMedidosEncendido(comoPlantilla(despues))).toBe(true)
    expect(cuadroExactoEncendido(comoPlantilla(despues))).toBe(false)
    expect(despues.limites.video).toEqual({ ...antes.limites.video, efectos_medidos: true })
    expect({ ...despues.limites, video: undefined }).toEqual({ ...antes.limites, video: undefined })
    expect([despues.pasos, despues.indicaciones, despues.activo]).toEqual([antes.pasos, antes.indicaciones, antes.activo])
    expect(despues.version).toBe(antes.version + 1)
    expect(idaSimulada(MIG.efectos.ida, fila(GRABADO_VIVO))).toEqual(fila(GRABADO_VIVO))
  })
  it('🔴 la reversa devuelve la fila viva tal cual', () => {
    const antes = fila(MESA_VIVA)
    expect(vueltaSimulada(MIG.efectos.vuelta, idaSimulada(MIG.efectos.ida, antes)).limites).toEqual(antes.limites)
  })
  it('🔴 guarda: se niega sin el sonido encendido o con la llave ya puesta; 0 vivos de la mesa DENTRO del UPDATE; 1 fila o nada', () => {
    const s = sinComentarios(MIG.efectos.ida)
    expect(s).toContain(`(SELECT limites->'video'->'sonido' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') IS DISTINCT FROM 'true'::jsonb THEN`)
    expect(s).toContain(`(SELECT limites->'video' ? 'efectos_medidos' FROM public.oficina_tipos_de_grupo WHERE familia = 'video_mesa') THEN`)
    expect(elUpdate(MIG.efectos.ida)).toContain(`'{video,efectos_medidos}', 'true'::jsonb, true)`)
    for (const sql of [MIG.efectos.ida, MIG.efectos.vuelta]) {
      expect(elUpdate(sql)).toContain(`AND NOT EXISTS (SELECT 1 FROM public.oficina_encargos e WHERE e.estado IN ('abierto', 'en_paso') AND e.familia = 'video_mesa');`)
      expect(sinComentarios(sql)).toMatch(/IF n <> 1 THEN\s+RAISE EXCEPTION/)
    }
  })
})

describe('las cuatro: forma común (US$ 0, solo dato)', () => {
  it('🔴 ninguna activa una plantilla ni toca pasos o indicaciones; todas bloquean los encargos antes del UPDATE y van en una transacción', () => {
    for (const sql of [MIG.cuadro.ida, MIG.cuadro.vuelta, MIG.efectos.ida, MIG.efectos.vuelta]) {
      const u = elUpdate(sql), s = sinComentarios(sql)
      expect(u).not.toMatch(/\bactivo\b/)
      expect(u).not.toMatch(/\bpasos\s*=/)
      expect(u).not.toMatch(/\bindicaciones\b/)
      expect(s.trim().startsWith('BEGIN;')).toBe(true)
      expect(s).toContain('LOCK TABLE public.oficina_encargos IN SHARE MODE;')
      expect(s.indexOf('LOCK TABLE public.oficina_encargos')).toBeLessThan(s.indexOf('UPDATE public.oficina_tipos_de_grupo'))
      expect(s).toContain('COMMIT;')
    }
  })
})

// ───────────────────────── el camino: la llave EXACTA que escribe la migración, por el motor con puertos falsos, hasta el unidor
const SALTO = String.fromCharCode(10)
const HOJA = [
  '## Plano 1 · 0–4 s', 'Se ve: el pan sale del horno', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', 'Termina en: el pan, quieto', 'Sonido: hit en 1 s · el pan cruje',
  '## Plano 2 · 4–8 s', 'Se ve: la mesa puesta', 'Producto: sí', 'Movimiento: cámara fija', 'Foto: ninguna', 'Termina en: la mesa, quieta',
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', 'Hay mesa desde las siete.', '## Etiquetas', '#pan', '## Citas', 'A2 usé: lo tomé', 'A3 usé: lo tomé', 'A4 usé: lo tomé', 'A5 usé: lo tomé', 'A6 usé: lo tomé',
].join(SALTO)
const KIT = async () => ({ ok: true, lock: { hit: { offset_ms: 0, level_db: -9, min_gap_ms: 300, tomas: ['hit_1.wav'] } }, urls: { 'hit_1.wav': 'https://x/kit/hit_1.wav' }, carpeta: 'k', nuevo: false })

async function alUnidorDeLaMesa(llaves: Record<string, unknown>): Promise<Array<Record<string, unknown>>> {
  const pl: Plantilla = { ...PLANTILLA_B, limites: { ...PLANTILLA_B.limites, video: { ...(PLANTILLA_B.limites.video as Record<string, unknown>), sonido: true, ...llaves } } }
  const b = brazo({ estados: (id) => hecho(Number(id.slice(4)), { costo_usd: 1.4 }) })
  const pedidos: Array<Record<string, unknown>> = []
  const unir0 = b.v.unir!.bind(b.v)
  b.v = { ...b.v, unir: async (p: never) => { pedidos.push(p as Record<string, unknown>); return unir0(p) }, kitSonoro: KIT } as never
  const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla: pl })
  M.P.mesa = crearMesaEnMemoria(TRAS_2012)
  M.P.video = b.v
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: false, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const { ultima } = await jugar(M, id, a, (t: Turno) => {
    if (t.tipo === 'dirigir') return { texto: 'Idea rectora: el pan sale del horno.' }
    if (t.tipo === 'aportar') return { texto: t.agente === VOZ_DEL_GANCHO ? 'Gancho: el vapor.' : `Aporte de ${t.agente}.` }
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') return { texto: HOJA }
    return { texto: `Respuesta de ${t.agente}.` }
  }, 120)
  const n = Number((ultima.cuerpo.turno as { n?: number } | undefined)?.n)
  await sondearVideos(M.P, [{ encargo_id: id, n, paso: 'video', inicio: '2026-11-17T02:50:00Z' }], new Date(Date.parse('2026-11-17T02:50:00Z') + 5 * 60_000))
  return pedidos
}

describe('🔴 por el camino de la mesa (la mesa → el brazo → el vigía une): lo que escribe cada migración llega al unidor', () => {
  it('con las dos llaves de las migraciones: el pedido lleva `cuadro_exacto: true` y la mezcla `efectos_medidos` 6 dB bajo la voz', async () => {
    const llaves = { ...loQueAgrega(MIG.cuadro.ida, fila(MESA_VIVA)), ...loQueAgrega(MIG.efectos.ida, fila(MESA_VIVA)) }
    expect(llaves).toEqual({ cuadro_exacto: true, efectos_medidos: true })
    const p = await alUnidorDeLaMesa(llaves)
    expect(p).toHaveLength(1)
    expect(p[0].cuadro_exacto).toBe(true)
    const mezcla = p[0].mezcla as { efectos: unknown[]; efectos_medidos?: unknown; efectos_sin_bajar?: unknown }
    expect(mezcla.efectos).toEqual([expect.objectContaining({ url: 'https://x/kit/hit_1.wav' })])
    expect(mezcla.efectos_medidos).toEqual({ abajo_db: ABAJO_DE_LA_VOZ_DB })
    expect(ABAJO_DE_LA_VOZ_DB).toBe(6)
  })
  it('cada una por su lado: solo la 17 → cuadro sin medida · solo la 18 → medida sin cuadro', async () => {
    const [c] = await alUnidorDeLaMesa(loQueAgrega(MIG.cuadro.ida, fila(MESA_VIVA)))
    expect(c.cuadro_exacto).toBe(true)
    expect((c.mezcla as { efectos_medidos?: unknown }).efectos_medidos).toBeUndefined()
    const [e] = await alUnidorDeLaMesa(loQueAgrega(MIG.efectos.ida, fila(MESA_VIVA)))
    expect(e).not.toHaveProperty('cuadro_exacto')
    expect((e.mezcla as { efectos_medidos?: unknown }).efectos_medidos).toEqual({ abajo_db: 6 })
  })
  it('control · con la fila viva de hoy (sin las migraciones): el pedido de siempre, sin ninguna de las dos', async () => {
    const [h] = await alUnidorDeLaMesa({})
    expect(h).not.toHaveProperty('cuadro_exacto')
    expect((h.mezcla as { efectos_medidos?: unknown }).efectos_medidos).toBeUndefined()
    expect((h.mezcla as { efectos: unknown[] }).efectos).toHaveLength(1)
  })
})

describe('🔴 por el paso del grabado (`cortar_y_componer`) con la fila viva: la 17 lleva la llave, la 18 no cambia nada', () => {
  const GR = 'https://abcd.supabase.co/storage/v1/object/public/oficina/grabado'
  const MATERIAL = { clips: [{ video_id: 'toma-2', nombre: 'IMG_2.MOV', url: `${GR}/toma-2.mov`, duracion_s: 112.4, tiene_audio: true }], faltantes: [] }
  const LISTA = {
    version: VERSION_DE_LA_LISTA_DE_CORTES, duracion_s: 3.4, verificada: true,
    linea: [
      { orden: 1, video_id: 'toma-2', desde: 9.9, hasta: 11.1, para_que: 'el dato', dice: 'Oye, ya llegó' },
      { orden: 2, video_id: 'toma-2', desde: 30.1, hasta: 32.3, para_que: 'la promesa', dice: 'con la brisa' },
    ],
    encima: [], gancho: { en_s: 0, texto: '¿Ya sabes?' }, cierre: { texto: 'Pide el tuyo' },
  }
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(16)])
  const enc = { id: 'e1', client_id: 'c1', estado_del_motor: { artefactos: { lista_de_cortes: { version: 1, datos: LISTA }, material_grabado: { version: 1, datos: MATERIAL } } } as unknown as Estado }
  const P = (unidos: Array<Record<string, unknown>>) => ({
    ahora: () => new Date('2026-12-30T00:00:00Z'),
    video: { unir: async (p: Record<string, unknown>) => { unidos.push(p); return { ok: true as const, bytes: MP4 } } },
    guardarArchivos: async (_c: string, a: Array<{ nombre: string }>) => ({ ok: true as const, urls: { [a[0].nombre]: `${GR}/${a[0].nombre}` } }),
  }) as never
  it('viva → sin la llave · viva + 17 → `cuadro_exacto: true` y nada más cambia · viva + 18 → igual que la viva', async () => {
    const u: Array<Record<string, unknown>> = []
    const viva = fila(GRABADO_VIVO)
    for (const f of [viva, idaSimulada(MIG.cuadro.ida, viva), idaSimulada(MIG.efectos.ida, viva)]) {
      const r = await cortarYComponer(P(u), enc as never, comoPlantilla(f) as never)
      expect(r.fallido).toBeUndefined()
    }
    expect(u).toHaveLength(3)
    expect(u.map((x) => x.cuadro_exacto)).toEqual([undefined, true, undefined])
    expect(u[1]).toEqual({ ...u[0], cuadro_exacto: true })
    expect(u[2]).toEqual(u[0])
  })
})
