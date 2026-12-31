/**
 * 30-dic · ORDEN de Emilio (encender y construir lo que falta, C) · S4-09 en los POSTS ilustrados · las referencias de estilo (2 a 5 fotos propias, solo
 * estilos ilustrados o animados) también son la base de las imágenes del post, detrás de su interruptor `limites.imagen_clave.referencias_de_estilo`.
 * Antes nadie leía el estilo en el camino del post: la hoja no lo pedía, el traductor no lo leía y ni el borrador ni la imagen final lo usaban.
 * Vara de 3 eslabones, con la plantilla VIVA (post_mesa v6, 18 pasos, 3 propuestas, leída de la base en solo lectura el 30-dic:
 * `fixtures/post-mesa-viva-v6-2026-12-30.json`), por la puerta real (`post_img` → `post_mesa`) y en seco:
 *  (1) LO VE: encendido, la tarea de la dirección pide «## Estilo» con los estilos ilustrados de la biblioteca; apagado, la de siempre.
 *  (2) LO LEE: el traductor guarda el estilo de cada propuesta junto a sus prompts, y lo leen el BORRADOR de las 3 propuestas y la IMAGEN FINAL.
 *  (3) CAMINO: de punta a punta, propuestas → borrador → el dueño aprueba → la imagen final, con las referencias detrás de las fotos. Apagado, nada cambia.
 * US$ 0: mesa en memoria, generador falso, sin red.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { abrirEncargo, recibirDecisionDelDueno, recibirResultado } from '../orquestador'
import { POST_IMG_CON_JEFATURA } from '../plantillas/con-jefatura'
import { CARRUSEL_MESA } from '../plantillas/mesa'
import { correrBorradorDeImagen, FUNCION_BORRADOR_IMAGEN } from '../mesa/borrador-imagen'
import type { Encargo } from '../puertos'
import { CONVENCION_DE_LA_PIEZA, convencionConPropuestas } from '../mesa/pedidos'
import { traducirPieza } from '../mesa/traductor'
import { ARTEFACTO_PROPUESTAS_IMAGEN } from '../mesa/propuestas-imagen'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { estiloGuardado, referenciasDeLosPrompts } from '../estilo-de-los-prompts'
import { datos } from '../ayudas'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import type { Ficha, Plantilla } from '../tipos'
import type { Tarjeta } from '../mesa/tipos'
import { CLIENTE, FOTOS, PARTE, PARTE_REAL, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'

const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'post-mesa-viva-v6-2026-12-30.json'), 'utf-8')) as Plantilla & { version: number; activo: boolean }
const conLlave = (pl: Plantilla, v: unknown): Plantilla => ({ ...pl, limites: { ...pl.limites, imagen_clave: { ...((pl.limites as Record<string, unknown>).imagen_clave as object | undefined), referencias_de_estilo: v } } as Plantilla['limites'] })
const ENCENDIDA = conLlave(VIVA, true)

const tarjeta = (agente: string, rol: Tarjeta['rol'], pertinente_en: string[]): Tarjeta => ({ agente, rol, especialidad: agente, sabe_hacer: [], necesita: [], entrega: [], pertinente_en, activo: true, version: 1 })
const DIRECTORIO: Tarjeta[] = [
  tarjeta('creative-director-mesa', 'direccion', ['carrusel', 'kit', 'post']),
  tarjeta('design-image-prompt-engineer', 'miembro', ['carrusel:redacta_prompts', 'kit:redacta_prompts', 'post:redacta_prompts']),
  tarjeta('content-creator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('marketing_instagram_curator', 'miembro', ['carrusel', 'kit', 'post']),
  tarjeta('portero', 'portero', []),
]
const PROMPT = 'a freshly served ceviche on a wooden table, soft morning side light, close-up'
const ACUARELA = '## Estilo\nEstilo: acuarela\nReferencias de estilo: 8a2feb10, ff42157b'
const pieza = (estilo: string) => ['## Objetivo', 'Que vengan a probar el ceviche · Escríbenos', '## Concepto', 'El ceviche recién servido', ...(estilo ? [estilo] : []), '## Pieza', 'Título: El ceviche de hoy', 'Qué se ve: el ceviche sobre la mesa de madera, luz de la mañana', 'Imagen: generar: el ceviche servido sobre madera', '## Pie', 'Hoy te esperamos con el ceviche.', '## Etiquetas', '#ceviche'].join('\n')
const propuesta = (n: number, estilo: string) => [`# Propuesta ${n} · Camino ${n}`, `Concepto: camino ${n}`, 'Red: instagram · Objetivo: que vengan a probar el ceviche', 'Por qué: el plato se vende solo', pieza(estilo)].join('\n')
/** el ingeniero deja una sección por imagen de cada propuesta; `foto`: la que nombra como base de la P1 */
const ingeniero = (foto?: string) => [1, 2, 3].map((n) => `## P${n}-pieza\nPrompt: ${PROMPT}, take ${n}${n === 1 && foto ? `\nReferencia: foto:${foto}` : ''}`).join('\n\n')

