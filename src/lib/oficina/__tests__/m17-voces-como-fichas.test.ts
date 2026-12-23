/**
 * 21-dic · SPRINT IMPLEMENTAR · M17 (CC2) · Emilio 21:38Z (literal): «las bibliotecas nuevas (efectos sonoros, voces, música, textos animados) entran a esta
 * misma biblioteca con el mismo formato de ficha». Lenovo 22:55Z: ✅ puente voces → fichas (clase `voz`) APAGADO + prueba guardiana. US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { escribirHoja } from '@/lib/cadena/hoja'
import { BIBLIOTECA_DE_VOCES, OPENAI_TTS_USD_POR_MINUTO, type VozDeLaBiblioteca } from '../../voz/biblioteca'
import { bibliotecaDelEstudio, fichaDeVoz, fichaLegible, fichasDeVoces, idDeLaFichaDeVoz, problemasDeLaBiblioteca, problemasDeLaFicha, seccionDeLaBibliotecaDelEstudio } from '../biblioteca-del-estudio'
import { registrarHerramienta } from '../mesa/herramienta'
import { abrirEncargo } from '../orquestador'
import { VIDEO_MESA } from '../plantillas/video-mesa'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { CATALOGO_DE_EFECTOS } from '../video/efectos'
import { parametrosDelVideo } from '../video/propuestas'
import { PAPELES_DEL_KIT } from '../video/sonido'
import { CLIENTE, PARTE, crearMemoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'
import { INSUMOS, TRAS_2012 } from './mesa-de-video-t8.test'

describe('cada voz es una ficha con la forma de la biblioteca', () => {
  it('🔴 una ficha por voz, leída del catálogo de voces (no copiada), y todas entran a la biblioteca sin problemas', () => {
    const f = fichasDeVoces()
    expect(f).toHaveLength(BIBLIOTECA_DE_VOCES.length)
    expect(f.map((x) => x.clase).every((c) => c === 'voz')).toBe(true)
    for (const x of f) expect(problemasDeLaFicha(x), x.id).toEqual([])
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio(f))).toEqual([])
  })
  it('🔴 el id: `voz_` + el de la voz, en minúsculas con guion bajo (la biblioteca no admite guiones)', () => {
    expect(idDeLaFichaDeVoz('em_alex')).toBe('voz_em_alex')
    expect(idDeLaFichaDeVoz('piper-sharvard-0')).toBe('voz_piper_sharvard_0')
    // CC6 21:35Z · mayúsculas y bordes raros (hoy no hay, pero el id debe salir igual)
    expect(idDeLaFichaDeVoz('Azure-EC-')).toBe('voz_azure_ec')
    expect(idDeLaFichaDeVoz('__Em--Alex__')).toBe('voz_em_alex')
    expect(new Set(fichasDeVoces().map((x) => x.id)).size).toBe(BIBLIOTECA_DE_VOCES.length)
  })
  it('🔴 si cambia la voz en su catálogo, cambia su ficha (se lee, no se copia)', () => {
    const v = { ...BIBLIOTECA_DE_VOCES[0], descripcion: 'Otra descripción', costo_por_minuto_usd: 0.02, motor: 'openai' } as VozDeLaBiblioteca
    const f = fichaDeVoz(v)
    expect(f.que_es).toBe('Otra descripción')
    expect(f.como_se_ve.join(' ')).toContain('US$ 0.02 por minuto')
    expect(f.fuente).toContain(`\`${v.id}\``)
  })
  it('🔴 una voz sin servicio se puede nombrar, no usar (⛔); una con servicio no lleva ⛔', () => {
    const sin = BIBLIOTECA_DE_VOCES.find((v) => !v.motor)!
    const con = BIBLIOTECA_DE_VOCES.find((v) => v.motor)!
    expect(fichaDeVoz(sin).pide.duro.join(' ')).toContain('⛔')
    expect(fichaDeVoz(con).pide.duro).toEqual([])
  })
})

// CC7 23:33Z / CC6 23:35Z · lo que DICE la ficha es lo que la mesa usa para elegir: si dijera «mujer» de una voz de hombre, se equivocaría sin aviso
describe('🔴 la ficha entera de voces reales (lo que lee la mesa)', () => {
  const voz = (id: string) => fichaDeVoz(BIBLIOTECA_DE_VOCES.find((v) => v.id === id)!)
  const COMUN = { clase: 'voz', pide: { duro: [] as string[], ayuda: ['el texto de la locución, escrito para decirse en voz alta'] } }
  const SIN_SERVICIO = '⛔ todavía no está conectada a ningún servicio: se puede nombrar, no se puede usar'
  it('gratis, hombre, madura, con claridad medida (Santa · Kokoro)', () => {
    expect(voz('em_santa')).toEqual({
      ...COMUN, id: 'voz_em_santa', nombre: 'Voz · Santa', que_es: 'Hombre, voz grave y cálida.', que_logra: ['suena locutor', 'suena cálida'],
      como_se_ve: ['hombre, voz madura', 'acento: latino neutro', 'proveedor: Kokoro (gratis) · gratis (corre en nuestra máquina)', 'claridad medida: 1 % de palabras mal oídas en el estudio (30-nov)'],
      ejemplos: ['la locución de un reel en voz «Santa»'], fuente: 'biblioteca de voces (src/lib/voz/biblioteca.ts · `em_santa`)',
    })
  })
  it('mujer, con acento propio, claridad medida y SIN servicio (Daniela · Piper): ⛔', () => {
    expect(voz('piper-daniela')).toEqual({
      ...COMUN, id: 'voz_piper_daniela', nombre: 'Voz · Daniela (Argentina)', que_es: 'Mujer, con acento rioplatense (dice «recibilo»).', que_logra: ['suena narración'],
      como_se_ve: ['mujer, voz adulta', 'acento: Argentina', 'proveedor: Piper (gratis) · gratis (corre en nuestra máquina)', 'claridad medida: 17 % de palabras mal oídas en el estudio (30-nov)'],
      pide: { ...COMUN.pide, duro: [SIN_SERVICIO] },
      ejemplos: ['la locución de un reel en voz «Daniela (Argentina)»'], fuente: 'biblioteca de voces (src/lib/voz/biblioteca.ts · `piper-daniela`)',
    })
  })
  it('de pago por uso, sin claridad medida (Cedar · OpenAI)', () => {
    expect(voz('oa_cedar')).toEqual({
      ...COMUN, id: 'voz_oa_cedar', nombre: 'Voz · Cedar (OpenAI)', que_es: 'Hombre, voz natural de conversación.', que_logra: ['suena narración', 'suena cercana'],
      como_se_ve: ['hombre, voz adulta', 'acento: neutro', `proveedor: OpenAI (de pago por uso) · de pago por uso: ≈ US$ ${OPENAI_TTS_USD_POR_MINUTO} por minuto de audio`, 'claridad sin medir todavía'],
      ejemplos: ['la locución de un reel en voz «Cedar (OpenAI)»'], fuente: 'biblioteca de voces (src/lib/voz/biblioteca.ts · `oa_cedar`)',
    })
  })
  it('con nota, de pago sin precio cargado (Azure): no se dice «gratis»', () => {
    expect(voz('azure-ec')).toEqual({
      ...COMUN, id: 'voz_azure_ec', nombre: 'Voz · Voces de Ecuador', que_es: 'Azure tiene voces con acento ecuatoriano (hombre y mujer).', que_logra: ['suena narración', 'suena locutor'],
      como_se_ve: ['mujer, voz adulta', 'acento: Ecuador', 'proveedor: Azure (de pago) · de pago (precio sin cargar todavía)', 'claridad sin medir todavía', 'Sin probar: necesita cuenta y otro dale.'],
      pide: { ...COMUN.pide, duro: [SIN_SERVICIO] },
      ejemplos: ['la locución de un reel en voz «Voces de Ecuador»'], fuente: 'biblioteca de voces (src/lib/voz/biblioteca.ts · `azure-ec`)',
    })
  })
  it('una voz sin estilos dice «una locución»; ninguna voz de pago dice «gratis»', () => {
    expect(fichaDeVoz({ ...BIBLIOTECA_DE_VOCES[0], estilos: [] }).que_logra).toEqual(['una locución'])
    for (const v of BIBLIOTECA_DE_VOCES.filter((x) => x.grupo === 'de_pago')) expect(fichaDeVoz(v).como_se_ve.join(' '), v.id).not.toContain('gratis (corre')
  })
  it('🔴 Q1 · ninguna voz trae «riesgos»: lo medido y la nota van en «cómo se ve», y la ficha legible no muestra «Riesgos»', () => {
    for (const f of fichasDeVoces()) {
      expect('riesgos' in f, f.id).toBe(false)
      expect(f.como_se_ve.some((x) => /^claridad (medida|sin medir)/.test(x)), f.id).toBe(true)
      expect(fichaLegible(f), f.id).not.toMatch(/riesgos/i)
    }
  })
  it('🔴 las fichas salen en el orden de la biblioteca de voces', () => {
    expect(fichasDeVoces().map((f) => f.id)).toEqual(BIBLIOTECA_DE_VOCES.map((v) => idDeLaFichaDeVoz(v.id)))
  })
})

describe('el interruptor', () => {
  const pl = (v: unknown) => ({ limites: { video: { voces_en_la_biblioteca: v } } }) as never
  it('🔴 solo `true` lo enciende', () => {
    expect(parametrosDelVideo(pl(true)).voces_en_la_biblioteca).toBe(true)
    for (const v of [undefined, false, 'true', 1]) expect(parametrosDelVideo(pl(v)).voces_en_la_biblioteca, String(v)).toBeUndefined()
  })
  it('🔴 apagado, la sección de la biblioteca que recibe la mesa es idéntica a la de hoy', () => {
    expect(seccionDeLaBibliotecaDelEstudio(bibliotecaDelEstudio([]))).toBe(seccionDeLaBibliotecaDelEstudio(bibliotecaDelEstudio()))
  })
})

// el camino REAL: la mesa pide las voces con `pedir_estudio` (la herramienta que ya usa para estilos, cámara, etc.)
describe('🔴 por el camino entero (la mesa pide la clase «voz»)', () => {
  async function pedirVoces(on: boolean) {
    const plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), ...(on ? { voces_en_la_biblioteca: true } : {}) } } } as typeof VIDEO_MESA
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const id = String(a.cuerpo.encargo_id), de = (a.cuerpo.turno as { agente: string }).agente
    const r = await registrarHerramienta(M.P, { herramienta: 'pedir_estudio', encargo_id: id, de, clases: ['voz'], ids: ['voz_em_alex'] })
    expect(r.status).toBe(200)
    return { fichas: String(r.cuerpo.fichas ?? JSON.stringify(r.cuerpo)), turno: String((a.cuerpo.turno as { pedido?: { task?: string } }).pedido?.task ?? '') }
  }
  it('encendido: llegan las voces como fichas, con la ficha entera de la pedida', async () => {
    const { fichas: t, turno } = await pedirVoces(true)
    // el turno de la mesa avisa que hay voces a pedido (cuántas)
    expect(turno).toContain(`- \`voz\` · `)
    expect(turno).toContain(`${BIBLIOTECA_DE_VOCES.length} fichas`)
    expect(t).toContain('`voz_em_alex`')
    expect(t).toContain('**FICHA · Voz · Alex**')
    expect(t).toContain('`voz_oa_marin`')
  })
  // CC7 23:33Z (3) · con voces y un estilo propio en la plantilla, el turno trae las dos clases (la mesa lee `est.video.estilos`, no el catálogo del estudio)
  it('encendido y con un estilo propio en la plantilla: el turno muestra las voces Y el catálogo de estilos de la plantilla', async () => {
    const estilos = [{ clave: 'neon', nombre: 'Neón', receta: 'neon night light' }]
    const plantilla = { ...VIDEO_MESA, limites: { ...VIDEO_MESA.limites, video: { ...(VIDEO_MESA.limites.video as Record<string, unknown>), voces_en_la_biblioteca: true, estilos } } } as typeof VIDEO_MESA
    const M = crearMemoria({ parte: escribirHoja(INSUMOS).texto_md, plantilla })
    M.P.mesa = crearMesaEnMemoria(TRAS_2012)
    const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'F1-S1-ig-r1', dry_run: true, familia: 'video_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
    const turno = String((a.cuerpo.turno as { pedido?: { task?: string } }).pedido?.task ?? '')
    const conLaPlantilla = seccionDeLaBibliotecaDelEstudio(bibliotecaDelEstudio(fichasDeVoces(), parametrosDelVideo(plantilla).estilos))
    expect(conLaPlantilla).not.toBe(seccionDeLaBibliotecaDelEstudio(bibliotecaDelEstudio(fichasDeVoces())))
    expect(turno).toContain(conLaPlantilla)
    expect(turno).toContain('- `voz` · ')
    expect(turno).toContain('- `estilo` · ')
  })
  it('apagado: no hay voces en la biblioteca', async () => {
    const { fichas: t, turno } = await pedirVoces(false)
    expect(turno).toContain('## Biblioteca del estudio')
    expect(turno).not.toContain(`- \`voz\` · `)
    expect(t).not.toContain('**FICHA · Voz · Alex**')
    expect(t).toContain('`voz_em_alex`: no consta en la biblioteca.')
  })
})

/**
 * LA GUARDIANA (Lenovo 22:55Z): todo catálogo de efectos sonoros, música, textos animados o voces sale como fichas de la biblioteca, con la misma forma.
 * Si alguien suma un catálogo nuevo o una receta nueva sin su ficha, esta prueba cae. Lo que todavía no tiene puente va en PENDIENTES, con su dueño.
 */
