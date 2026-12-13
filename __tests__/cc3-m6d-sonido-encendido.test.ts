/**
 * 13-dic · DALE de Emilio con verificación · ENCENDER LOS EFECTOS DE SONIDO · la migración 202612131000 y su gemela en código (`conSonidoEncendido`).
 * Fixtures REALES: la plantilla `video_mesa` viva (v10, leída el 13-dic; igual a la foto v10 del 10-dic) y lo que la migración escribió sobre ella
 * en un ensayo DESHECHO (una transacción terminada en excepción: nada quedó escrito). En el mismo ensayo, la reversa devolvió la v10 exacta
 * (pasos, límites e indicaciones). Evidencia: raw/evidencia/2026-12-13-m6d-sonido-encendido/.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { conSonidoEncendido, sonidoEncendido } from '../src/lib/oficina/video/mezcla'
import { musicaPropiaEncendida } from '../src/lib/oficina/video/audio-del-clip'
import { validarPlantilla } from '../src/lib/oficina/plantilla'
import type { Plantilla } from '../src/lib/oficina/tipos'

const RAIZ = path.resolve(__dirname, '..')
const NOMBRE = '202612131000_oficina_video_sonido_encendido'
const sinComentarios = (s: string) => s.replace(/--.*$/gm, '')
const sql = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/migrations/${NOMBRE}.sql`), 'utf8'))
const rev = sinComentarios(fs.readFileSync(path.join(RAIZ, `supabase/reversas/${NOMBRE}_REVERSA.sql`), 'utf8'))
const leer = (f: string) => { const { _origen, ...x } = JSON.parse(fs.readFileSync(path.join(RAIZ, '__tests__/fixtures', f), 'utf8')); return x }
const V10 = leer('video-mesa-v10-2026-12-13.json') as Plantilla & { version: number; indicaciones: unknown }
const IDA = leer('video-mesa-v11-sonido-202612131000.json') as Plantilla & { version: number; indicaciones: unknown }

describe('DALE 13-dic · encender el sonido: el código', () => {
  it('🔴 la viva leída hoy es la misma v10 de la foto del 10-dic (nadie la cambió por fuera)', () => {
    const FOTO = leer('video-mesa-v10-subtitulado-202612102000.json')
    expect(V10).toEqual(FOTO)
  })
  it('🔴 el código da EXACTAMENTE lo que escribió la migración sobre la plantilla viva', () => {
    const c = conSonidoEncendido(structuredClone(V10))
    expect(c.limites).toEqual(IDA.limites)
    expect(c.pasos).toEqual(IDA.pasos)
    expect(IDA.pasos).toEqual(V10.pasos)
    expect(IDA.indicaciones).toEqual(V10.indicaciones)
    expect(IDA.version).toBe(V10.version + 1)
  })
  it('🔴 la viva está apagada y la encendida, encendida; la música propia sigue APAGADA en las dos', () => {
    expect(sonidoEncendido(V10)).toBe(false)
    expect(sonidoEncendido(IDA)).toBe(true)
    expect(musicaPropiaEncendida(V10)).toBe(false)
    expect(musicaPropiaEncendida(IDA)).toBe(false)
  })
  it('🔴 solo cambia limites.video.sonido; encender no agrega ningún reparo de la validación de plantillas', () => {
    const { sonido, ...resto } = IDA.limites.video as Record<string, unknown>
    expect(sonido).toBe(true)
    expect(resto).toEqual(V10.limites.video)
    const { video: _a, ...otrosIda } = IDA.limites
    const { video: _b, ...otrosViva } = V10.limites
    expect(otrosIda).toEqual(otrosViva)
    expect(validarPlantilla(conSonidoEncendido(structuredClone(V10)))).toEqual(validarPlantilla(structuredClone(V10)))
  })
})

describe('DALE 13-dic · encender el sonido: la migración y su reversa', () => {
  it('🔴 la ida se niega con encargos vivos, sin exactamente una video_mesa, si la llave ya existe o si la música propia está encendida', () => {
    expect(sql).toMatch(/hay encargos de la oficina vivos/)
    expect(sql).toMatch(/no hay exactamente una plantilla video_mesa/)
    expect(sql).toMatch(/limites->'video' \? 'sonido'/)
    expect(sql).toMatch(/limites->'video'->'musica_propia' FROM public\.oficina_tipos_de_grupo WHERE familia = 'video_mesa'\) = 'true'::jsonb/)
  })
  it('🔴 la ida solo agrega sonido=true, sube la versión 1 y comprueba que nada más cambió', () => {
    expect(sql).toMatch(/\(t\.limites->'video'\) \|\| '\{"sonido": true\}'::jsonb/)
    expect(sql).toMatch(/version = t\.version \+ 1/)
    expect(sql).not.toMatch(/musica_propia"?\s*:\s*true/)
    expect(sql).toMatch(/limites cambió en algo más que video\.sonido/)
    expect(sql).toMatch(/cambiaron los pasos o las indicaciones/)
  })
  it('🔴 la reversa quita solo la llave sonido (y se niega si no está encendido)', () => {
    expect(rev).toMatch(/\(t\.limites->'video'\) - 'sonido'/)
    expect(rev).toMatch(/el sonido no está encendido; nada que apagar/)
    expect(rev).toMatch(/hay encargos de la oficina vivos/)
  })
})
