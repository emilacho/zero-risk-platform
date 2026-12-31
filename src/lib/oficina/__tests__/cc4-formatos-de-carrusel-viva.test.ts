/**
 * 31-dic · ORDEN de Emilio 30-dic (C) · CC4 · C2 · el catálogo de formatos de carrusel, con la ficha «videojuego, mismo personaje», como REFERENCIA
 * (Lenovo 02:30Z: «(a), el piloto de solo referencia»), APAGADO y US$ 0.
 *
 * En seco con la fila VIVA de `carrusel_mesa` (v6, foto GET del 31-dic en `fixtures/`; 0 encargos vivos), con el motor entero:
 *  (1) LO VE: con `limites.formatos_de_carrusel: true`, cada turno de agente de la mesa del carrusel recibe «## Formatos de carrusel (referencia)» con la ficha entera.
 *  (2) LO USA: una propuesta que lo cita en su «Por qué» viaja con su texto, la mesa llega al dueño y la pieza aprobada cierra igual que sin él.
 *  (3) APAGADO (la viva de hoy, `false`, «true» escrito): los turnos son IDÉNTICOS letra por letra a los de hoy. Congelado al abrir: un cambio de la plantilla a mitad no lo mueve.
 *  (4) NO SE CRUZA: la biblioteca de video no lo trae; la ficha cumple la forma de la biblioteca (describe, no ordena).
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { recibirDecisionDelDueno } from '../orquestador'
import type { Plantilla } from '../tipos'
import { ARTEFACTO_PROPUESTAS_IMAGEN } from '../mesa/propuestas-imagen'
import { datos } from '../ayudas'
import { problemasDeLaBiblioteca, fichaLegible } from '../biblioteca-del-estudio/ficha'
import { bibliotecaDelEstudio, seccionDeLaBibliotecaDelEstudio } from '../biblioteca-del-estudio'
import { FORMATOS_DE_CARRUSEL, formatosDeCarruselAlAbrir, formatosDeCarruselEncendidos, seccionDeLosFormatosDeCarrusel } from '../biblioteca-del-estudio/formatos-de-carrusel'
import { CLIENTE, PARTE, crearMemoria, type Memoria } from './memoria'
import { crearMesaEnMemoria } from './mesa-memoria'
import { abrirEncargo } from '../orquestador'
import { TARGET_STEP_PRODUCIR } from '../sobre'
import { BRIEF_CARRUSEL, CITAS_COMPLETAS, LAMINAS_OK, jugar, parteCon, seccionesDeLaminas, type Turno } from './mesa-arnes'

const VIVA = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'carrusel-mesa-viva-v6-2026-12-31-formatos-de-carrusel.json'), 'utf-8')) as Plantilla & { version: number; activo: boolean }
const conLlave = (v: unknown): Plantilla => ({ ...VIVA, limites: { ...VIVA.limites, formatos_de_carrusel: v } as Plantilla['limites'] })
const ENCENDIDA = conLlave(true)
const TITULO = '## Formatos de carrusel (referencia)'
const FICHA = fichaLegible(FORMATOS_DE_CARRUSEL[0])

const propuesta = (i: number, porque: string) => [`# Propuesta ${i + 1} · Camino ${i + 1}`, `Concepto: camino ${i + 1} · Por qué: ${porque}`, seccionesDeLaminas(LAMINAS_OK.map(([r, t, x, img], k) => [r, k === 0 ? `Título ${i + 1}` : t, x, img])), '## Pie', `Pie ${i + 1}.`, '## Etiquetas', '#plato #hoy'].join('\n')
const CITA_DEL_FORMATO = 'uso el formato `videojuego_mismo_personaje`: el mismo personaje del cliente en las cinco láminas, una pose por lámina'
const TEXTO = [propuesta(0, CITA_DEL_FORMATO), propuesta(1, 'el plato se vende solo'), propuesta(2, 'el ritmo corto'), CITAS_COMPLETAS].join('\n')

async function correr(o: { plantilla?: Plantilla; aMitad?: (M: Memoria) => void; aprobar?: string } = {}) {
  const plantilla = JSON.parse(JSON.stringify(o.plantilla ?? ENCENDIDA)) as Plantilla
  const M = crearMemoria({ parte: parteCon(BRIEF_CARRUSEL), plantilla })
  M.P.mesa = crearMesaEnMemoria()
  const a = await abrirEncargo(M.P, { cuerpo: { parte_id: PARTE, brief_id: 'BRF-0100', dry_run: true, familia: 'carrusel_mesa' }, client_id: CLIENTE, target_step_id: TARGET_STEP_PRODUCIR })
  const id = String(a.cuerpo.encargo_id)
  let vistos = 0
  const responder = (t: Turno) => {
    if (vistos++ === 0) o.aMitad?.(M)
    return t.tipo === 'integrar' || t.tipo === 'devolver_citas' ? { texto: TEXTO } : undefined
  }
  const { ultima, turnos } = await jugar(M, id, a, responder)
  const props = (datos(M.encargos.get(id)!.estado_del_motor, ARTEFACTO_PROPUESTAS_IMAGEN)?.propuestas ?? []) as Array<{ id: string; texto?: string }>
  const fin = o.aprobar ? await recibirDecisionDelDueno(M.P, id, { decision: 'aprobar', ronda: 1, propuesta_id: o.aprobar }) : null
  return { M, id, ultima, turnos, props, fin, enc: M.encargos.get(id)! }
}
/** las tareas de los turnos, sin el número de encargo (cada corrida abre uno nuevo) */
const tareasDe = (turnos: Turno[], id: string) => turnos.map((t) => `${t.paso}\n${t.task.split(id).join('<ENC>')}`)

