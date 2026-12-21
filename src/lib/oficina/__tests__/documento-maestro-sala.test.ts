/**
 * SPRINT 5 · noche del 16-dic · CC4 · la sala del documento maestro: cada fila de la sección 5 se vuelve el pedido a su herramienta y la sección 6
 * lleva su estado. Pruebas SIMULADAS (US$ 0): la sala es pura, no llama a nadie. Un caso de práctica escrito a mano y validado con la validación de CC1.
 */
import { describe, expect, it } from 'vitest'
import { CODIGOS_DE_HERRAMIENTA, SIN_CAMINO_SEGUN_EL_LISTADO_1, documentoNuevo, type DocumentoMaestro, type ElementoFijado, type FilaDePlano } from '../documento-maestro/contrato'
import { validarDocumento } from '../documento-maestro/validar'
import {
  CAMINOS_APAGADOS,
  CODIGOS_CON_CAMINO_APAGADO,
  HERRAMIENTAS_DE_PLANO,
  abrirLaSala,
  anotarEnProduccion,
  caminosEncendidos,
  decidirFila,
  pedidosListos,
} from '../documento-maestro/sala'

const FICHA = { tipo_de_pieza: 'reel', grabada_o_generada: 'generada' as const, red: 'instagram', formato: '9:16', duracion_s: 12, idioma: 'es-EC', tope_usd: 6 }
const PLATO: ElementoFijado = { id: 'plato', tipo: 'producto', nombre: 'El plato de la casa', origen: 'material_del_dueno', estado: 'fijada', lamina: 'https://almacen.test/plato.png' }
const LOCAL: ElementoFijado = { id: 'local', tipo: 'lugar', nombre: 'El local', origen: 'material_del_dueno', estado: 'fijada' }

const fila = (x: Partial<FilaDePlano> & Pick<FilaDePlano, 'plano' | 'herramienta'>): FilaDePlano => ({
  encuadre: 'plano detalle', movimiento: 'paneo lento', accion: 'el plato llega', duracion_s: 4, dialogo_o_sonido: 'olas',
  insumos: [{ que: 'toma del plato', origen: 'material_del_dueno', detalle: 'clip del 10-dic' }], referencias: ['plato'],
  quien_ejecuta: 'el editor', entrega: 'clip 9:16 en la carpeta de la pieza', sigue_a: 'unir (B1)', si_falla: 'imagen clave animada', costo_usd_estimado: 0.1,
  ...x,
})

/** un documento de práctica: 3 filas, una con herramienta sin camino (A8 → reemplazo A6) declarada en Riesgos */
const DOC = (): DocumentoMaestro => ({
  ...documentoNuevo(FICHA),
  secciones: {
    ficha: FICHA,
    referencias: { elementos: [PLATO, LOCAL] },
    lista_de_planos: {
      filas: [
        fila({ plano: 3, herramienta: 'C1', referencias: [], insumos: [{ que: 'olas', origen: 'biblioteca' }], efecto_sonoro: 'olas suaves' }),
        fila({ plano: 1, herramienta: 'D3', referencias: ['plato', 'local'] }),
        fila({ plano: 2, herramienta: 'A8', reemplazo: 'A6', voz: 'cálida' }),
      ],
    },
    riesgos: { items: [{ que: 'Kling o3 hoy no se puede pedir', origen: 'herramienta_sin_camino', plano: 2, reemplazo: 'A6' }] },
  },
})

describe('las herramientas de la sala', () => {
  it('todas las de plano son códigos del Listado 1; los 7 caminos apagados son exactamente A8, A10, A11, A13, C3, C4 y C5, y hoy no tienen camino', () => {
    for (const c of Object.keys(HERRAMIENTAS_DE_PLANO)) expect(CODIGOS_DE_HERRAMIENTA, c).toContain(c)
    expect([...CODIGOS_CON_CAMINO_APAGADO].sort()).toEqual(['A10', 'A11', 'A13', 'A8', 'C3', 'C4', 'C5'])
    for (const c of CODIGOS_CON_CAMINO_APAGADO) {
      expect(SIN_CAMINO_SEGUN_EL_LISTADO_1, c).toContain(c)
      expect(HERRAMIENTAS_DE_PLANO[c], c).toBeDefined()
    }
  })
  it('las de la pieza entera, las guías y las partes fijas no son el pedido de un plano', () => {
    for (const c of ['B5', 'B6', 'B8', 'B9', 'B10', 'B11', 'B13', 'A12', 'C7', 'C9', 'D8', 'E1', 'E2', 'F1', 'F5']) {
      const d = decidirFila(fila({ plano: 1, herramienta: c, referencias: [] }), [])
      expect(d.decision, c).toBe('no_se_pide')
      if (d.decision === 'no_se_pide') expect(d.motivo, c).toContain('no es la herramienta de un plano')
    }
  })
})

