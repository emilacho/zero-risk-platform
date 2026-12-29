/**
 * 21-dic · Sprint IMPLEMENTAR · M15 · la guía de estilo de la campaña la heredan TODAS las piezas (Emilio 21:37Z: «posts, carruseles y videos, no solo video»).
 * Antes solo la leía la mesa de video (`videoConLaGuia`). Ahora, con el interruptor `limites.guia_de_la_campana` (solo `true` exacto), el post y el carrusel:
 *  · congelan la guía al abrir la mesa (`est.guia_de_la_campana`);
 *  · la dirección la recibe al integrar: la hereda, no la elige;
 *  · el CÓDIGO cierra cada pedido de imagen con el bloque fijo (paleta, lente, textura), idéntico en todas las piezas.
 * Apagado, sin guía o en otro tipo de pieza: como hoy. Por la puerta y la mesa reales, en memoria y en seco. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { abrirEncargo, recibirResultado } from '../orquestador'
import { guiaDeLaPiezaDeImagen } from '../mesa/orquestador'
import { reglaDeLaGuiaEnImagen } from '../mesa/pedidos'
import { CARRUSEL_MESA, POST_MESA } from '../plantillas/mesa'
import { CARRUSEL_IG_CON_JEFATURA, POST_IMG_CON_JEFATURA } from '../plantillas/con-jefatura'
import { POST_MESA_CON_PROPUESTAS } from '../plantillas/imagen-propuestas'
import { ARTEFACTO_PROPUESTAS_IMAGEN } from '../mesa/propuestas-imagen'
import { bloqueFijoDeLaGuia, conLaGuiaDeLaCampana, guiaEnImagenEncendida, type GuiaDeLaCampana } from '../video/estilos'
import { datos } from '../ayudas'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Encargo } from '../puertos'
import type { Plantilla } from '../tipos'
import type { Tarjeta } from '../mesa/tipos'
import { CLIENTE, PARTE, PARTE_REAL, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'

const GUIA: GuiaDeLaCampana = { estilo: 'foto_natural', paleta: 'ocres y crema', lente: '50 mm a la altura de la mesa', textura: 'grano fino, madera sin barniz', ritmo: 'cortes de 2 s' }
const BLOQUE = 'Fixed for every piece of this campaign (keep it identical): palette: ocres y crema; lens: 50 mm a la altura de la mesa; texture: grano fino, madera sin barniz.'

describe('M15 · el bloque fijo de la guía en el pedido de imagen', () => {
  it('🔴 paleta, lente y textura, en ese orden; el ritmo (del video) y la clave del catálogo no van', () => {
    expect(bloqueFijoDeLaGuia(GUIA)).toBe(BLOQUE)
  })
  it('🔴 un estilo dicho con palabras sí va (es lo único que la imagen puede leer de él)', () => {
    expect(bloqueFijoDeLaGuia({ estilo_texto: 'fotografía documental cálida', paleta: 'ocres' })).toBe('Fixed for every piece of this campaign (keep it identical): style: fotografía documental cálida; palette: ocres.')
  })
  it('🔴 sin nada para la imagen (solo ritmo o solo la clave), sin bloque y el pedido queda igual', () => {
    expect(bloqueFijoDeLaGuia({ ritmo: 'rápido', estilo: 'cine' })).toBe('')
    expect(conLaGuiaDeLaCampana('a plate', { ritmo: 'rápido' })).toBe('a plate')
    expect(conLaGuiaDeLaCampana('a plate', null)).toBe('a plate')
  })
  it('🔴 el bloque va al final, separado, y una sola vez', () => {
    const una = conLaGuiaDeLaCampana('a plate of food  ', GUIA)
    expect(una).toBe(`a plate of food\n\n${BLOQUE}`)
    expect(conLaGuiaDeLaCampana(una, GUIA)).toBe(una)
  })
  it('🔴 el interruptor vale solo con `true` exacto', () => {
    expect(guiaEnImagenEncendida({ guia_de_la_campana: true })).toBe(true)
    for (const v of ['true', 1, 'sí', {}, null, undefined, false]) expect(guiaEnImagenEncendida({ guia_de_la_campana: v }), String(v)).toBe(false)
    expect(guiaEnImagenEncendida(null)).toBe(false)
  })
  it('🔴 la regla para la dirección nombra la guía entera (con la clave del estilo) y dice que se hereda', () => {
    const r = reglaDeLaGuiaEnImagen(GUIA)
    expect(r).toContain('estilo: foto_natural · paleta: ocres y crema · lente: 50 mm a la altura de la mesa · textura: grano fino, madera sin barniz')
    expect(r).toContain('La heredas, no la eliges')
    expect(r).not.toContain('ritmo')
  })
  it('🔴 la regla para la dirección nombra el estilo dicho con palabras cuando la gran idea no eligió del catálogo (y la clave gana si están las dos)', () => {
    const r = reglaDeLaGuiaEnImagen({ estilo_texto: 'fotografía documental cálida', paleta: 'ocres y crema' })
    expect(r).toContain('estilo: fotografía documental cálida · paleta: ocres y crema')
    expect(r).toContain('La heredas, no la eliges')
    const ambas = reglaDeLaGuiaEnImagen({ estilo: 'foto_natural', estilo_texto: 'fotografía documental cálida', paleta: 'ocres y crema' })
    expect(ambas).toContain('estilo: foto_natural · paleta: ocres y crema')
    expect(ambas).not.toContain('documental')
  })
})

// el parte de siempre, con la guía de la campaña en LO DECIDIDO del brief de la foto (como la deja la hoja: «FIJO · parte: qué · PORQUÉ: …»)
const LO_DECIDIDO = ['FIJO · estilo: foto_natural · PORQUÉ: lo real del barrio', 'FIJO · paleta: ocres y crema · PORQUÉ: madera y pan', 'FIJO · lente: 50 mm a la altura de la mesa · PORQUÉ: lo decidió la gran idea', 'FIJO · textura: grano fino, madera sin barniz · PORQUÉ: nada de estudio', 'FIJO · ritmo: cortes de 2 s · PORQUÉ: el paso de la gente']
const ANCLA = /### BRF-0003 · Instagram · imagen\r?\n/g
const PARTE_CON_GUIA = (() => {
  if ((PARTE_REAL.match(ANCLA) ?? []).length !== 1) throw new Error('el parte de prueba cambió: no encuentro BRF-0003')
  return PARTE_REAL.replace(ANCLA, (a) => `${a}- LO DECIDIDO:\n${LO_DECIDIDO.map((l) => `  - ${l}`).join('\n')}\n`)
})()

const tarjeta = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, activo: true, version: 1 })
const DIRECTORIO: Tarjeta[] = [
  tarjeta('creative-director-mesa', 'direccion', ['carrusel', 'kit', 'post']),
  tarjeta('design-image-prompt-engineer', 'miembro', ['carrusel:redacta_prompts', 'kit:redacta_prompts', 'post:redacta_prompts']),
  tarjeta('content-creator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('marketing_instagram_curator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('portero', 'portero', []),
]
const PIEZA = (citas: string) => ['## Objetivo', 'Que vengan a probar el ceviche · Escríbenos', '## Concepto', 'El ceviche recién servido', '## Pieza', 'Título: El ceviche de hoy', 'Qué se ve: el ceviche sobre la mesa de madera, luz de la mañana', 'Imagen: generar: el ceviche servido sobre madera', '## Pie', 'Hoy te esperamos con el ceviche.', '## Etiquetas', '#ceviche', '## Citas', citas].join('\n')
const PROMPT_DEL_INGENIERO = 'a freshly served ceviche on a wooden table, soft morning side light, close-up'

// con 2 propuestas (`POST_MESA_CON_PROPUESTAS`): cada propuesta se traduce aparte (`mesa/orquestador.ts`, la rama de propuestas) y deja SUS pedidos
const PROPUESTA = (n: number, nombre: string) => [`# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre}`, 'Red: instagram · Objetivo: que vengan a probar el ceviche', 'Por qué: el plato se vende solo', ...PIEZA('').split('\n## Citas')[0].split('\n')].join('\n')
const PROPUESTAS = (citas: string) => [PROPUESTA(1, 'La mesa'), PROPUESTA(2, 'La ventana'), '# Citas', citas].join('\n')
const INGENIERO_DE_PROPUESTAS = `P1-pieza: ${PROMPT_DEL_INGENIERO}\nP2-pieza: ${PROMPT_DEL_INGENIERO}, by the window`

async function correr(o: { interruptor?: unknown; conGuia: boolean; propuestas?: boolean }) {
  const M = crearMemoria({ plantilla: POST_IMG_CON_JEFATURA, config: { familias_activas: ['post_img', 'post_mesa'] }, parte: o.conGuia ? PARTE_CON_GUIA : PARTE_REAL })
  const mesa = JSON.parse(JSON.stringify(o.propuestas ? POST_MESA_CON_PROPUESTAS : POST_MESA)) as Plantilla
  if (o.interruptor !== undefined) (mesa.limites as unknown as Record<string, unknown>).guia_de_la_campana = o.interruptor
  const plantillas: Record<string, { plantilla: Plantilla; activo: boolean }> = { post_img: { plantilla: JSON.parse(JSON.stringify(POST_IMG_CON_JEFATURA)), activo: true }, post_mesa: { plantilla: mesa, activo: true } }
  M.P.almacen.leerPlantilla = async (f) => plantillas[f] ?? null
  const MS = crearMesaEnMemoria(DIRECTORIO)
  M.P.mesa = { ...MS }
  let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(r.cuerpo.encargo_id)
  const tareas: Record<string, string> = {}
  for (let i = 0; i < 20 && r.cuerpo.accion === 'esperar'; i++) {
    const t = r.cuerpo.turno as { n: number; paso: string; agente: string; pedido?: { task?: string } }
    if (!t.paso.startsWith('mesa:')) break
    const tipo = t.paso.split(':')[1]
    tareas[tipo] = String(t.pedido?.task ?? '')
    let texto = `(${t.agente}) aporte breve`
    const citas = MS.filas.filter((f) => f.encargo_id === id && f.tipo === 'aporta').map((f) => `A${f.n} usé: la luz de la mañana sobre la madera`).join('\n')
    if (tipo === 'integrar') texto = o.propuestas ? PROPUESTAS(citas) : PIEZA(citas)
    if (tipo === 'redactar_prompts') texto = o.propuestas ? INGENIERO_DE_PROPUESTAS : `pieza: ${PROMPT_DEL_INGENIERO}`
    r = await recibirResultado(M.P, id, t.n, { texto, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
  }
  const enc = M.encargos.get(id)!
  const prompt = (datos(enc.estado_del_motor, 'prompts_validos')?.prompts as Array<{ prompt: string }> | undefined)?.[0]?.prompt
  const est = (enc.estado_del_motor as unknown as { mesa?: { guia_de_la_campana?: GuiaDeLaCampana } }).mesa
  const props = (datos(enc.estado_del_motor, ARTEFACTO_PROPUESTAS_IMAGEN)?.propuestas as Array<{ id: string; artefactos?: { prompts_validos?: { por_ref?: Record<string, { prompts: Array<{ prompt: string }> }> } } }> | undefined) ?? []
  const promptsDeLasPropuestas = props.map((p) => p.artefactos?.prompts_validos?.por_ref?.pieza?.prompts[0]?.prompt)
  return { tareas, prompt, est, familia: enc.familia, imagenes: M.llamadas.imagen, promptsDeLasPropuestas }
}

describe('M15 · un post con 2 propuestas (la otra rama del cierre de la mesa)', () => {
  it('🔴 encendido y con guía: cada propuesta lleva su pedido de hoy + el mismo bloque fijo', async () => {
    const h = await correr({ conGuia: false, propuestas: true })
    const x = await correr({ interruptor: true, conGuia: true, propuestas: true })
    expect(h.promptsDeLasPropuestas).toHaveLength(2)
    expect(h.promptsDeLasPropuestas[0]).toContain(PROMPT_DEL_INGENIERO)
    expect(h.promptsDeLasPropuestas[1]).toContain('by the window')
    expect(x.tareas.integrar).toContain(reglaDeLaGuiaEnImagen(GUIA))
    expect(x.promptsDeLasPropuestas).toEqual(h.promptsDeLasPropuestas.map((p) => `${p}\n\n${BLOQUE}`))
  })
  it('🔴 apagado, con la misma guía: las propuestas quedan como hoy', async () => {
    const h = await correr({ conGuia: false, propuestas: true })
    const x = await correr({ conGuia: true, propuestas: true })
    expect(x.promptsDeLasPropuestas).toEqual(h.promptsDeLasPropuestas)
    expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
  })
})

describe('M15 · un post por la puerta y la mesa reales (en seco)', () => {
  // el pedido de hoy (apagado y sin guía) es la base: lo que deja el ingeniero, tal cual llega al generador
  const hoy = () => correr({ conGuia: false })
  it('🔴 encendido y con guía: la dirección la recibe al integrar y el generador recibe el pedido de hoy + el bloque fijo', async () => {
    const h = await hoy()
    const x = await correr({ interruptor: true, conGuia: true })
    expect(x.familia).toBe('post_mesa')
    expect(x.tareas.integrar).toContain(reglaDeLaGuiaEnImagen(GUIA))
    expect(h.prompt).toContain(PROMPT_DEL_INGENIERO)
    expect(x.prompt).toBe(`${h.prompt}\n\n${BLOQUE}`)
    expect(x.imagenes).toBe(1)
  })
  it('🔴 apagado (sin dato), con la misma guía en el brief: la tarea y el pedido de imagen son los de hoy', async () => {
    const h = await hoy()
    const x = await correr({ conGuia: true })
    expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect(h.prompt).toContain(PROMPT_DEL_INGENIERO)
    expect(x.prompt).toBe(h.prompt)
  })
  it('🔴 un interruptor que solo «parece» encendido («true» en texto) no enciende', async () => {
    const h = await hoy()
    const x = await correr({ interruptor: 'true', conGuia: true })
    expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect(x.prompt).toBe(h.prompt)
  })
  it('🔴 encendido y sin guía en el brief (una gran idea vieja): como hoy', async () => {
    const h = await hoy()
    const x = await correr({ interruptor: true, conGuia: false })
    expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect(x.prompt).toBe(h.prompt)
  })
})

// 29-dic · vara de 3 eslabones (Emilio 07:23): el CAMINO del carrusel, de punta a punta, como el del post. Entra por la puerta de la cadena (`carrusel_ig_v1` →
// `carrusel_mesa`), la dirección integra dos láminas, el ingeniero deja un pedido por lámina y el generador recibe los dos. Las refs salen de los títulos («hook», «cierre»).
const BRIEF_CARRUSEL = (conGuia: boolean) => [
  '### BRF-0100 · Instagram · carrusel',
  '- QUÉ ES: Carrusel de 2 láminas sobre el ceviche',
  '- PROTAGONISTA: El ceviche. UNO.',
  '- MENSAJE (uno): Ven a probarlo.',
  '- LÍMITES: 4:5.',
  '- LLAMADO A LA ACCIÓN: Escríbenos',
  '- APRUEBA Y PARA CUÁNDO: Antes del 14 de octubre de 2026.',
  ...(conGuia ? ['- LO DECIDIDO:', ...LO_DECIDIDO.map((l) => `  - ${l}`)] : []),
].join('\n')
const PARTE_CARRUSEL = (conGuia: boolean) => `# PARTE DE TRABAJO\nPlan de origen: 29d6daeb-a95a-4328-9c10-cf3cddc236f7 · Manual: versión 1\n\n## Entregables\n\n${BRIEF_CARRUSEL(conGuia)}\n\n### BRF-9999 · Instagram · imagen\n- QUÉ ES: otro\n`
const CARRUSEL = (citas: string) => ['## Objetivo', 'Que vengan a probar el ceviche · Escríbenos', '## Lámina 1 · Hook', 'Título: El ceviche de hoy', 'Texto: recién servido', 'Qué se ve: el ceviche sobre la mesa de madera', 'Imagen: generar: el ceviche servido sobre madera', '## Lámina 2 · Cierre', 'Título: Escríbenos', 'Qué se ve: la mesa servida desde arriba', 'Imagen: generar: la mesa servida vista desde arriba', '## Pie', 'Hoy te espera el ceviche', '## Citas', citas].join('\n')
// el ingeniero escribe una sección `## <ref>` por imagen (`mesa/prompts.ts`, `leerPromptsDelIngeniero`)
const INGENIERO_DEL_CARRUSEL = `## hook\n${PROMPT_DEL_INGENIERO}\n\n## cierre\nthe served table seen from above, soft morning light`

async function correrCarrusel(o: { interruptor?: unknown; conGuia: boolean }) {
  const M = crearMemoria({ plantilla: CARRUSEL_IG_CON_JEFATURA, config: { familias_activas: ['carrusel_ig_v1', 'carrusel_mesa'] }, parte: PARTE_CARRUSEL(o.conGuia) })
  const mesa = JSON.parse(JSON.stringify(CARRUSEL_MESA)) as Plantilla
  if (o.interruptor !== undefined) (mesa.limites as unknown as Record<string, unknown>).guia_de_la_campana = o.interruptor
  const plantillas: Record<string, { plantilla: Plantilla; activo: boolean }> = { carrusel_ig_v1: { plantilla: JSON.parse(JSON.stringify(CARRUSEL_IG_CON_JEFATURA)), activo: true }, carrusel_mesa: { plantilla: mesa, activo: true } }
  M.P.almacen.leerPlantilla = async (f) => plantillas[f] ?? null
  const MS = crearMesaEnMemoria(DIRECTORIO)
  M.P.mesa = { ...MS }
  let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_ig_v1' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(r.cuerpo.encargo_id)
  const tareas: Record<string, string> = {}
  for (let i = 0; i < 20 && r.cuerpo.accion === 'esperar'; i++) {
    const t = r.cuerpo.turno as { n: number; paso: string; agente: string; pedido?: { task?: string } }
    if (!t.paso.startsWith('mesa:')) break
    const tipo = t.paso.split(':')[1]
    tareas[tipo] = String(t.pedido?.task ?? '')
    let texto = `(${t.agente}) aporte breve`
    const citas = MS.filas.filter((f) => f.encargo_id === id && f.tipo === 'aporta').map((f) => `A${f.n} usé: la luz de la mañana sobre la madera`).join('\n')
    if (tipo === 'integrar') texto = CARRUSEL(citas)
    if (tipo === 'redactar_prompts') texto = INGENIERO_DEL_CARRUSEL
    r = await recibirResultado(M.P, id, t.n, { texto, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
  }
  const enc = M.encargos.get(id)!
  const porRef = (datos(enc.estado_del_motor, 'prompts_validos')?.por_ref ?? {}) as Record<string, { prompts: Array<{ prompt: string }> }>
  const prompts = Object.fromEntries(Object.entries(porRef).map(([ref, v]) => [ref, v.prompts[0]?.prompt]))
  return { tareas, prompts, familia: enc.familia, imagenes: M.llamadas.imagen }
}

describe('M15 · un carrusel por la puerta y la mesa reales (en seco)', () => {
  it('🔴 encendido y con guía: la dirección la recibe al integrar y CADA lámina llega al generador con su pedido de hoy + el mismo bloque fijo', async () => {
    const h = await correrCarrusel({ conGuia: false })
    const x = await correrCarrusel({ interruptor: true, conGuia: true })
    expect(x.familia).toBe('carrusel_mesa')
    expect(Object.keys(h.prompts).sort()).toEqual(['cierre', 'hook'])
    expect(h.prompts.hook).toContain(PROMPT_DEL_INGENIERO)
    expect(h.prompts.cierre).toContain('the served table seen from above')
    expect(x.tareas.integrar).toContain(reglaDeLaGuiaEnImagen(GUIA))
    expect(x.prompts).toEqual({ hook: `${h.prompts.hook}\n\n${BLOQUE}`, cierre: `${h.prompts.cierre}\n\n${BLOQUE}` })
    expect(x.imagenes).toBe(2)
  })
  it('🔴 apagado, con la misma guía en el brief: la tarea y los pedidos de cada lámina son los de hoy', async () => {
    const h = await correrCarrusel({ conGuia: false })
    const x = await correrCarrusel({ conGuia: true })
    expect(x.tareas.integrar).not.toContain('GUÍA DE ESTILO DE LA CAMPAÑA')
    expect(x.prompts).toEqual(h.prompts)
  })
})

describe('M15 · quién la hereda al abrir la mesa', () => {
  const pl = (on: unknown) => ({ ...POST_MESA, limites: { ...POST_MESA.limites, guia_de_la_campana: on } }) as unknown as Plantilla
  const enc = (lo_decidido: string[]) => ({ estado_del_motor: { artefactos: { encargo: { datos: { brief: { lo_decidido } } } } } }) as unknown as Pick<Encargo, 'estado_del_motor'>
  it('🔴 post y carrusel la congelan (sin el ritmo afuera: la guía entera viaja, la imagen elige qué usar)', () => {
    for (const tipo of ['post', 'carrusel']) expect(guiaDeLaPiezaDeImagen(pl(true), enc(LO_DECIDIDO), tipo), tipo).toEqual({ guia_de_la_campana: GUIA })
  })
  it('🔴 el kit no (Emilio nombró posts, carruseles y videos); el video tiene su camino propio', () => {
    for (const tipo of ['kit', 'video', 'brief', 'concepto']) expect(guiaDeLaPiezaDeImagen(pl(true), enc(LO_DECIDIDO), tipo), tipo).toEqual({})
  })
  it('🔴 apagado, o encendido sin guía: nada', () => {
    expect(guiaDeLaPiezaDeImagen(pl(false), enc(LO_DECIDIDO), 'post')).toEqual({})
    expect(guiaDeLaPiezaDeImagen(pl(true), enc([]), 'carrusel')).toEqual({})
  })
})
