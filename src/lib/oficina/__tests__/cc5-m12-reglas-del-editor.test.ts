/**
 * M12 · REGLAS CON NÚMERO MEDIDAS CON CÓDIGO · sprint IMPLEMENTAR · CC5. Certifican CC6 y CC7.
 * Emilio 21:35Z: «revisando segmento por segmento como director; reglas con número medidas con código (pausas > 0,8 s, lista de muletillas «este», «o sea»…)».
 * Lenovo 22:30Z (resp. 3): el código MARCA cada «este»/«o sea» con su segundo y el editor DECIDE; si la conserva, dice por qué.
 * Por el camino real del paso: `armarPedidoV` (el pedido al editor) → `procesarSalida` (esquema) → `procesarValorV` (lee la lista) → `verificar_cortes`.
 * US$ 0, sin red. Las palabras tienen la forma de la transcripción por palabra del oído (CC3).
 */
import { describe, expect, it } from 'vitest'
import { armarPedidoV, ejecutarCodigoV, procesarValorV } from '../orquestador-video'
import { procesarSalida } from '../salida'
import type { Estado, Paso, Plantilla } from '../tipos'
import { VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { ESQUEMA_MONTAJE, PASO_MONTAR, type MaterialDelClip, type TramoConTiempo } from '../video/montajista'
import { marcasLegibles, medirElHabla, MULETILLAS, PAUSA_LARGA_S, reglasDelEditorEncendidas, reglasQueNoSeCumplen } from '../video/reglas-del-editor'
import { crearMemoria } from './memoria'

/** «Hola, este, les cuento … o sea …» con una pausa de 1,2 s y otra de 0,8 s exactos (que NO pasa: la regla es «más de 0,8») */
const PALABRAS: TramoConTiempo[] = [
  { desde: 0.0, hasta: 0.4, texto: 'Hola,' },
  { desde: 0.5, hasta: 0.8, texto: 'este,' },
  { desde: 0.9, hasta: 1.2, texto: 'les' },
  { desde: 1.3, hasta: 1.7, texto: 'cuento' },
  { desde: 2.9, hasta: 3.3, texto: 'que' },
  { desde: 3.4, hasta: 3.6, texto: 'o' },
  { desde: 3.65, hasta: 3.9, texto: 'sea' },
  { desde: 4.7, hasta: 5.0, texto: 'ESTE' },
  { desde: 5.05, hasta: 5.6, texto: 'producto' },
]
const CLIP: MaterialDelClip = { video_id: 'toma', nombre: 'IMG_1.MOV', duracion_s: 20, tiene_audio: true, transcripcion: [{ desde: 0, hasta: 5.6, texto: 'Hola, este, les cuento que o sea este producto' }], palabras: PALABRAS, descripcion: [] }
const conLlave = (v: boolean): Plantilla => ({ ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video ?? {}), reglas_del_editor: v } } } as Plantilla)
const paso = (clave: string) => VIDEO_GRABADO_BORRADOR.pasos.find((p) => p.clave === clave)! as Paso
const tramo = (orden: number, desde: number, hasta: number, extra: Record<string, unknown> = {}) => ({ orden, video_id: 'toma', desde, hasta, para_que: 'x', ...extra })
const estado = (lista?: unknown, vueltas: Record<string, number> = {}): Estado => ({
  ultimo: 1, pasos_ejecutados: 6, gasto_usd: 0, vueltas, fichas: [],
  artefactos: {
    encargo: { version: 1, version_consumida: 0, datos: { brief: { texto: 'FILA', red: 'instagram', formato: 'reel' }, F: { fotos: [] } } },
    material_grabado: { version: 1, version_consumida: 0, datos: { clips: [{ video_id: 'toma', nombre: 'IMG_1.MOV', url: 'https://bucket.test/toma.mov', duracion_s: 20, tiene_audio: true }], faltantes: [], rango: { min: 1, max: 60 } } },
    transcripciones: { version: 1, version_consumida: 0, datos: { por_clip: { toma: { transcripcion: CLIP.transcripcion, palabras: PALABRAS } } } },
    ...(lista ? { lista_de_cortes: { version: 1, version_consumida: 0, datos: lista } } : {}),
  },
} as unknown as Estado)