describe('🔑 una fila se vuelve el pedido a su herramienta', () => {
  it('con camino hoy: el pedido trae la fila tal cual, el tipo, quién la ejecuta y las referencias con su lámina', () => {
    const d = decidirFila(fila({ plano: 1, herramienta: 'D3', referencias: ['plato', 'local'], efecto_sonoro: 'olas suaves', cantidad: 2 }), [PLATO, LOCAL])
    expect(d).toEqual({
      plano: 1, decision: 'pedir',
      pedido: {
        plano: 1, herramienta: 'D3', de_la_fila: 'D3', por_reemplazo: false, reemplazo_detalle: null, camino: 'hoy', tipo: 'montaje', por: 'agente',
        instruccion: 'plano detalle · paneo lento · el plato llega · olas', segundos: 4, cantidad: 2,
        referencias: [{ id: 'plato', nombre: 'El plato de la casa', lamina: 'https://almacen.test/plato.png', imagenes: [], solo_descripcion: false }, { id: 'local', nombre: 'El local', lamina: null, imagenes: [], solo_descripcion: false }],
        insumos: [{ que: 'toma del plato', origen: 'material_del_dueno', detalle: 'clip del 10-dic' }],
        efecto_sonoro: 'olas suaves', voz: null, entrega: 'clip 9:16 en la carpeta de la pieza', sigue_a: 'unir (B1)', si_falla: 'imagen clave animada', costo_usd_estimado: 0.1,
      },
    })
  })
  it('cantidad por omisión 1; voz y efecto vacíos van como null; la instrucción salta lo vacío', () => {
    const d = decidirFila(fila({ plano: 4, herramienta: 'A1', referencias: [], dialogo_o_sonido: '  ', voz: ' ', efecto_sonoro: '' }), [])
    if (d.decision !== 'pedir') throw new Error(d.decision)
    expect(d.pedido).toMatchObject({ tipo: 'imagen', por: 'proveedor', cantidad: 1, voz: null, efecto_sonoro: null, instruccion: 'plano detalle · paneo lento · el plato llega' })
    expect('detalle' in d.pedido).toBe(false)
  })
})

