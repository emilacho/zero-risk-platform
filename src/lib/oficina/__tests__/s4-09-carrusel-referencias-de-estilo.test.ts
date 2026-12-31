/**
 * 22-dic · Sprint 4 · S4-09 en el carrusel (CC1 · Lenovo 21:47Z: «las referencias de estilo (2–5) también como base de las láminas de carruseles
 * ilustrados/animados, con `conReferenciasDeEstilo`, detrás de su interruptor»).
 *  · el interruptor es el mismo del video: `limites.imagen_clave.referencias_de_estilo` (apagado = el carrusel de siempre, ni una letra distinta);
 *  · encendido, la hoja del carrusel pide «## Estilo» (clave del catálogo + `Referencias de estilo:`), el traductor la lee y el estilo viaja con los prompts;
 *  · en el paso de imagen, las referencias válidas van DETRÁS de la foto de cada lámina, con la regla de la pieza (solo ilustrado, 2 a 5 fotos propias, avisos como fichas).
 * US$ 0: todo en seco, en memoria.
 */
import { describe, expect, it } from 'vitest'
import { abrirEncargo } from '../orquestador'
import { CARRUSEL_MESA } from '../plantillas/mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Tarjeta } from '../mesa/tipos'
import type { Plantilla } from '../tipos'
import { CONVENCION_DE_LA_PIEZA, convencionConPropuestas } from '../mesa/pedidos'
import { traducirPieza } from '../mesa/traductor'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { CLIENTE, FOTOS, PARTE, crearMemoria } from './memoria'
import { DIRECTORIO, crearMesaEnMemoria } from './mesa-memoria'
import { BRIEF_CARRUSEL, jugar, parteCon, pieza } from './mesa-arnes'

const ING = 'design-image-prompt-engineer'
const DIR_ING: Tarjeta[] = DIRECTORIO.map((t) => (t.agente === ING ? { ...t, pertinente_en: ['carrusel:redacta_prompts', 'kit:redacta_prompts'] } : t))
const CITAS = '## Citas\nA2 usé: los titulares\nA3 usé: el ritmo de las láminas\nA4 usé: la dirección visual del plato'
const PROMPT = 'Overhead shot of the dish of the day on a light wooden table, natural light, no text.'
const ENCENDIDA: Plantilla = { ...CARRUSEL_MESA, limites: { ...CARRUSEL_MESA.limites, imagen_clave: { ...((CARRUSEL_MESA.limites as Record<string, unknown>).imagen_clave as object), referencias_de_estilo: true } } as Plantilla['limites'] }

async function correr(o: { plantilla?: Plantilla; estilo?: string; referencia?: string; fotos?: typeof FOTOS } = {}) {
  const M = crearMemoria({ parte: parteCon(BRIEF_CARRUSEL), plantilla: o.plantilla ?? ENCENDIDA, ...(o.fotos ? { fuentes: { fotos: o.fotos } } : {}) })
  M.P.mesa = crearMesaEnMemoria(DIR_ING)
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  const tareas: string[] = []
  const { ultima } = await jugar(M, id, a, (t) => {
    if (t.tipo === 'integrar' || t.tipo === 'devolver_citas') { tareas.push(t.task); return { texto: `${o.estilo ?? ''}${pieza(undefined, CITAS)}` } }
    if (t.tipo === 'redactar_prompts') return { texto: `## hook\nPrompt: ${PROMPT}\nReferencia: ${o.referencia ?? 'foto:780fc5e1'}` }
    return undefined
  })
  const fichas = M.encargos.get(id)!.estado_del_motor.fichas
  return { M, id, ultima, tareas, fichas }
}

const ESTILO_OK = '## Estilo\nEstilo: acuarela\nReferencias de estilo: 8a2feb10, ff42157b\n'