describe('lo que mide el código', () => {
  it('🔴 la regla de Emilio, literal: pausas de MÁS de 0,8 s y la lista «este», «o sea»', () => {
    expect(PAUSA_LARGA_S).toBe(0.8)
    expect(MULETILLAS).toEqual(['este', 'o sea'])
  })
  it('🔴 pausas: 1,2 s cuenta, 0,8 s exactos no; muletillas de una y de dos palabras, sin mayúsculas ni signos, con su segundo', () => {
    const k = medirElHabla(PALABRAS)
    expect(k.pausas).toEqual([{ desde: 1.7, hasta: 2.9, dura: 1.2 }])
    expect(k.muletillas).toEqual([
      { texto: 'este', desde: 0.5, hasta: 0.8 },
      { texto: 'o sea', desde: 3.4, hasta: 3.9 },
      { texto: 'este', desde: 4.7, hasta: 5.0 },
    ])
    expect(medirElHabla(undefined)).toEqual({ pausas: [], muletillas: [] })
  })
  it('🔴 «o sea» pide las DOS palabras seguidas: una «o» sola («pan o torta») no es muletilla', () => {
    const k = medirElHabla([{ desde: 0, hasta: 0.3, texto: 'pan' }, { desde: 0.4, hasta: 0.5, texto: 'o' }, { desde: 0.6, hasta: 0.9, texto: 'torta' }])
    expect(k.muletillas).toEqual([])
  })
  it('🔴 lo que el tramo corta por la mitad no cuenta como «dentro» (una muletilla partida o una pausa en el borde se van con el corte)', () => {
    expect(reglasQueNoSeCumplen([tramo(1, 0.6, 1.7)], [CLIP])).toEqual([])
    expect(reglasQueNoSeCumplen([tramo(1, 1.3, 2.0)], [CLIP])).toEqual([])
  })
  it('🔴 lo que lee el editor: las palabras con su tiempo, las pausas medidas y las «posibles» muletillas (decide él)', () => {
    const t = marcasLegibles(CLIP)
    expect(t).toContain('- Palabras con su tiempo: Hola, (0–0,4) este, (0,5–0,8)')
    expect(t).toContain('- Pausas de más de 0,8 s (medidas): 1,7–2,9 s (1,2 s)')
    expect(t).toContain('- Posibles muletillas (medidas; decide tú si lo son): «este» en 0,5 s · «o sea» en 3,4 s · «este» en 4,7 s')
    expect(marcasLegibles({ ...CLIP, palabras: undefined })).toBe('')
  })
  it('🔴 dentro del tramo: solo lo que queda ENTERO adentro; lo conservado con motivo no vuelve (las pausas sí: la regla es el número)', () => {
    expect(reglasQueNoSeCumplen([tramo(1, 0.9, 1.7)], [CLIP])).toEqual([])
    expect(reglasQueNoSeCumplen([tramo(1, 0, 5.6)], [CLIP])).toEqual(['tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip), «este» en 0,5 s del clip, «o sea» en 3,4 s del clip, «este» en 4,7 s del clip'])
    const conMotivo = tramo(1, 2.9, 5.6, { conserva: [{ en_s: 4.75, motivo: '«este producto»: es demostrativo' }] })
    expect(reglasQueNoSeCumplen([conMotivo], [CLIP])).toEqual(['tramo 1 de la línea: conserva «o sea» en 3,4 s del clip'])
    const sinMotivo = tramo(1, 2.9, 5.6, { conserva: [{ en_s: 4.7, motivo: '' }] })
    expect(reglasQueNoSeCumplen([sinMotivo], [CLIP])[0]).toContain('«este» en 4,7 s')
    const lejos = tramo(1, 2.9, 5.6, { conserva: [{ en_s: 4.0, motivo: 'x' }] })
    expect(reglasQueNoSeCumplen([lejos], [CLIP])[0]).toContain('«este» en 4,7 s')
    const pausa = tramo(1, 1.3, 3.3, { conserva: [{ en_s: 1.7, motivo: 'pausa dramática' }] })
    expect(reglasQueNoSeCumplen([pausa], [CLIP])).toEqual(['tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip)'])
  })
})