describe('🔑 herramienta sin camino', () => {
  it('APAGADO (por omisión): se pide con el reemplazo del director, y queda dicho', () => {
    const d = decidirFila(fila({ plano: 2, herramienta: 'A8', reemplazo: ' A6 ', reemplazo_detalle: 'la toma se genera entera en vez de editarla' }), [PLATO])
    if (d.decision !== 'pedir') throw new Error(d.decision)
    expect(d.pedido).toMatchObject({ herramienta: 'A6', de_la_fila: 'A8', por_reemplazo: true, reemplazo_detalle: 'la toma se genera entera en vez de editarla', camino: 'hoy', tipo: 'video', por: 'proveedor' })
    expect('detalle' in d.pedido).toBe(false)
  })
  it('ENCENDIDO en la plantilla: se pide por su camino, con lo que ese servicio necesita', () => {
    const d = decidirFila(fila({ plano: 2, herramienta: 'A8', reemplazo: 'A6', reemplazo_detalle: 'generar la toma' }), [PLATO], { encendidos: new Set(['A8']) })
    if (d.decision !== 'pedir') throw new Error(d.decision)
    // por su camino, el detalle del reemplazo no viaja: no se usa
    expect(d.pedido).toMatchObject({ herramienta: 'A8', de_la_fila: 'A8', por_reemplazo: false, reemplazo_detalle: null, camino: 'camino_encendido', tipo: 'editar_video' })
    expect(d.pedido.detalle).toEqual({ servicio: 'Higgsfield · Kling o3', clip: 'toma del plato (clip del 10-dic)' })
  })
  it('encendido pero a la fila le falta el insumo de su camino: no se pide a medias (aunque tenga reemplazo)', () => {
    const d = decidirFila(fila({ plano: 2, herramienta: 'A10', reemplazo: 'A6', referencias: [], insumos: [{ que: 'idea', origen: 'manual' }] }), [], { encendidos: new Set(['A10']) })
    expect(d).toEqual({ plano: 2, decision: 'no_se_pide', motivo: 'A10 encendido, pero a la fila le falta la foto real del producto o del personaje' })
  })
  it('cada camino apagado arma su detalle o dice qué le falta', () => {
    const conTodo = fila({
      plano: 1, herramienta: 'X', voz: 'grave', dialogo_o_sonido: 'Aquí se come como en casa',
      insumos: [{ que: 'paleta', origen: 'manual', detalle: 'colores de marca' }, { que: 'foto del plato', origen: 'material_del_dueno' }, { que: 'modelo del plato', origen: 'creado', quien_crea: { quien: 'A10', como: 'desde la foto' } }],
    })
    expect(CAMINOS_APAGADOS.A8(conTodo)).toEqual({ ok: true, detalle: { servicio: 'Higgsfield · Kling o3', clip: 'foto del plato' } })
    expect(CAMINOS_APAGADOS.A10(conTodo)).toEqual({ ok: true, detalle: { servicio: 'fal · 3D desde foto', foto: 'foto del plato' } })
    expect(CAMINOS_APAGADOS.A11(conTodo)).toEqual({ ok: true, detalle: { servicio: 'fal · animar el 3D', modelo_3d: 'modelo del plato' } })
    expect(CAMINOS_APAGADOS.A13(conTodo)).toEqual({ ok: true, detalle: { servicio: 'render · pintura acuarela', paleta: 'paleta (colores de marca)' } })
    expect(CAMINOS_APAGADOS.C3(conTodo)).toEqual({ ok: true, detalle: { servicio: 'voz · Kokoro', texto: 'Aquí se come como en casa', voz: 'grave' } })
    expect(CAMINOS_APAGADOS.C4(conTodo)).toEqual({ ok: true, detalle: { servicio: 'voz-fija · Chatterbox', texto: 'Aquí se come como en casa', voz: 'grave' } })
    expect(CAMINOS_APAGADOS.C5({ ...conTodo, voz: undefined })).toEqual({ ok: true, detalle: { servicio: 'OpenAI · voz', texto: 'Aquí se come como en casa', voz: null } })
    const vacia = fila({ plano: 1, herramienta: 'X', dialogo_o_sonido: ' ', insumos: [{ que: 'algo', origen: 'tendencias' }] })
    expect(CAMINOS_APAGADOS.A8(vacia)).toEqual({ ok: false, falta: 'el clip que se edita (del dueño o generado)' })
    expect(CAMINOS_APAGADOS.A10(vacia)).toEqual({ ok: false, falta: 'la foto real del producto o del personaje' })
    expect(CAMINOS_APAGADOS.A11(vacia)).toEqual({ ok: false, falta: 'el modelo 3D que se anima' })
    expect(CAMINOS_APAGADOS.A13(vacia)).toEqual({ ok: false, falta: 'la paleta del manual de marca' })
    for (const c of ['C3', 'C4', 'C5']) expect(CAMINOS_APAGADOS[c](vacia), c).toEqual({ ok: false, falta: 'el texto que dice la voz' })
    // A10 sale SOLO de una foto real; A11, de lo creado antes que del dueño
    expect(CAMINOS_APAGADOS.A10(fila({ plano: 1, herramienta: 'X', insumos: [{ que: 'render', origen: 'creado', quien_crea: { quien: 'a', como: 'b' } }] })).ok).toBe(false)
  })
  it('una herramienta sin camino que NO es de los 7 no se enciende: va por su reemplazo', () => {
    const d = decidirFila(fila({ plano: 1, herramienta: 'A5', reemplazo: 'A1', referencias: [] }), [], { encendidos: new Set(['A5']) })
    if (d.decision !== 'pedir') throw new Error(d.decision)
    expect(d.pedido).toMatchObject({ herramienta: 'A1', por_reemplazo: true, camino: 'hoy' })
  })
  it('sin reemplazo, con un reemplazo que tampoco se puede pedir o que no es un código: no se pide (no se inventa uno)', () => {
    for (const reemplazo of [undefined, '', 'A12', 'C2', 'imagen fija', 'B8']) {
      const d = decidirFila(fila({ plano: 2, herramienta: 'A8', reemplazo, referencias: [] }), [])
      expect(d.decision, String(reemplazo)).toBe('no_se_pide')
      if (d.decision === 'no_se_pide') expect(d.motivo).toContain('A8 hoy no se puede pedir')
    }
  })
  it('el catálogo vivo manda sobre la foto del Listado 1', () => {
    const hoy = decidirFila(fila({ plano: 2, herramienta: 'A8', reemplazo: 'A6' }), [PLATO], { sinCamino: [] })
    if (hoy.decision !== 'pedir') throw new Error(hoy.decision)
    expect(hoy.pedido).toMatchObject({ herramienta: 'A8', por_reemplazo: false, camino: 'hoy' })
    const cayo = decidirFila(fila({ plano: 1, herramienta: 'D3', reemplazo: 'A6' }), [PLATO], { sinCamino: ['D3'] })
    if (cayo.decision !== 'pedir') throw new Error(cayo.decision)
    expect(cayo.pedido).toMatchObject({ herramienta: 'A6', de_la_fila: 'D3', por_reemplazo: true })
  })
})