describe('la hoja del carrusel (puro)', () => {
  it('apagado: la convención del carrusel no pide «## Estilo» (la de siempre)', () => {
    expect(CONVENCION_DE_LA_PIEZA('carrusel')).not.toMatch(/## Estilo/)
    expect(convencionConPropuestas('carrusel', undefined, 1)).toBe(CONVENCION_DE_LA_PIEZA('carrusel'))
  })
  it('encendido: pide «## Estilo» con los estilos ilustrados y la línea de referencias, después del concepto y antes de la lámina 1', () => {
    const c = convencionConPropuestas('carrusel', undefined, 1, true)
    expect(c).toMatch(/## Estilo {3}\(SOLO si el carrusel es ilustrado o animado/)
    expect(c).toMatch(/Estilo: acuarela \| ilustracion_plana \| collage/)
    expect(c).toMatch(/Referencias de estilo: <id de foto propia>/)
    expect(c.indexOf('## Estilo')).toBeGreaterThan(c.indexOf('## Concepto'))
    expect(c.indexOf('## Estilo')).toBeLessThan(c.indexOf('## Lámina 1'))
  })
  it('23-dic · principio de Lenovo 05:32Z · encendido: la mesa VE cada estilo ilustrado con su descripción (no solo la clave), fuera del bloque que copia; los de fotos, no', () => {
    const c = convencionConPropuestas('carrusel', undefined, 1, true)
    const finDelBloque = c.lastIndexOf('```')
    for (const e of CATALOGO_DE_ESTILOS.filter((x) => x.ilustrado === true)) {
      const linea = `- \`${e.clave}\` · ${e.nombre}: ${e.aspecto}; luz ${e.luz}; ritmo ${e.ritmo}.`
      expect(c.split('\n').filter((l) => l === linea)).toHaveLength(1)
      expect(c.indexOf(linea)).toBeGreaterThan(finDelBloque)
    }
    for (const e of CATALOGO_DE_ESTILOS.filter((x) => x.ilustrado !== true)) expect(c).not.toContain(`- \`${e.clave}\` · `)
    expect(c).toMatch(/Estilos ilustrados disponibles en la biblioteca del estudio/)
    expect(CONVENCION_DE_LA_PIEZA('carrusel')).not.toMatch(/Estilos ilustrados disponibles/)
    expect(convencionConPropuestas('carrusel', undefined, 3, true)).toMatch(/Estilos ilustrados disponibles/)
  })
  it('encendido con N propuestas: también la pide', () => {
    expect(convencionConPropuestas('carrusel', undefined, 3, true)).toMatch(/## Estilo/)
    expect(convencionConPropuestas('carrusel', undefined, 3)).not.toMatch(/## Estilo/)
  })
  // 30-dic · el post también lee la opción desde S4-09 en los posts (s4-09-estilo-en-posts.test.ts); el kit sigue igual
  it('la opción no toca el kit', () => {
    expect(convencionConPropuestas('kit', undefined, 1, true)).toBe(CONVENCION_DE_LA_PIEZA('kit'))
    expect(convencionConPropuestas('kit', undefined, 3, true)).toBe(convencionConPropuestas('kit', undefined, 3))
  })
  it('el traductor lee «## Estilo» solo con la opción; sin ella, la traducción es la de siempre', () => {
    const md = ESTILO_OK + pieza(undefined, CITAS)
    expect(traducirPieza(md, 'carrusel', { referenciasDeEstilo: true }).estilo).toEqual({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] })
    expect(traducirPieza(md, 'carrusel').estilo).toBeUndefined()
    expect(traducirPieza(md, 'carrusel', { referenciasDeEstilo: true }).laminas).toEqual(traducirPieza(md, 'carrusel').laminas)
  })
  it('sin «## Estilo» (carrusel de fotos) no hay estilo', () => {
    expect(traducirPieza(pieza(undefined, CITAS), 'carrusel', { referenciasDeEstilo: true }).estilo).toBeUndefined()
  })
})

describe('por la mesa (carrusel, en seco)', () => {
  it('🔴 encendido: la tarea del autor pide «## Estilo»; apagado, no', async () => {
    expect((await correr({ estilo: ESTILO_OK })).tareas.some((t) => t.includes('## Estilo'))).toBe(true)
    expect((await correr({ estilo: ESTILO_OK })).tareas.some((t) => t.includes('Estilos ilustrados disponibles en la biblioteca del estudio'))).toBe(true)
    expect((await correr({ plantilla: CARRUSEL_MESA, estilo: ESTILO_OK })).tareas.some((t) => t.includes('Estilos ilustrados disponibles'))).toBe(false)
    expect((await correr({ plantilla: CARRUSEL_MESA, estilo: ESTILO_OK })).tareas.some((t) => t.includes('## Estilo'))).toBe(false)
  })
  it('🔴 encendido, acuarela y 2 fotos propias: van DETRÁS de la foto de la lámina, y el prompt dice cuáles son de estilo', async () => {
    const { M, ultima } = await correr({ estilo: ESTILO_OK })
    expect(ultima.cuerpo).toMatchObject({ accion: 'cerrado' })
    expect(M.llamadas.imagenFotos).toEqual(['780fc5e1'])
    expect(M.llamadas.imagenOtras).toEqual([['8a2feb10', 'ff42157b']])
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(/Images 2 to 3 are only STYLE references of this piece/)
  })
  it('🔴 sin foto nombrada en la lámina: la base que elige la oficina va primero y las referencias, detrás', async () => {
    const { M } = await correr({ estilo: ESTILO_OK, referencia: 'ninguna' })
    expect(M.llamadas.imagenFotos).toHaveLength(1)
    expect(M.llamadas.imagenFotos[0]).not.toMatch(/^(8a2feb10|ff42157b)$/)
    expect(M.llamadas.imagenOtras[0].slice(-2)).toEqual(['8a2feb10', 'ff42157b'])
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(new RegExp(`Images ${M.llamadas.imagenOtras[0].length} to ${M.llamadas.imagenOtras[0].length + 1} are only STYLE references`))
  })
  it('🔴 sin ninguna foto que sirva de base: la primera referencia pasa a ser la primera imagen (c23)', async () => {
    const { M } = await correr({ estilo: '## Estilo\nEstilo: acuarela\nReferencias de estilo: 062ec4fa, 1e201f00\n', referencia: 'ninguna', fotos: FOTOS.filter((f) => ['062ec4fa', '1e201f00'].includes(f.id)) })
    expect(M.llamadas.imagenFotos).toEqual(['062ec4fa'])
    expect(M.llamadas.imagenOtras).toEqual([['1e201f00']])
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(/Images 1 to 2 are only STYLE references/)
  })
  it('🔴 apagado: la misma hoja con «## Estilo» sale EXACTO como siempre (sin referencias, sin línea en el prompt, sin fichas)', async () => {
    const { M, fichas } = await correr({ plantilla: CARRUSEL_MESA, estilo: ESTILO_OK })
    expect(M.llamadas.imagenFotos).toEqual(['780fc5e1'])
    expect(M.llamadas.imagenOtras).toEqual([[]])
    expect(M.llamadas.imagenCalidades[0].prompt).not.toMatch(/STYLE references/)
    expect(fichas.some((f) => f.id.startsWith('imagen-referencias-de-estilo'))).toBe(false)
  })
  it('🔴 encendido sin «## Estilo» (carrusel de fotos): nada cambia y nada se avisa', async () => {
    const { M, fichas } = await correr()
    expect(M.llamadas.imagenOtras).toEqual([[]])
    expect(M.llamadas.imagenCalidades[0].prompt).not.toMatch(/STYLE references/)
    expect(fichas.some((f) => f.id.startsWith('imagen-referencias-de-estilo'))).toBe(false)
  })
  it('🔴 un estilo de fotos (no ilustrado): no se usan y una ficha lo dice', async () => {
    const { M, fichas } = await correr({ estilo: '## Estilo\nEstilo: documental\nReferencias de estilo: 8a2feb10, ff42157b\n' })
    expect(M.llamadas.imagenOtras).toEqual([[]])
    const f = fichas.find((x) => x.id.startsWith('imagen-referencias-de-estilo'))
    expect(f).toMatchObject({ origen: 'chequeo', donde: 'imagen', gravedad: 'sugerencia' })
    expect(f!.que).toMatch(/no es ilustrado ni animado: no se usan/)
  })
  it('🔴 una sola referencia válida: no se usa (hacen falta 2) y la ficha lo dice', async () => {
    const { M, fichas } = await correr({ estilo: '## Estilo\nEstilo: acuarela\nReferencias de estilo: 8a2feb10, no-existe-9\n' })
    expect(M.llamadas.imagenOtras).toEqual([[]])
    const q = fichas.filter((x) => x.id.startsWith('imagen-referencias-de-estilo')).map((x) => x.que).join(' | ')
    expect(q).toMatch(/no son fotos propias del cliente y no se usan: no-existe-9/)
    expect(q).toMatch(/1 referencia de estilo válida y hacen falta de 2 a 5/)
  })
  it('🔴 30-dic · con la foto de la lámina y 15 más ya está el máximo del generador: las referencias no entran y una ficha lo dice', async () => {
    const todas = ['780fc5e1', ...FOTOS.map((f) => f.id).filter((x) => x !== '780fc5e1')].map((x) => `foto:${x}`).join(' ')
    const { M, fichas } = await correr({ estilo: ESTILO_OK, referencia: todas })
    expect(M.llamadas.imagenOtras[0]).toHaveLength(15)
    expect(M.llamadas.imagenCalidades[0].prompt).not.toMatch(/STYLE references/)
    const f = fichas.find((x) => x.id.startsWith('imagen-estilo-sin-lugar'))
    expect(f).toMatchObject({ origen: 'chequeo', donde: 'imagen', gravedad: 'sugerencia' })
    expect(f!.que).toMatch(/va sin las referencias de estilo «8a2feb10», «ff42157b»: con las fotos del pedido ya llega al máximo de 16/)
  })
  it('🔴 la foto de la lámina no se repite como referencia de estilo… y lo anotado como «foto real usada» sigue siendo solo la suya', async () => {
    const { M } = await correr({ estilo: ESTILO_OK })
    expect(M.llamadas.imagen).toBe(1)
    expect(M.llamadas.imagenFotos[0]).toBe('780fc5e1')
  })
})