describe('el pedido al editor (segmento por segmento)', () => {
  it('🔴 apagado: el pedido de siempre (sin palabras con tiempo ni la sección)', () => {
    expect(reglasDelEditorEncendidas(VIDEO_GRABADO_BORRADOR)).toBe(false)
    // 🟡 CC7 22-dic 23:14Z · solo `true` enciende: ni texto ni `1`
    const conValor = (v: unknown) => ({ ...VIDEO_GRABADO_BORRADOR, limites: { ...VIDEO_GRABADO_BORRADOR.limites, video: { ...(VIDEO_GRABADO_BORRADOR.limites.video as Record<string, unknown>), reglas_del_editor: v } } }) as unknown as Plantilla
    expect(reglasDelEditorEncendidas(conValor(true))).toBe(true)
    expect(reglasDelEditorEncendidas(conValor('true'))).toBe(false)
    expect(reglasDelEditorEncendidas(conValor(1))).toBe(false)
    const t = armarPedidoV(paso(PASO_MONTAR), estado(), undefined, VIDEO_GRABADO_BORRADOR as Plantilla)!
    expect(t.task).not.toContain('Palabras con su tiempo')
    expect(t.task).not.toContain('## Revisa segmento por segmento')
  })
  it('🔴 encendido: cada clip con sus palabras y lo medido, y la sección con el formato de `conserva`', () => {
    const t = armarPedidoV(paso(PASO_MONTAR), estado(), undefined, conLlave(true))!
    expect(t.task).toContain('- Pausas de más de 0,8 s (medidas): 1,7–2,9 s (1,2 s)')
    expect(t.task).toContain('## Revisa segmento por segmento (reglas con número)')
    expect(t.task).toContain('"conserva": [{"en_s": 5.1, "motivo": "…"}]')
    expect(t.task.indexOf('## El material')).toBeLessThan(t.task.indexOf('## Revisa segmento por segmento'))
  })
})

describe('la respuesta y verificar_cortes', () => {
  const lista = (linea: unknown[]) => JSON.stringify({ duracion_s: null, linea, encima: [], gancho: null, cierre: null, notas: [], faltantes: [] })
  const leer = (linea: unknown[]) => {
    const r = procesarSalida(lista(linea), ESQUEMA_MONTAJE, 1, 0)
    if (!r.ok) throw new Error(JSON.stringify(r))
    return procesarValorV(paso(PASO_MONTAR), r.valor, estado(), VIDEO_GRABADO_BORRADOR as Plantilla)!.res.artefacto as Record<string, unknown>
  }
  const verificar = async (l: unknown, pl: Plantilla, vueltas: Record<string, number> = {}) => {
    const enc = { id: 'enc-1', client_id: 'cli-1', familia: 'video_grabado', dry_run: false, estado_del_motor: estado(l, vueltas) }
    return (await ejecutarCodigoV(crearMemoria({}).P, enc as never, pl, paso('verificar_cortes'))).res
  }

  it('🔴 el esquema acepta `conserva` (con motivo) y la lectura lo guarda; sin motivo no cuenta', () => {
    expect(procesarSalida(lista([tramo(1, 0, 5.6, { conserva: [{ en_s: 4.7, motivo: '' }] })]), ESQUEMA_MONTAJE, 1, 0).ok).toBe(false)
    const l = leer([tramo(1, 0, 5.6, { conserva: [{ en_s: 4.7, motivo: 'demostrativo' }] }), tramo(2, 6, 8)])
    expect((l.linea as Array<{ conserva?: unknown }>).map((c) => c.conserva)).toEqual([[{ en_s: 4.7, motivo: 'demostrativo' }], undefined])
  })
  it('🔴 apagado: lo que quedó no frena ni avisa (como hoy)', async () => {
    const r = await verificar(leer([tramo(1, 0, 5.6)]), VIDEO_GRABADO_BORRADOR as Plantilla)
    expect(r.artefacto?.verificada).toBe(true)
    expect(JSON.stringify(r.fichas ?? [])).not.toContain('pausa de 1,2 s')
  })
  it('🔴 encendido, primera vez: lo que quedó VUELVE al editor (la vuelta que ya existe), con el tramo y el segundo', async () => {
    const r = await verificar(leer([tramo(1, 0, 5.6)]), conLlave(true))
    expect(r.artefacto?.verificada).toBe(false)
    expect(String(r.artefacto?.devolucion)).toContain('- tramo 1 de la línea: conserva una pausa de 1,2 s (1,7–2,9 s del clip)')
  })
  it('🔴 encendido, ya sin vuelta: queda de AVISO y la pieza sigue (no se frena por una muletilla)', async () => {
    const r = await verificar(leer([tramo(1, 0, 5.6)]), conLlave(true), { verificar_cortes: 1 })
    expect(r.artefacto?.verificada).toBe(true)
    expect((r.artefacto?.avisos as string[]).join(' ')).toContain('«o sea» en 3,4 s del clip')
  })
  it('🔴 encendido y limpio: pasa sin avisos de reglas', async () => {
    const r = await verificar(leer([tramo(1, 0.9, 1.7), tramo(2, 5.05, 5.6)]), conLlave(true))
    expect(r.artefacto?.verificada).toBe(true)
    expect((r.artefacto?.avisos as string[]).join(' ')).not.toContain('conserva')
  })
})