describe('🔴 las referencias se fijan antes de pedir', () => {
  it('🔑 estados de CC3: solo_descripcion deja pedir sin lámina; sin_permiso frena como falta_material', () => {
    const cuadro: ElementoFijado = { id: 'cuadro', tipo: 'producto', nombre: 'Un cuadro creado', origen: 'creado', quien_crea: { quien: 'A1', como: 'por su descripción' }, estado: 'solo_descripcion', lamina: 'https://x.test/no-se-usa.png', imagenes: ['https://x.test/tampoco.png'] }
    const conImagenes: ElementoFijado = { ...PLATO, imagenes: ['https://almacen.test/plato-2.png'] }
    const d = decidirFila(fila({ plano: 1, herramienta: 'A1', referencias: ['plato', 'cuadro'] }), [conImagenes, cuadro])
    if (d.decision !== 'pedir') throw new Error(d.decision)
    expect(d.pedido.referencias).toEqual([
      { id: 'plato', nombre: 'El plato de la casa', lamina: 'https://almacen.test/plato.png', imagenes: ['https://almacen.test/plato-2.png'], solo_descripcion: false },
      { id: 'cuadro', nombre: 'Un cuadro creado', lamina: null, imagenes: [], solo_descripcion: true },
    ])
    const dueno: ElementoFijado = { id: 'dueno', tipo: 'personaje', nombre: 'El dueño', origen: 'material_del_dueno', persona_real: true, estado: 'sin_permiso' }
    expect(decidirFila(fila({ plano: 2, herramienta: 'A6', referencias: ['dueno'] }), [dueno])).toEqual({ plano: 2, decision: 'espera', espera: ['dueno: sin_permiso'] })
  })
  it('si una referencia del plano está por generar, le falta material, no tiene estado o no existe: la fila espera', () => {
    const els: ElementoFijado[] = [PLATO, { ...LOCAL, estado: 'por_generar' }, { id: 'dueno', tipo: 'personaje', nombre: 'El dueño', origen: 'material_del_dueno', estado: 'falta_material' }, { id: 'mar', tipo: 'lugar', nombre: 'El mar', origen: 'material_del_dueno' }]
    const d = decidirFila(fila({ plano: 1, herramienta: 'A6', referencias: ['plato', 'local', 'dueno', 'mar', 'faro'] }), els)
    expect(d).toEqual({ plano: 1, decision: 'espera', espera: ['local: por_generar', 'dueno: falta_material', 'mar: sin fijar', 'faro: no está en la sección 3'] })
  })
})