async function correr(o: { plantilla?: Plantilla; estilos?: string[]; aprobar?: string; antesDeAprobar?: (enc: Encargo) => void } = {}) {
  const M = crearMemoria({ plantilla: POST_IMG_CON_JEFATURA, config: { familias_activas: ['post_img', 'post_mesa'] }, parte: PARTE_REAL })
  const plantillas: Record<string, { plantilla: Plantilla; activo: boolean }> = { post_img: { plantilla: JSON.parse(JSON.stringify(POST_IMG_CON_JEFATURA)), activo: true }, post_mesa: { plantilla: JSON.parse(JSON.stringify(o.plantilla ?? ENCENDIDA)), activo: true } }
  M.P.almacen.leerPlantilla = async (f) => plantillas[f] ?? null
  const MS = crearMesaEnMemoria(DIRECTORIO)
  M.P.mesa = { ...MS }
  let r = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0003', dry_run: true, familia: 'post_img' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(r.cuerpo.encargo_id)
  const tareas: Record<string, string> = {}
  for (let i = 0; i < 40 && r.cuerpo.accion === 'esperar'; i++) {
    const t = r.cuerpo.turno as { n: number; paso: string; agente: string; pedido?: { task?: string } }
    const tipo = t.paso.split(':')[1] ?? t.paso
    tareas[tipo] = String(t.pedido?.task ?? '')
    let texto = `(${t.agente}) aporte breve`
    const citas = MS.filas.filter((f) => f.encargo_id === id && f.tipo === 'aporta').map((f) => `A${f.n} usé: la luz de la mañana`).join('\n')
    if (tipo === 'integrar') texto = [...[1, 2, 3].map((n) => propuesta(n, o.estilos?.[n - 1] ?? '')), '# Citas', citas].join('\n')
    if (tipo === 'redactar_prompts') texto = ingeniero()
    r = await recibirResultado(M.P, id, t.n, { texto, costo_usd: 0, workflow_execution_id: `t-${t.n}` })
  }
  const parada = r
  const borrador = { n: M.llamadas.imagen, fotos: [...M.llamadas.imagenFotos], otras: M.llamadas.imagenOtras.map((x) => [...x]), prompts: M.llamadas.imagenCalidades.map((c) => c.prompt) }
  const props = (datos(M.encargos.get(id)!.estado_del_motor, ARTEFACTO_PROPUESTAS_IMAGEN)?.propuestas ?? []) as Array<{ id: string; artefactos?: { prompts_validos?: unknown } }>
  o.antesDeAprobar?.(M.encargos.get(id)!)
  const fin = o.aprobar ? await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: o.aprobar }) : null
  const final = { fotos: M.llamadas.imagenFotos.slice(borrador.n), otras: M.llamadas.imagenOtras.slice(borrador.n), prompts: M.llamadas.imagenCalidades.slice(borrador.n).map((c) => c.prompt) }
  const enc = M.encargos.get(id)!
  return { M, id, parada, fin, tareas, borrador, final, props, fichas: enc.estado_del_motor.fichas as Ficha[], borradorDatos: datos(enc.estado_del_motor, 'borrador_imagen') }
}
const LINEA = (desde: number, hasta: number) => new RegExp(`${desde === hasta ? `Image ${desde} is` : `Images ${desde} to ${hasta} are`} only STYLE references of this piece`)

describe('la plantilla viva de la prueba', () => {
  it('es la de la base del 30-dic: post_mesa v6, 18 pasos, activa, 3 propuestas, con borrador, parada del dueño e imagen final, y la llave apagada', () => {
    expect(VIVA).toMatchObject({ familia: 'post_mesa', version: 6, activo: true })
    expect(VIVA.pasos).toHaveLength(18)
    expect((VIVA.limites as Record<string, unknown>).propuestas).toEqual({ n: 3 })
    expect(VIVA.pasos.map((p) => p.funcion ?? p.clave).slice(2, 7)).toEqual(['mesa', 'borrador_imagen', 'segunda_mirada', 'aprobar_propuestas', 'imagen'])
    expect((VIVA.limites as Record<string, unknown>).imagen_clave).toBeUndefined()
  })
})

