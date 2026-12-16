/**
 * 16-dic · DECISIÓN de Emilio 18:06Z («el editor tiene que trabajar con los documentos que le entrega la mesa creativa») · CC1.
 * `video_grabado` lleva la MISMA mesa de `video_mesa` antes de `montar` (sin agentes nuevos), la mesa lee el material grabado y escribe un guion MONTABLE
 * (cada plano dice con qué parte del material se arma), el pie y las etiquetas; el editor monta según el guion. Sin red, sin base, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { FAMILIAS_MESA, esFamiliaMesa } from '../mesa/tipos'
import { materialGrabadoEnTexto } from '../mesa/orquestador'
import { armarTarea, convencionDelGuion, DIRIGIR_CON_MATERIAL_GRABADO, LINEA_DE_MATERIAL_DE_LA_HOJA, ROTULO_DEL_MATERIAL_GRABADO, TITULO_DEL_MATERIAL_GRABADO, type ContextoDeTurno, type ParametrosDelVideo } from '../mesa/pedidos'
import { parametrosDelVideo } from '../video/propuestas'
import { traducirGuion } from '../video/guion'
import { armarPedidoV, rangoDelGrabado } from '../orquestador-video'
import { PASO_MONTAR } from '../video/montajista'
import { TOPE_DEL_GRABADO_CON_MESA_USD, VIDEO_GRABADO_BORRADOR } from '../plantillas/video-grabado'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { aplicarTopesPorDuracion, coberturaDelTope, guardaLoQueSigue } from '../topes-por-duracion'
import type { Estado } from '../tipos'

const pl = VIDEO_GRABADO_BORRADOR
const paso = (clave: string) => pl.pasos.find((p) => p.clave === clave)!
const idx = (clave: string) => pl.pasos.findIndex((p) => p.clave === clave)

describe('la familia entra a la MISMA mesa (sin agentes nuevos)', () => {
  it('🔴 video_grabado es de la mesa, con tipo `video` (el mismo directorio que `video_mesa`)', () => {
    expect(esFamiliaMesa('video_grabado')).toBe(true)
    expect(FAMILIAS_MESA.video_grabado).toBe('video')
    expect(FAMILIAS_MESA.video_mesa).toBe('video')
  })
  it('🔴 la plantilla pide montar con material grabado; `video_mesa` no', () => {
    expect(parametrosDelVideo(pl).material_grabado).toBe(true)
    expect(parametrosDelVideo(VIDEO_MESA).material_grabado).toBeUndefined()
    expect(parametrosDelVideo({ limites: { ...pl.limites, video: { ...(pl.limites.video as object), material_grabado: 'sí' } } }).material_grabado).toBeUndefined()
  })
})

describe('la plantilla: material → mesa → editor según el guion', () => {
  it('🔴 UNA mesa, después del material y antes de montar; lee el encargo y los 3 artefactos del material', () => {
    expect(pl.pasos.filter((p) => p.funcion === 'mesa')).toHaveLength(1)
    expect(idx('descripciones')).toBeLessThan(idx('mesa'))
    expect(idx('mesa')).toBe(idx(PASO_MONTAR) - 1)
    expect(paso('mesa')).toMatchObject({ tipo: 'codigo', quien: 'sala', condicion: { tipo: 'siempre' }, salida_artefacto: 'mesa', tope_usd: 0 })
    expect(paso('mesa').entrada).toEqual(['encargo', 'material_grabado', 'transcripciones', 'descripciones'])
  })
  it('🔴 el editor recibe el guion; cuadros y mirada salen del guion; chequeos y entrega llevan el pie de la mesa', () => {
    expect(paso(PASO_MONTAR).entrada).toContain('guion')
    expect(paso('cuadros_video').entrada).toEqual(['video', 'guion'])
    expect(paso('mirar_video').entrada).toEqual(['cuadros_video', 'guion'])
    expect(paso('chequeos').entrada).toContain('copy_video')
    expect(paso('entrega').entrada).toEqual(expect.arrayContaining(['copy_video', 'video', 'chequeos', 'guion']))
    // si la mirada no coincide, vuelve al EDITOR (monta otra vez según el guion), no a la mesa
    expect(paso('mirar_video').vuelve_a?.paso).toBe(PASO_MONTAR)
  })
  it('🔴 los límites de una mesa: `mesa`, margen de turnos y el techo del encargo; carga sin errores y el techo cubre el peor caso', () => {
    expect(pl.limites.mesa).toBe(true)
    expect(pl.limites.margen).toBe(50)
    expect(pl.limites.tope_encargo_usd).toBe(TOPE_DEL_GRABADO_CON_MESA_USD)
    expect(guardaLoQueSigue(pl)).toBe(true)
    const cargada = aplicarTopesPorDuracion(pl)
    expect(cargada.errores).toEqual([])
    const c = coberturaDelTope(cargada.plantilla, cargada.plantilla.limites.tope_encargo_usd)
    expect(c.cubre, c.detalle).toBe(true)
  })
  it('🔴 indicaciones: el editor sigue el guion (no juzga el concepto ni el gancho); la mirada mide contra el guion', () => {
    const editor = JSON.stringify(pl.indicaciones['video-editor'])
    expect(editor).toContain('sigues el guion de la mesa creativa')
    expect(editor).toContain('faltantes con su número')
    expect(editor).not.toContain('qué orden, qué gancho')
    expect(JSON.stringify(pl.indicaciones.marketing_video_optimization_specialist)).toContain('lo que pide el guion de la mesa')
  })
})

const VIDEO_GRABADO_P: ParametrosDelVideo = { segundos_min: 30, segundos_max: 45, propuestas: 1, material_grabado: true }
const VIDEO_GENERADO_P: ParametrosDelVideo = { segundos_min: 8, segundos_max: 15, propuestas: 1 }
const MATERIAL_TXT = '### v1 · «toma 1» · 40 s · con audio\n- Se dice (por frase):\n  - 2–6.5 s: Ya llegó a la ciudad.'
const C = (video: ParametrosDelVideo, material?: string): ContextoDeTurno => ({ cliente_nombre: 'Cliente', tipo: 'video', brief_id: 'B1', brief_texto: 'brief', manual_texto: 'manual', plan_texto: 'plan', fotos: [], tope_usd: 12, gasto_usd: 0, video, ...(material ? { material_grabado_texto: material } : {}) })
const est = { directorio_congelado: [], tipo: 'video' } as never

describe('la mesa con material grabado: lo lee y escribe un guion montable', () => {
  it('🔴 cada turno lleva el material rotulado como DATO y la regla 3 de montar (no la de filmar)', () => {
    for (const tipo of ['dirigir', 'aportar', 'integrar', 'criticar'] as const) {
      const t = armarTarea({ tipo, agente: 'x', tarjeta: undefined, est, libro: [], c: C(VIDEO_GRABADO_P, MATERIAL_TXT) })
      expect(t, tipo).toContain(TITULO_DEL_MATERIAL_GRABADO)
      expect(t, tipo).toContain(ROTULO_DEL_MATERIAL_GRABADO)
      expect(t, tipo).toContain('Ya llegó a la ciudad.')
      expect(t, tipo).toContain('El guion se monta con el material grabado del cliente, no se filma ni se genera')
      expect(t, tipo).not.toContain('El guion debe poder filmarse por un modelo de video')
    }
  })
  it('🔴 la dirección abre leyendo el material; las demás no repiten esa línea', () => {
    expect(armarTarea({ tipo: 'dirigir', agente: 'x', tarjeta: undefined, est, libro: [], c: C(VIDEO_GRABADO_P, MATERIAL_TXT) })).toContain(DIRIGIR_CON_MATERIAL_GRABADO)
    expect(armarTarea({ tipo: 'aportar', agente: 'x', tarjeta: undefined, est, libro: [], c: C(VIDEO_GRABADO_P, MATERIAL_TXT) })).not.toContain(DIRIGIR_CON_MATERIAL_GRABADO)
  })
  it('🔴 la hoja pide «Material:» en cada plano y se escribe para que el editor la monte', () => {
    const h = convencionDelGuion(VIDEO_GRABADO_P)
    expect(h).toContain(LINEA_DE_MATERIAL_DE_LA_HOJA)
    expect(h).toContain('para que el editor de video lo monte tal cual con el material grabado')
    expect(h).not.toContain('lo filme tal cual')
  })
  it('🔴 CONTROL · `video_mesa` (generado) queda EXACTAMENTE como antes: sin material, sin «Material:», con la regla de filmar', () => {
    const t = armarTarea({ tipo: 'dirigir', agente: 'x', tarjeta: undefined, est, libro: [], c: C(VIDEO_GENERADO_P) })
    expect(t).toContain('El guion debe poder filmarse por un modelo de video')
    expect(t).not.toContain(TITULO_DEL_MATERIAL_GRABADO)
    expect(t).not.toContain(DIRIGIR_CON_MATERIAL_GRABADO)
    const h = convencionDelGuion(VIDEO_GENERADO_P)
    expect(h).not.toContain(LINEA_DE_MATERIAL_DE_LA_HOJA)
    expect(h).toContain('lo filme tal cual')
  })
  it('🔴 sin texto de material la sección no aparece aunque la plantilla sea de grabado (nunca un material vacío inventado)', () => {
    const t = armarTarea({ tipo: 'aportar', agente: 'x', tarjeta: undefined, est, libro: [], c: C(VIDEO_GRABADO_P) })
    expect(t).not.toContain(TITULO_DEL_MATERIAL_GRABADO)
  })
  it('🔴 el traductor lee una hoja con «Material:» en cada plano igual que sin ella (los planos, sus tiempos y lo que se ve)', () => {
    const plano = (n: number, t: string, ve: string, mat: boolean) => [`## Plano ${n} · ${t}`, 'Rol: informar', `Dice: ${ve}`, `Se ve: ${ve}`, ...(mat ? [`Material: v1 ${n * 2}–${n * 2 + 4} s`] : []), 'Producto: no']
    const hoja = (mat: boolean) => [...plano(1, '0–10 s', 'la puerta', mat), ...plano(2, '10–20 s', 'el plato', mat), ...plano(3, '20–32 s', 'la mesa', mat), '## Pie', 'Ven hoy.', '## Etiquetas', '#uno #dos'].join('\n')
    const con = traducirGuion(hoja(true), { segundosMin: 30, segundosMax: 45 })
    const sin = traducirGuion(hoja(false), { segundosMin: 30, segundosMax: 45 })
    expect(con.ok).toBe(true)
    expect(con.planos.map((p) => [p.desde, p.hasta])).toEqual(sin.planos.map((p) => [p.desde, p.hasta]))
    expect(con.planos.map((p) => p.se_ve)).toEqual(['la puerta', 'el plato', 'la mesa'])
    expect(con.pie_de_foto).toBe(sin.pie_de_foto)
    expect(con.hashtags).toEqual(sin.hashtags)
  })
})

// el mismo material del encargo que lee el editor (fixtures de `montajista-cableado`)
const CLIPS = [
  { video_id: 'v1', nombre: 'toma 1', url: 'https://x.invalid/v1.mov', duracion_s: 40, tiene_audio: true, huella_del_original: 'a'.repeat(64) },
  { video_id: 'v2', nombre: 'plato', url: 'https://x.invalid/v2.mov', duracion_s: 9, tiene_audio: false, huella_del_original: 'b'.repeat(64) },
]
const TRANS = { v1: { version: 'transcripcion.v1', transcripcion: [{ desde: 2, hasta: 6.5, texto: 'Ya llegó a la ciudad.' }], palabras: [], texto_oido: 'Ya llegó a la ciudad.' } }
const DESC = { v2: { version: 'descripcion.v1', descripcion: [{ desde: 0, hasta: 9, texto: 'plato servido' }], resumen: 'el plato', etiquetas: ['plato'], calidad: [] } }
const brief = { id: 'F1-S1-ig-r1', red: 'Instagram', formato: 'reel', prohibido: [], aprueba: '', texto: 'Contar que ya hay entrega a domicilio.' }
const estado = (extra: Record<string, unknown> = {}): Estado => ({
  artefactos: { encargo: { version: 1, datos: { brief, proporcion: '9:16', F: { fotos: [] }, familia: 'video', plataforma: 'instagram-reel', elementos: [], formato_video: 'reel' } }, ...extra },
  gasto_usd: 0, pasos_ejecutados: 5, fichas: [], vueltas: {}, ultimo: -1,
}) as unknown as Estado
const conMaterial = (extra: Record<string, unknown> = {}) => estado({
  material_grabado: { version: 1, datos: { clips: CLIPS, faltantes: ['el clip v9 no trae dirección: no entra al montaje'], rango: rangoDelGrabado(pl) } },
  transcripciones: { version: 1, datos: { por_clip: TRANS, sin_transcribir: [] } },
  descripciones: { version: 1, datos: { por_clip: DESC, sin_describir: [] } },
  ...extra,
})

describe('lo que la mesa lee del encargo es lo MISMO que verá el editor', () => {
  it('🔴 cada clip con lo que se dice (con tiempos) y lo que se ve; lo que no entró, nombrado', () => {
    const t = materialGrabadoEnTexto(conMaterial())
    expect(t).toContain('### v1 · «toma 1» · 40 s · con audio')
    expect(t).toContain('2–6.5 s: Ya llegó a la ciudad.')
    expect(t).toContain('### v2 · «plato» · 9 s · SIN audio')
    expect(t).toContain('0–9 s: plato servido')
    expect(t).toContain('- el clip v9 no trae dirección: no entra al montaje')
  })
  it('🔴 sin material: un aviso, nunca tomas inventadas', () => {
    expect(materialGrabadoEnTexto(estado())).toBe('(el encargo no trae tomas legibles: no hay material para montar)')
  })
})

describe('el editor monta según el guion de la mesa', () => {
  it('🔴 con guion: el pedido lleva el guion y la orden de montarlo plano por plano', () => {
    const r = armarPedidoV(paso(PASO_MONTAR), conMaterial({ guion: { version: 1, datos: { texto: '## Plano 1 · 0–10 s\nMaterial: v1 2–6.5 s', planos: [] } } }))!
    expect(r.task).toContain('## El guion de la mesa creativa (monta según esto)\n## Plano 1 · 0–10 s\nMaterial: v1 2–6.5 s')
    expect(r.task).toContain('Monta el guion de la mesa, plano por plano')
  })
  it('🔴 sin guion (o con texto vacío): el pedido de antes', () => {
    for (const e of [conMaterial(), conMaterial({ guion: { version: 1, datos: { texto: '   ' } } })]) {
      const r = armarPedidoV(paso(PASO_MONTAR), e)!
      expect(r.task).not.toContain('El guion de la mesa')
      expect(r.task).toContain('Arma el montaje: elige las mejores frases')
    }
  })
})