describe('🔑 abrir la sala: la sección 6', () => {
  it('el documento de práctica pasa la validación de CC1 y la sala lo pide en orden de plano', () => {
    const doc = DOC()
    expect(validarDocumento(doc)).toMatchObject({ ok: true, problemas: [] })
    const sala = abrirLaSala(doc)
    expect(sala.decisiones.map((d) => [d.plano, d.decision, d.decision === 'pedir' ? d.pedido.herramienta : null])).toEqual([[1, 'pedir', 'D3'], [2, 'pedir', 'A6'], [3, 'pedir', 'C1']])
    expect(sala.produccion).toEqual({ filas: [1, 2, 3].map((plano) => ({ plano, estado: 'pendiente', resultado: null })) })
    expect(pedidosListos(sala).map((p) => p.plano)).toEqual([1, 2, 3])
  })
  it('la fila que espera queda pendiente con el motivo y no sale en los pedidos listos; la que no se pide queda fallida', () => {
    const doc = DOC()
    doc.secciones.referencias = { elementos: [PLATO, { ...LOCAL, estado: 'por_generar' }] }
    doc.secciones.lista_de_planos!.filas.push(fila({ plano: 4, herramienta: 'C7', referencias: [] }))
    const sala = abrirLaSala(doc, { encendidos: caminosEncendidos({ caminos_de_la_sala: ['A8'] }) })
    expect(sala.produccion.filas).toEqual([
      { plano: 1, estado: 'pendiente', resultado: 'espera la referencia: local: por_generar' },
      { plano: 2, estado: 'pendiente', resultado: null },
      { plano: 3, estado: 'pendiente', resultado: null },
      { plano: 4, estado: 'fallida', resultado: 'C7 no es la herramienta de un plano (es de la pieza entera, una guía o una parte fija)' },
    ])
    expect(pedidosListos(sala).map((p) => [p.plano, p.herramienta, p.camino])).toEqual([[2, 'A8', 'camino_encendido'], [3, 'C1', 'hoy']])
  })
  it('sin lista de planos: nada que pedir', () => {
    expect(abrirLaSala(documentoNuevo(FICHA))).toEqual({ decisiones: [], produccion: { filas: [] } })
  })
})

describe('el interruptor de los caminos', () => {
  it('APAGADO salvo que la plantilla nombre el camino en `caminos_de_la_sala`; solo cuentan los 7', () => {
    for (const l of [undefined, null, {}, [], { caminos_de_la_sala: 'A8' }, { caminos_de_la_sala: true }, { caminos_de_la_sala: { A8: true } }]) expect([...caminosEncendidos(l)], JSON.stringify(l)).toEqual([])
    expect([...caminosEncendidos({ caminos_de_la_sala: ['A8', 'C4', 'A5', 'A6', 8, null] })]).toEqual(['A8', 'C4'])
  })
})