describe('(1) LO VE · la hoja del post', () => {
  it('🔴 apagado: la convención del post no pide «## Estilo» ni muestra la biblioteca (la de siempre)', () => {
    expect(CONVENCION_DE_LA_PIEZA('post')).not.toMatch(/## Estilo|Estilos ilustrados disponibles/)
    expect(convencionConPropuestas('post', undefined, 3)).not.toMatch(/## Estilo|Estilos ilustrados disponibles/)
    expect(convencionConPropuestas('post', undefined, 1)).toBe(CONVENCION_DE_LA_PIEZA('post'))
  })
  it('🔴 encendido (con 1 o con 3 propuestas): pide «## Estilo» con la línea de referencias, después del concepto y antes de «## Pieza»', () => {
    for (const c of [convencionConPropuestas('post', undefined, 1, true), convencionConPropuestas('post', undefined, 3, true)]) {
      expect(c).toMatch(/## Estilo {3}\(SOLO si el post es ilustrado o animado/)
      expect(c).toContain(`Estilo: ${CATALOGO_DE_ESTILOS.filter((e) => e.ilustrado === true).map((e) => e.clave).join(' | ')}`)
      expect(c).toMatch(/Referencias de estilo: <id de foto propia>/)
      expect(c.indexOf('## Estilo')).toBeGreaterThan(c.indexOf('## Concepto'))
      expect(c.indexOf('## Estilo')).toBeLessThan(c.indexOf('## Pieza'))
    }
  })
  it('🔴 encendido: la mesa VE cada estilo ilustrado con su descripción, fuera del bloque que copia; los de fotos, no', () => {
    const c = convencionConPropuestas('post', undefined, 3, true)
    const finDelBloque = c.lastIndexOf('```')
    for (const e of CATALOGO_DE_ESTILOS.filter((x) => x.ilustrado === true)) {
      const linea = `- \`${e.clave}\` · ${e.nombre}: ${e.aspecto}; luz ${e.luz}; ritmo ${e.ritmo}.`
      expect(c.split('\n').filter((l) => l === linea)).toHaveLength(1)
      expect(c.indexOf(linea)).toBeGreaterThan(finDelBloque)
    }
    for (const e of CATALOGO_DE_ESTILOS.filter((x) => x.ilustrado !== true)) expect(c).not.toContain(`- \`${e.clave}\` · `)
  })
  it('🔴 el kit no cambia con la opción', () => {
    expect(convencionConPropuestas('kit', undefined, 1, true)).toBe(CONVENCION_DE_LA_PIEZA('kit'))
    expect(convencionConPropuestas('kit', undefined, 3, true)).toBe(convencionConPropuestas('kit', undefined, 3))
  })
  it('🔴 por la mesa con la viva: encendida, la tarea de integrar pide «## Estilo» y muestra la biblioteca; apagada (la viva de hoy), no', async () => {
    const on = await correr({ estilos: [ACUARELA, '', ''] })
    expect(on.tareas.integrar).toMatch(/## Estilo {3}\(SOLO si el post es ilustrado o animado/)
    expect(on.tareas.integrar).toContain('Estilos ilustrados disponibles en la biblioteca del estudio')
    const off = await correr({ plantilla: VIVA, estilos: [ACUARELA, '', ''] })
    expect(off.tareas.integrar).not.toMatch(/## Estilo|Estilos ilustrados disponibles/)
  })
  it('🔴 la llave vale solo con `true` exacto', async () => {
    for (const v of ['true', 1, {}, null, false]) expect((await correr({ plantilla: conLlave(VIVA, v), estilos: [ACUARELA, '', ''] })).tareas.integrar, String(v)).not.toMatch(/## Estilo/)
  })
})

describe('(2) LO LEE · el traductor del post', () => {
  it('🔴 con la opción lee «## Estilo»; la pieza (texto, imagen, pie) es la misma que sin ella', () => {
    const md = pieza(ACUARELA)
    const con = traducirPieza(md, 'post', { referenciasDeEstilo: true })
    const sin = traducirPieza(md, 'post')
    expect(con.estilo).toEqual({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] })
    expect(sin.estilo).toBeUndefined()
    expect(con.pieza_post).toEqual(sin.pieza_post)
    expect(con.imagenes).toEqual(sin.imagenes)
  })
  it('🔴 con la opción, «## Estilo» no corta los campos de la pieza aunque vaya en medio', () => {
    const md = ['## Pieza', 'Título: El ceviche de hoy', ACUARELA, '## Pieza 2', 'Qué se ve: el ceviche sobre la mesa', 'Imagen: generar: el ceviche', '## Pie', 'Hoy te esperamos.'].join('\n')
    const con = traducirPieza(md, 'post', { referenciasDeEstilo: true })
    expect(con.pieza_post?.texto_en_imagen).toEqual({ titular: 'El ceviche de hoy' })
    expect(con.imagenes[0]).toMatchObject({ modo: 'generada' })
  })
  it('🔴 con la opción, la clave suelta de «## Estilo» (sin «Estilo:») no se pega al título de la pieza', () => {
    const md = ['## Pieza', 'Título: El ceviche de hoy', '## Estilo', 'acuarela', 'Referencias de estilo: 8a2feb10, ff42157b', '## Pie', 'Hoy te esperamos.'].join('\n')
    const con = traducirPieza(md, 'post', { referenciasDeEstilo: true })
    expect(con.estilo).toEqual({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] })
    expect(con.pieza_post?.texto_en_imagen).toEqual({ titular: 'El ceviche de hoy' })
  })
  it('🔴 sin «## Estilo» (post de fotos) no hay estilo', () => {
    expect(traducirPieza(pieza(''), 'post', { referenciasDeEstilo: true }).estilo).toBeUndefined()
  })
  it('🔴 el estilo de cada propuesta queda junto a SUS prompts; la que no lo trae, sin él', async () => {
    const { props } = await correr({ estilos: [ACUARELA, '', '## Estilo\nEstilo: collage\nReferencias de estilo: 780fc5e1, 8a2feb10'] })
    expect(props.map((p) => estiloGuardado(p.artefactos?.prompts_validos))).toEqual([{ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] }, undefined, { clave: 'collage', referencias: ['780fc5e1', '8a2feb10'] }])
  })
  it('🔴 los ids acortados de la hoja quedan ENTEROS junto a los prompts', async () => {
    const { props } = await correr({ estilos: ['## Estilo\nEstilo: acuarela\nReferencias de estilo: 8a2fe, ff421', '', ''] })
    expect(estiloGuardado(props[0].artefactos?.prompts_validos)?.referencias).toEqual(['8a2feb10', 'ff42157b'])
  })
  it('🔴 apagada, la misma hoja con «## Estilo» no deja estilo en ninguna propuesta', async () => {
    const { props } = await correr({ plantilla: VIVA, estilos: [ACUARELA, ACUARELA, ACUARELA] })
    expect(props).toHaveLength(3)
    expect(props.map((p) => estiloGuardado(p.artefactos?.prompts_validos))).toEqual([undefined, undefined, undefined])
  })
  it('🔴 la regla (pura): solo ilustrado, de 2 a 5 fotos propias, y sin estilo guardado nada', () => {
    const f = FOTOS.map((x) => ({ id: x.id, url: x.url }))
    expect(referenciasDeLosPrompts({ estilo: { clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] } }, {}, f).fotos.map((x) => x.id)).toEqual(['8a2feb10', 'ff42157b'])
    expect(referenciasDeLosPrompts({ estilo: { clave: 'documental', referencias: ['8a2feb10', 'ff42157b'] } }, {}, f)).toMatchObject({ fotos: [], avisos: [expect.stringMatching(/no es ilustrado ni animado/)] })
    expect(referenciasDeLosPrompts({ estilo: { clave: 'acuarela', referencias: ['8a2feb10'] } }, {}, f)).toMatchObject({ fotos: [], avisos: [expect.stringMatching(/hacen falta de 2 a 5/)] })
    expect(referenciasDeLosPrompts({ prompts: [] }, {}, f)).toEqual({ fotos: [], avisos: [] })
    expect(referenciasDeLosPrompts(undefined, {}, f)).toEqual({ fotos: [], avisos: [] })
    expect(estiloGuardado({ estilo: 'acuarela' })).toBeUndefined()
  })
})

describe('(3) CAMINO · de punta a punta con la viva (propuestas → borrador → aprueba → imagen final)', () => {
  it('🔴 encendida: el borrador de la P1 (acuarela, 2 fotos propias) lleva sus referencias y dice cuáles son de estilo; P2 y P3, sin estilo, como siempre', async () => {
    const { parada, borrador } = await correr({ estilos: [ACUARELA, '', ''] })
    expect(parada.cuerpo).toMatchObject({ accion: 'esperar_dueno', turno: { paso: 'aprobar_propuestas' } })
    expect(borrador.n).toBe(3)
    // sin foto propia como base, la primera referencia pasa a ser la primera imagen
    expect(borrador.fotos).toEqual(['8a2feb10', null, null])
    expect(borrador.otras).toEqual([['ff42157b'], [], []])
    expect(borrador.prompts[0]).toMatch(LINEA(1, 2))
    expect(borrador.prompts[0]).toContain(`${PROMPT}, take 1`)
    for (const k of [1, 2]) { expect(borrador.prompts[k]).not.toMatch(/STYLE references/); expect(borrador.prompts[k]).toBe(`${PROMPT}, take ${k + 1}`) }
  })
  it('🔴 encendida: aprobada la P1, la imagen final lleva las MISMAS referencias detrás; el encargo cierra', async () => {
    const { fin, final } = await correr({ estilos: [ACUARELA, '', ''], aprobar: 'P1' })
    expect(fin?.status).toBe(200)
    expect(fin?.cuerpo).toMatchObject({ accion: 'cerrado' })
    expect(final.fotos).toEqual(['8a2feb10'])
    expect(final.otras).toEqual([['ff42157b']])
    expect(final.prompts[0]).toMatch(LINEA(1, 2))
  })
  it('🔴 encendida: aprobada la P2 (sin estilo), la imagen final sale como siempre', async () => {
    const { final } = await correr({ estilos: [ACUARELA, '', ''], aprobar: 'P2' })
    expect(final.fotos).toEqual([null])
    expect(final.otras).toEqual([[]])
    expect(final.prompts[0]).toBe(`${PROMPT}, take 2`)
  })
  it('🔴 cuando la base es una referencia de estilo, NO se anota como «foto real usada» (la imagen final no queda «sobre la foto del cliente»)', async () => {
    // con este brief ninguna foto propia sirve de base al post (control: nombrada o no, la oficina no la usa), así que la base es la 1.ª referencia.
    //   «foto primero y referencias detrás» lo prueban `conReferenciasDeEstilo` (#1415) y el carrusel (s4-09-carrusel-referencias-de-estilo)
    const { final, M, id } = await correr({ estilos: [ACUARELA, '', ''], aprobar: 'P1' })
    expect(final.fotos).toEqual(['8a2feb10'])
    const items = (datos(M.encargos.get(id)!.estado_del_motor, 'imagenes')?.items ?? []) as Array<{ foto_referencia_id?: string }>
    expect(items).toHaveLength(1)
    expect(items[0].foto_referencia_id).toBeUndefined()
  })
  it('🔴 apagada (la viva de hoy), con la misma hoja: borrador y final EXACTO como siempre, sin fichas de estilo', async () => {
    const { borrador, final, fichas } = await correr({ plantilla: VIVA, estilos: [ACUARELA, ACUARELA, ACUARELA], aprobar: 'P1' })
    expect(borrador.fotos).toEqual([null, null, null])
    expect(borrador.otras).toEqual([[], [], []])
    expect(borrador.prompts).toEqual([1, 2, 3].map((n) => `${PROMPT}, take ${n}`))
    expect(final.fotos).toEqual([null])
    expect(final.prompts).toEqual([`${PROMPT}, take 1`])
    expect(fichas.some((f) => /referencias de estilo|estilo-sin-lugar/.test(`${f.id} ${f.que}`))).toBe(false)
  })
  it('🔴 un estilo de fotos con referencias: no se usan, y lo dicen el borrador (en sus errores) y una ficha de la imagen final', async () => {
    const { borrador, final, fichas, borradorDatos } = await correr({ estilos: ['## Estilo\nEstilo: documental\nReferencias de estilo: 8a2feb10, ff42157b', '', ''], aprobar: 'P1' })
    expect(borrador.otras[0]).toEqual([])
    expect(final.otras[0]).toEqual([])
    expect(JSON.stringify(borradorDatos)).toMatch(/de la propuesta P1 trae referencias de estilo, pero el estilo «documental» no es ilustrado/)
    const f = fichas.find((x) => x.id.startsWith('imagen-referencias-de-estilo'))
    expect(f).toMatchObject({ origen: 'chequeo', donde: 'imagen', gravedad: 'sugerencia' })
    expect(f!.que).toMatch(/no es ilustrado ni animado: no se usan/)
  })
  it('🔴 una sola referencia que es foto propia: no se usa (hacen falta 2) y se dice', async () => {
    const { borrador, borradorDatos } = await correr({ estilos: ['## Estilo\nEstilo: acuarela\nReferencias de estilo: 8a2feb10, no-existe-9', '', ''] })
    expect(borrador.otras[0]).toEqual([])
    expect(borrador.prompts[0]).not.toMatch(/STYLE references/)
    expect(JSON.stringify(borradorDatos)).toMatch(/no son fotos propias del cliente y no se usan: no-existe-9/)
  })
  it('🔴 US$ 0 en seco: el borrador no cobra nada', async () => {
    const { borradorDatos } = await correr({ estilos: [ACUARELA, '', ''] })
    expect((borradorDatos as { costo_usd?: number }).costo_usd).toBe(0)
  })
})

// el borrador directo (`correrBorradorDeImagen`), como en propuestas-en-imagen-borrador-freno: con fotos propias que sí sirven de base, y para el carrusel también
describe('el borrador directo: las referencias van DETRÁS de la foto base y las que no caben se dicen', () => {
  const FS = FOTOS.map((f) => ({ id: f.id, url: f.url }))
  const plantillaB: Plantilla = { ...CARRUSEL_MESA, limites: { ...CARRUSEL_MESA.limites, imagenes_generadas_max: 8 } as Plantilla['limites'], pasos: [{ clave: 'borrador_imagen', tipo: 'codigo', quien: 'sala', funcion: FUNCION_BORRADOR_IMAGEN, condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'borrador_imagen', tope_usd: 1 }] }
  const encB = (prompts_validos: Record<string, unknown>): Encargo => ({
    id: 'enc-1', client_id: CLIENTE, brief_id: 'B', dry_run: true,
    estado_del_motor: { ultimo: -1, pasos_ejecutados: 0, gasto_usd: 0, vueltas: {}, fichas: [], artefactos: {
      encargo: { version: 1, datos: { F: { fotos: FS, marca: { fonts: { family: 'Inter' } }, slug: 'x' }, plataforma: 'instagram' } },
      candidatas_foto: { version: 1, datos: { candidatas: FS.map((f) => ({ id: f.id })) } },
      propuestas_imagen: { version: 1, datos: { ronda: 1, clase: 'post', avisos: [], citas: '', propuestas: [{ id: 'P1', nombre: 'P1', texto: '', laminas: [{ n: 1, rol: 'pieza' }], artefactos: { visual_direction: { imagenes: [{ ref: 'pieza', modo: 'generada' }] }, prompts_validos } }] } },
    } },
  } as unknown as Encargo)
  const ESTILO = { clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] }
  it('🔴 con foto base: la base primero, sus otras después y las 2 referencias al final; el prompt dice cuáles son de estilo', async () => {
    const M = crearMemoria()
    await correrBorradorDeImagen(M.P, encB({ por_ref: { pieza: { prompts: [{ prompt: 'the dish', foto_de_referencia: '780fc5e1', otras_fotos_de_referencia: ['062ec4fa'] }] } }, estilo: ESTILO }), plantillaB, 'post')
    expect(M.llamadas.imagenFotos).toEqual(['780fc5e1'])
    expect(M.llamadas.imagenOtras).toEqual([['062ec4fa', '8a2feb10', 'ff42157b']])
    expect(M.llamadas.imagenCalidades[0].prompt).toMatch(LINEA(3, 4))
  })
  it('🔴 sin estilo guardado (apagado), el pedido es el de siempre', async () => {
    const M = crearMemoria()
    await correrBorradorDeImagen(M.P, encB({ por_ref: { pieza: { prompts: [{ prompt: 'the dish', foto_de_referencia: '780fc5e1', otras_fotos_de_referencia: ['062ec4fa'] }] } } }), plantillaB, 'post')
    expect(M.llamadas.imagenOtras).toEqual([['062ec4fa']])
    expect(M.llamadas.imagenCalidades[0].prompt).toBe('the dish')
  })
  it('🔴 con la base y 15 fotos más ya está el máximo del generador: las referencias no entran y el borrador lo dice', async () => {
    const M = crearMemoria()
    const otras = FS.map((f) => f.id).filter((x) => x !== '780fc5e1')
    const r = await correrBorradorDeImagen(M.P, encB({ por_ref: { pieza: { prompts: [{ prompt: 'the dish', foto_de_referencia: '780fc5e1', otras_fotos_de_referencia: otras }] } }, estilo: ESTILO }), plantillaB, 'post')
    expect(M.llamadas.imagenOtras[0]).toHaveLength(15)
    expect(M.llamadas.imagenCalidades[0].prompt).toBe('the dish')
    expect(r.artefacto.propuestas[0].errores).toContain('«pieza» va sin las referencias de estilo «8a2feb10», «ff42157b»: con las fotos del pedido ya llega al máximo de 16 imágenes del generador')
  })
  it('🔴 el borrador del CARRUSEL también las usa (antes solo las láminas finales)', async () => {
    const M = crearMemoria()
    const e = encB({ por_ref: { hook: { prompts: [{ prompt: 'the hook', foto_de_referencia: '780fc5e1' }] } }, estilo: ESTILO }) as unknown as { estado_del_motor: { artefactos: { propuestas_imagen: { datos: { clase: string; propuestas: Array<Record<string, unknown>> } } } } }
    Object.assign(e.estado_del_motor.artefactos.propuestas_imagen.datos.propuestas[0], { laminas: [{ n: 1, rol: 'hook' }], artefactos: { visual_direction: { imagenes: [{ ref: 'hook', modo: 'generada' }] }, prompts_validos: { por_ref: { hook: { prompts: [{ prompt: 'the hook', foto_de_referencia: '780fc5e1' }] } }, estilo: ESTILO }, laminas: { laminas: [{ rol: 'hook', headline: 'h' }] } } })
    await correrBorradorDeImagen(M.P, e as unknown as Encargo, plantillaB, 'carrusel')
    expect(M.llamadas.imagenFotos).toEqual(['780fc5e1'])
    expect(M.llamadas.imagenOtras).toEqual([['8a2feb10', 'ff42157b']])
  })
})


// 🟡 CC6 30-dic 22:16Z · las 4 pruebas que pidió (o1, b1, e2, t3)
describe('🟡 CC6 22:16Z · lo que faltaba probar', () => {
  it('🔴 (o1) la imagen final del post: con la base y 15 fotos más ya está el máximo del generador; las referencias no entran y queda la ficha', async () => {
    const otras15 = FOTOS.map((f) => f.id).filter((x) => x !== '780fc5e1')
    const { final, fichas } = await correr({ estilos: [ACUARELA, '', ''], aprobar: 'P1', antesDeAprobar: (enc) => {
      const a = enc.estado_del_motor.artefactos as Record<string, { datos: Record<string, unknown> }>
      a.candidatas_foto = { ...(a.candidatas_foto ?? { version: 1 }), datos: { candidatas: FOTOS.map((f) => ({ id: f.id })) } } as never
      const p1 = (a[ARTEFACTO_PROPUESTAS_IMAGEN].datos.propuestas as Array<{ artefactos: { prompts_validos: { prompts: Array<Record<string, unknown>> } } }>)[0]
      for (const pr of p1.artefactos.prompts_validos.prompts) Object.assign(pr, { foto_de_referencia: '780fc5e1', otras_fotos_de_referencia: otras15 })
    } })
    expect(final.fotos[0]).toBe('780fc5e1')
    expect(final.otras[0]).toHaveLength(15)
    expect(final.prompts[0]).not.toMatch(/STYLE references/)
    const f = fichas.find((x) => x.id.startsWith('imagen-estilo-sin-lugar'))
    expect(f).toMatchObject({ origen: 'chequeo', donde: 'imagen', gravedad: 'sugerencia' })
    expect(f!.que).toMatch(/la imagen 1 va sin las referencias de estilo «8a2feb10», «ff42157b»: con las fotos del pedido ya llega al máximo de 16/)
  })
  const FS = FOTOS.map((f) => ({ id: f.id, url: f.url }))
  const plantillaConEstilos = (estilos: unknown[]): Plantilla => ({ ...CARRUSEL_MESA, limites: { ...CARRUSEL_MESA.limites, imagenes_generadas_max: 8, video: { estilos } } as Plantilla['limites'], pasos: [{ clave: 'borrador_imagen', tipo: 'codigo', quien: 'sala', funcion: FUNCION_BORRADOR_IMAGEN, condicion: { tipo: 'siempre' }, entrada: ['mesa'], salida_artefacto: 'borrador_imagen', tope_usd: 1 }] })
  const encPost = (estilo: unknown, fotos = FS): Encargo => ({
    id: 'enc-1', client_id: CLIENTE, brief_id: 'B', dry_run: true,
    estado_del_motor: { ultimo: -1, pasos_ejecutados: 0, gasto_usd: 0, vueltas: {}, fichas: [], artefactos: {
      encargo: { version: 1, datos: { F: { fotos, marca: { fonts: { family: 'Inter' } }, slug: 'x' }, plataforma: 'instagram' } },
      candidatas_foto: { version: 1, datos: { candidatas: fotos.map((f) => ({ id: f.id })) } },
      propuestas_imagen: { version: 1, datos: { ronda: 1, clase: 'post', avisos: [], citas: '', propuestas: [{ id: 'P1', nombre: 'P1', texto: '', laminas: [{ n: 1, rol: 'pieza' }], artefactos: { visual_direction: { imagenes: [{ ref: 'pieza', modo: 'generada' }] }, prompts_validos: { por_ref: { pieza: { prompts: [{ prompt: 'the dish', foto_de_referencia: '780fc5e1' }] } }, estilo } } }] } },
    } },
  } as unknown as Encargo)
  it('🔴 (b1) el borrador lee el catálogo de la PLANTILLA: un estilo ilustrado propio de la plantilla vale, y uno del estudio marcado no ilustrado, no', async () => {
    const propio = { clave: 'tinta_china', nombre: 'Tinta china', receta: 'brush ink drawing, black on cream paper', ilustrado: true }
    const M = crearMemoria()
    const r = await correrBorradorDeImagen(M.P, encPost({ clave: 'tinta_china', referencias: ['8a2feb10', 'ff42157b'] }), plantillaConEstilos([propio]), 'post')
    expect(M.llamadas.imagenOtras).toEqual([['8a2feb10', 'ff42157b']])
    expect(r.artefacto.propuestas[0].errores ?? []).toEqual([])
    const M2 = crearMemoria()
    const acuarela = CATALOGO_DE_ESTILOS.find((e) => e.clave === 'acuarela')!
    const r2 = await correrBorradorDeImagen(M2.P, encPost({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] }), plantillaConEstilos([{ clave: 'acuarela', nombre: acuarela.nombre, receta: acuarela.receta, ilustrado: false }]), 'post')
    expect(M2.llamadas.imagenOtras).toEqual([[]])
    expect(r2.artefacto.propuestas[0].errores).toEqual(['la hoja de la propuesta P1 trae referencias de estilo, pero el estilo «acuarela» no es ilustrado ni animado: no se usan (solo valen para piezas ilustradas o animadas)'])
  })
  it('🔴 (e2) una referencia que es foto propia SIN dirección no entra, y se avisa', async () => {
    const sinUrl = FS.map((f) => (f.id === 'ff42157b' ? { id: f.id, url: '' } : f))
    const M = crearMemoria()
    const r = await correrBorradorDeImagen(M.P, encPost({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b', '062ec4fa'] }, sinUrl), plantillaConEstilos([]), 'post')
    expect(M.llamadas.imagenOtras).toEqual([['8a2feb10', '062ec4fa']])
    expect(r.artefacto.propuestas[0].errores).toContain('referencias de estilo de la propuesta P1 que no son fotos propias del cliente y no se usan: ff42157b')
  })
  it('🔴 (t3) una sección que dice «estilo» antes de «## Estilo» (p. ej. «## Guía de estilo») no se lee como el estilo', () => {
    const md = ['## Guía de estilo', 'Estilo: collage', 'Referencias de estilo: 780fc5e1, 062ec4fa', '## Estilo', 'Estilo: acuarela', 'Referencias de estilo: 8a2feb10, ff42157b', '## Pieza', 'Título: El ceviche de hoy', '## Pie', 'Hoy te esperamos.'].join('\n')
    expect(traducirPieza(md, 'post', { referenciasDeEstilo: true }).estilo).toEqual({ clave: 'acuarela', referencias: ['8a2feb10', 'ff42157b'] })
  })
})
