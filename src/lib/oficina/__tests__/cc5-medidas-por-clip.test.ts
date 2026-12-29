/**
 * REVISIÓN DE CADA CLIP · parte 1 · las medidas de M9 por clip · sprint IMPLEMENTAR (Lenovo 21-dic 21:42Z) · CC5. Certifican CC6 y CC7.
 * M9 (Emilio 21:29Z): «la revisión de cada clip usa estas medidas». Hasta hoy `cuadros_de_los_clips` sacaba las medidas de cada clip y las tiraba.
 * US$ 0, sin red: puertos de mentira; las medidas tienen la forma real de `MedidasDelVideo` (`video/medidas.ts`).
 */
import { describe, expect, it } from 'vitest'
import { ejecutarCodigoV } from '../orquestador-video'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { PASO_CUADROS_DE_LOS_CLIPS } from '../video/director'
import { medidasDelClipLegibles, revisionDeCadaClipEncendida } from '../video/cada-clip'
import type { MedidasDelVideo } from '../video/medidas'
import type { Plano } from '../video/guion'
import type { Paso, Plantilla } from '../tipos'
import type { Encargo, Puertos } from '../puertos'

const art = (d: unknown) => ({ version: 1, version_consumida: 0, datos: d })
const MEDIDAS: Record<number, MedidasDelVideo> = {
  1: { arranque: { yavg: 4.1, negro: true, fundido: false }, saltos_por_plano: [{ plano: 1, saltos: [1.2] }], audio: null },
  2: { arranque: { yavg: 96.5, negro: false, fundido: false }, saltos_por_plano: [{ plano: 2, saltos: [] }], audio: null },
}
const PASO = { clave: PASO_CUADROS_DE_LOS_CLIPS, tipo: 'codigo', funcion: PASO_CUADROS_DE_LOS_CLIPS } as unknown as Paso
const conLlave = (v: boolean): Plantilla => ({ ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video ?? {}), revision_de_cada_clip: v } } } as Plantilla)

function puertos(): Puertos {
  let n = 0
  return {
    descargar: async (url: string) => Buffer.from(url),
    sacarCuadros: async (b: Buffer, planos: Plano[]) => {
      const clip = Number(/clip-(\d)/.exec(b.toString())![1]); n++
      return { duracion_s: planos[0].hasta, cuadros: [{ plano: clip, segundo: 1, parte: 'medio', bytes: Buffer.from('jpg') }], senales: clip === 3 ? null : { medidas: MEDIDAS[clip] }, guion_grafico: [] }
    },
    guardarArchivos: async (ruta: string, xs: Array<{ nombre: string }>) => ({ ok: true, urls: Object.fromEntries(xs.map((x) => [x.nombre, `https://x.test/${ruta}/${x.nombre}`])) }),
  } as unknown as Puertos
}
const encargo = (): Encargo => ({
  id: 'enc-1', client_id: 'cli-1', dry_run: false,
  estado_del_motor: { ultimo: 1, pasos_ejecutados: 7, gasto_usd: 3, vueltas: {}, fichas: [], artefactos: {
    video: art({ request_id: 'req-v', por_unir: true, planos: [1, 2, 3].map((n) => ({ n, video_url: `https://x.test/clip-${n}.mp4` })) }),
    pedido_video: art({ planos: [1, 2, 3].map((n) => ({ n, segundos: 4 })) }),
  } },
} as unknown as Encargo)
type Clip = { n: number; medidas?: MedidasDelVideo | null }

describe('las medidas de M9 de cada clip', () => {
  it('🔴 la plantilla de hoy trae la llave APAGADA; solo `true` enciende', () => {
    expect(revisionDeCadaClipEncendida(VIDEO_MESA)).toBe(false)
    expect(revisionDeCadaClipEncendida(undefined)).toBe(false)
    expect(revisionDeCadaClipEncendida(conLlave(true))).toBe(true)
    expect(revisionDeCadaClipEncendida({ limites: { video: { revision_de_cada_clip: 'true' } } } as unknown as Plantilla)).toBe(false)
    // 🟡 CC7 22-dic 23:14Z · `1` también apaga (con `== true` encendería)
    expect(revisionDeCadaClipEncendida({ limites: { video: { revision_de_cada_clip: 1 } } } as unknown as Plantilla)).toBe(false)
  })
  it('🔴 apagada: los clips son los de siempre (sin `medidas`)', async () => {
    const r = await ejecutarCodigoV(puertos(), encargo(), VIDEO_MESA, PASO)
    const clips = r.res?.artefacto?.clips as Clip[]
    expect(clips.map((c) => c.n)).toEqual([1, 2, 3])
    for (const c of clips) expect(c).not.toHaveProperty('medidas')
  })
  it('🔴 encendida: cada clip guarda SUS medidas (no las de otro); sin medir, null (no se inventan)', async () => {
    const r = await ejecutarCodigoV(puertos(), encargo(), conLlave(true), PASO)
    const clips = r.res?.artefacto?.clips as Clip[]
    expect(clips.find((c) => c.n === 1)?.medidas).toEqual(MEDIDAS[1])
    expect(clips.find((c) => c.n === 2)?.medidas).toEqual(MEDIDAS[2])
    expect(clips.find((c) => c.n === 3)?.medidas).toBeNull()
    expect(r.res?.costo_usd).toBe(0)
  })
  it('🔴 legibles para quien revise: nombra el clip y el cuadro 0 negro; sin medidas, vacío', () => {
    const t = medidasDelClipLegibles(1, MEDIDAS[1])
    expect(t).toContain('Lo que midió ffmpeg en el clip 1:')
    expect(t).toContain('NEGRO')
    expect(medidasDelClipLegibles(3, null)).toBe('')
  })
})