describe('🔑 la sección 6 solo avanza', () => {
  const abierta = () => abrirLaSala(DOC()).produccion
  it('pendiente → pedida → hecha, con el costo real y dónde quedó', () => {
    const p0 = abierta()
    const a = anotarEnProduccion(p0, 2, { tipo: 'pedida' })
    if (!a.ok) throw new Error(a.error)
    const b = anotarEnProduccion(a.produccion, 2, { tipo: 'hecha', costo_usd_real: 0.42, resultado: 'https://almacen.test/2.mp4' })
    if (!b.ok) throw new Error(b.error)
    expect(b.produccion.filas[1]).toEqual({ plano: 2, estado: 'hecha', costo_usd_real: 0.42, resultado: 'https://almacen.test/2.mp4' })
    // no toca lo anterior ni las demás filas
    expect(p0.filas[1]).toEqual({ plano: 2, estado: 'pendiente', resultado: null })
    expect(b.produccion.filas[0]).toEqual(p0.filas[0])
  })
  it('fallida desde pendiente o desde pedida, con motivo; el costo real es opcional', () => {
    const p = abierta()
    expect(anotarEnProduccion(p, 1, { tipo: 'fallida', resultado: 'sin material' })).toEqual({ ok: true, produccion: { filas: [{ plano: 1, estado: 'fallida', resultado: 'sin material' }, p.filas[1], p.filas[2]] } })
    const a = anotarEnProduccion(p, 1, { tipo: 'pedida' })
    if (!a.ok) throw new Error(a.error)
    const f = anotarEnProduccion(a.produccion, 1, { tipo: 'fallida', resultado: 'el proveedor rechazó', costo_usd_real: 0 })
    expect(f.ok && f.produccion.filas[0]).toEqual({ plano: 1, estado: 'fallida', resultado: 'el proveedor rechazó', costo_usd_real: 0 })
  })
  it('🔴 no salta, no reabre y no acepta datos malos', () => {
    const p = abierta()
    expect(anotarEnProduccion(p, 1, { tipo: 'hecha', costo_usd_real: 0, resultado: 'x' })).toEqual({ ok: false, error: 'el plano 1 está pendiente: no pasa a hecha' })
    expect(anotarEnProduccion(p, 9, { tipo: 'pedida' })).toEqual({ ok: false, error: 'el plano 9 no está en la producción' })
    const a = anotarEnProduccion(p, 1, { tipo: 'pedida' })
    if (!a.ok) throw new Error(a.error)
    expect(anotarEnProduccion(a.produccion, 1, { tipo: 'pedida' })).toEqual({ ok: false, error: 'el plano 1 está pedida: no pasa a pedida' })
    for (const c of [-1, Number.NaN, Number.POSITIVE_INFINITY]) expect(anotarEnProduccion(a.produccion, 1, { tipo: 'hecha', costo_usd_real: c, resultado: 'x' }), String(c)).toEqual({ ok: false, error: 'el plano 1: costo real no válido' })
    expect(anotarEnProduccion(a.produccion, 1, { tipo: 'hecha', costo_usd_real: 0, resultado: ' ' })).toEqual({ ok: false, error: 'el plano 1: hecha sin decir dónde quedó' })
    expect(anotarEnProduccion(a.produccion, 1, { tipo: 'fallida', resultado: '' })).toEqual({ ok: false, error: 'el plano 1: fallida sin motivo' })
    expect(anotarEnProduccion(a.produccion, 1, { tipo: 'fallida', resultado: 'x', costo_usd_real: -2 })).toEqual({ ok: false, error: 'el plano 1: costo real no válido' })
    const h = anotarEnProduccion(a.produccion, 1, { tipo: 'hecha', costo_usd_real: 0, resultado: 'x' })
    if (!h.ok) throw new Error(h.error)
    for (const ev of [{ tipo: 'pedida' }, { tipo: 'fallida', resultado: 'x' }, { tipo: 'hecha', costo_usd_real: 0, resultado: 'y' }] as const)
      expect(anotarEnProduccion(h.produccion, 1, ev).ok, ev.tipo).toBe(false)
  })
  it('🔴 fallida o hecha con motivo vacío o de solo espacios → error (x17 de CC7)', () => {
    const p = abierta()
    for (const r of ['', '   ', String.fromCharCode(10, 9, 32)]) {
      expect(anotarEnProduccion(p, 1, { tipo: 'fallida', resultado: r }), JSON.stringify(r)).toEqual({ ok: false, error: 'el plano 1: fallida sin motivo' })
      const a = anotarEnProduccion(p, 1, { tipo: 'pedida' })
      if (!a.ok) throw new Error(a.error)
      expect(anotarEnProduccion(a.produccion, 1, { tipo: 'fallida', resultado: r }), JSON.stringify(r)).toEqual({ ok: false, error: 'el plano 1: fallida sin motivo' })
      expect(anotarEnProduccion(a.produccion, 1, { tipo: 'hecha', costo_usd_real: 0, resultado: r }), JSON.stringify(r)).toEqual({ ok: false, error: 'el plano 1: hecha sin decir dónde quedó' })
    }
  })
  it('una fila pedida ya no sale en los pedidos listos', () => {
    const sala = abrirLaSala(DOC())
    const a = anotarEnProduccion(sala.produccion, 1, { tipo: 'pedida' })
    if (!a.ok) throw new Error(a.error)
    expect(pedidosListos({ ...sala, produccion: a.produccion }).map((p) => p.plano)).toEqual([2, 3])
  })
})