describe('🔴 la guardiana de las bibliotecas nuevas', () => {
  const todas = bibliotecaDelEstudio(fichasDeVoces())
  const ids = new Set(todas.map((f) => f.id))
  it('textos animados y efectos visuales: cada receta del catálogo de efectos tiene su ficha (clase efecto)', () => {
    for (const e of CATALOGO_DE_EFECTOS) {
      expect(ids.has(e.id), e.id).toBe(true)
      expect(todas.find((f) => f.id === e.id)!.clase).toBe('efecto')
    }
  })
  it('voces: cada voz del catálogo de voces tiene su ficha (clase voz)', () => {
    for (const v of BIBLIOTECA_DE_VOCES) expect(ids.has(idDeLaFichaDeVoz(v.id)), v.id).toBe(true)
  })
  // efectos sonoros: los papeles del kit (CC3 · 22:50Z) entran como fichas después de M6, con esta forma. Música: todavía no hay catálogo (pendiente de Emilio)
  const PENDIENTES: Record<string, { duenio: string; cuantos: number }> = { efectos_sonoros: { duenio: 'CC3, después de M6', cuantos: Object.keys(PAPELES_DEL_KIT).length } }
  it('efectos sonoros: mientras no tengan puente, quedan anotados como pendientes con su dueño (cuando lo tengan, esta prueba pide moverlos arriba)', () => {
    const conFicha = Object.keys(PAPELES_DEL_KIT).filter((p) => ids.has(`sonido_${p.replace(/[^a-z0-9]+/g, '_')}`))
    if (conFicha.length) expect(PENDIENTES.efectos_sonoros, 'los papeles ya tienen ficha: quita «efectos_sonoros» de PENDIENTES y pruébalos arriba').toBeUndefined()
    else expect(PENDIENTES.efectos_sonoros.cuantos).toBe(Object.keys(PAPELES_DEL_KIT).length)
  })
})