describe('la foto viva (carrusel_mesa v6, GET 31-dic)', () => {
  it('es la fila de hoy: v6, activa, 3 propuestas y SIN la llave (apagada)', () => {
    expect(VIVA).toMatchObject({ familia: 'carrusel_mesa', version: 6, activo: true })
    expect((VIVA.limites as Record<string, unknown>).propuestas).toEqual({ n: 3 })
    expect('formatos_de_carrusel' in VIVA.limites).toBe(false)
  })
})

describe('el catálogo (puro)', () => {
  it('la ficha tiene la forma de la biblioteca y describe, no ordena', () => {
    expect(problemasDeLaBiblioteca(FORMATOS_DE_CARRUSEL)).toEqual([])
    expect(FORMATOS_DE_CARRUSEL.map((f) => f.id)).toEqual(['videojuego_mismo_personaje'])
  })
  it('trae el truco de consistencia entero: mismo personaje, mismo fondo, solo cambia la pose, y el mismo marco con «N/6» y la barra', () => {
    const f = FORMATOS_DE_CARRUSEL[0]
    const todo = [f.que_es, ...f.como_se_ve].join('\n')
    for (const x of ['mismo personaje', 'mismo fondo', 'solo cambia su pose', '«N/6»', 'casilla activa resaltada']) expect(todo).toContain(x)
    expect(f.fuente).toContain('18-ficha.md')
  })
  it('sus ⛔: el personaje del cliente o aprobado por él, y las barras no se inventan', () => {
    const duro = FORMATOS_DE_CARRUSEL[0].pide.duro.join('\n')
    expect(duro).toMatch(/no se inventa una persona real/)
    expect(duro).toMatch(/las barras o puntajes no se inventan/)
  })
  it('no choca con ningún id de la biblioteca del estudio', () => {
    const ids = new Set(bibliotecaDelEstudio().map((f) => f.id))
    for (const f of FORMATOS_DE_CARRUSEL) expect(ids.has(f.id)).toBe(false)
  })
  it('la sección: el título, el aviso de referencia y la ficha entera; vacía sin fichas', () => {
    const s = seccionDeLosFormatosDeCarrusel()
    expect(s.startsWith(`${TITULO}\n`)).toBe(true)
    expect(s).toMatch(/no es una orden/)
    // 31-dic · observación de CC5 y regla de Emilio del 23-dic (bibliotecas: descripción, sin reglas de uso): el aviso no le dice a la mesa qué hacer con la ficha
    expect(s).not.toMatch(/adáptalo|di por qué|sigue con tu idea/)
    // f18 de CC5: la regla de uso con otras palabras tampoco entra; el aviso se compara entero
    expect(s.split('\n')[1]).toBe('Formatos que ya vimos funcionar en otros carruseles. La ficha describe cómo es y qué logra; no es una orden.')
    expect(s).toContain(FICHA)
    expect(seccionDeLosFormatosDeCarrusel([])).toBe('')
  })
  it('al abrir: solo la mesa del carrusel lo congela, y solo con `true`; ninguna otra mesa lo lleva', () => {
    expect(formatosDeCarruselAlAbrir('carrusel', ENCENDIDA.limites)).toEqual({ formatos_de_carrusel: true })
    expect(formatosDeCarruselAlAbrir('carrusel', VIVA.limites)).toEqual({})
    expect(formatosDeCarruselAlAbrir('carrusel', conLlave('true').limites)).toEqual({})
    for (const tipo of ['post', 'kit', 'foto', 'video', 'brief', 'concepto']) expect(formatosDeCarruselAlAbrir(tipo, ENCENDIDA.limites)).toEqual({})
  })
  it('el interruptor: solo `true` exacto', () => {
    expect(formatosDeCarruselEncendidos({ formatos_de_carrusel: true })).toBe(true)
    for (const v of [false, 'true', 1, null, undefined, {}]) expect(formatosDeCarruselEncendidos({ formatos_de_carrusel: v })).toBe(false)
    expect(formatosDeCarruselEncendidos(VIVA.limites)).toBe(false)
    expect(formatosDeCarruselEncendidos(null)).toBe(false)
  })
})

describe('encendido sobre la viva: LO VE y LO USA', () => {
  it('cada turno de agente de la mesa recibe la sección con la ficha entera, una sola vez', async () => {
    const r = await correr()
    expect(r.turnos.length).toBeGreaterThan(2)
    for (const t of r.turnos) {
      expect(t.task.split(TITULO)).toHaveLength(2)
      expect(t.task).toContain(FICHA)
    }
    expect(r.enc.estado_del_motor.artefactos.mesa?.datos).toMatchObject({ formatos_de_carrusel: true })
  })
  it('la propuesta que cita el formato llega al dueño con su texto; la mesa para en el dueño', async () => {
    const r = await correr()
    expect(r.ultima.cuerpo.accion).toBe('esperar_dueno')
    expect(r.props).toHaveLength(3)
    expect(r.props[0].texto).toContain(CITA_DEL_FORMATO)
  })
  it('aprobada la que lo cita, la pieza cierra igual que sin el interruptor', async () => {
    const con = await correr({ aprobar: 'P1' })
    const sin = await correr({ plantilla: VIVA, aprobar: 'P1' })
    expect(con.fin?.cuerpo.accion).toBe(sin.fin?.cuerpo.accion)
    expect(con.enc.estado).toBe(sin.enc.estado)
    expect(con.fin?.cuerpo.accion).not.toBe('fallar')
  })
})

describe('apagado: los turnos de hoy, letra por letra', () => {
  it('la viva de hoy (sin la llave) no trae la sección en ningún turno', async () => {
    const r = await correr({ plantilla: VIVA })
    expect(r.turnos.length).toBeGreaterThan(2)
    for (const t of r.turnos) expect(t.task).not.toContain(TITULO)
    expect(r.enc.estado_del_motor.artefactos.mesa?.datos).not.toHaveProperty('formatos_de_carrusel')
  })
  it('con `false` o con «true» escrito, los turnos son IDÉNTICOS a los de la viva de hoy', async () => {
    const hoy = await correr({ plantilla: VIVA })
    for (const v of [false, 'true']) {
      const r = await correr({ plantilla: conLlave(v) })
      expect(tareasDe(r.turnos, r.id)).toEqual(tareasDe(hoy.turnos, hoy.id))
    }
  })
  it('encendido, los turnos son los de hoy MÁS la sección (nada más cambia)', async () => {
    const hoy = await correr({ plantilla: VIVA })
    const r = await correr()
    expect(tareasDe(r.turnos, r.id).map((t) => t.split(`${seccionDeLosFormatosDeCarrusel()}\n\n`).join('').split(`\n\n${seccionDeLosFormatosDeCarrusel()}`).join(''))).toEqual(tareasDe(hoy.turnos, hoy.id))
  })
})

describe('congelado al abrir', () => {
  it('encendido al abrir y apagado a mitad: los turnos siguen trayendo la sección', async () => {
    const r = await correr({ aMitad: (M) => { M.plantilla!.plantilla = JSON.parse(JSON.stringify(VIVA)) } })
    for (const t of r.turnos) expect(t.task).toContain(TITULO)
  })
  it('apagado al abrir y encendido a mitad: ningún turno la trae', async () => {
    const r = await correr({ plantilla: VIVA, aMitad: (M) => { M.plantilla!.plantilla = JSON.parse(JSON.stringify(ENCENDIDA)) } })
    for (const t of r.turnos) expect(t.task).not.toContain(TITULO)
  })
})

describe('no se cruza', () => {
  it('la biblioteca de video no trae el formato', () => {
    expect(seccionDeLaBibliotecaDelEstudio()).not.toContain('videojuego_mismo_personaje')
    expect(bibliotecaDelEstudio().map((f) => f.id)).not.toContain('videojuego_mismo_personaje')
  })
})
