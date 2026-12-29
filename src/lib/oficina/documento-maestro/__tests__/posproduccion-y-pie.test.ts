// CC5 · documento maestro · secciones 7 (posproducción) y 8 (pie) · US$ 0, respuestas simuladas
import { describe, expect, it } from 'vitest'
import { documentoNuevo, ORIGENES_DEL_RIESGO, type DocumentoMaestro, type FilaDePlano } from '../contrato'
import { CLAVES_DE_POSPRODUCCION, PASOS_DE_POSPRODUCCION, posproduccionDelDocumento } from '../posproduccion'
import { copyVideoDesdeElPie, faltasDelPie, pieDesdeLaMesa } from '../pie'
import { validarDocumento } from '../validar'

const fila = (plano: number, herramienta: string, extra: Partial<FilaDePlano> = {}): FilaDePlano => ({
  plano, encuadre: 'plano medio', movimiento: 'fijo', accion: 'el plato llega a la mesa', duracion_s: 3, dialogo_o_sonido: '', herramienta, insumos: [], referencias: [],
  quien_ejecuta: 'sala', entrega: 'mp4', sigue_a: 'unir', si_falla: 'reintento gratis', ...extra,
})
const doc = (filas: FilaDePlano[], dichos: Array<string | undefined> = []): DocumentoMaestro => {
  const d = documentoNuevo({ tipo_de_pieza: 'video', red: 'instagram', formato: '9:16', duracion_s: 15, idioma: 'es-EC', tope_usd: 45 })
  d.secciones.lista_de_planos = { filas }
  d.secciones.guion = { planos: filas.map((f, i) => ({ numero: f.plano, que_pasa: f.accion, duracion_s: f.duracion_s, ...(dichos[i] ? { se_dice: dichos[i] } : {}) })) }
  return d
}
// lo que hoy SÍ se puede pedir (para medir el orden sin riesgos de por medio)
const TODO_CON_CAMINO = { sin_camino: [] as string[] }

describe('sección 7 · posproducción', () => {
  it('lo mínimo: unir, componer y mirar, en ese orden, sin riesgos', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'A6'), fila(2, 'A6')]))
    expect(r.seccion.pasos).toEqual(['unir', 'composicion', 'mirada'])
    expect(r.riesgos).toEqual([])
    expect(r.detalle.find((d) => d.clave === 'unir')).toMatchObject({ herramienta: 'B1', planos: [], sin_camino: false })
  })

  it('el orden completo sale de lo que cada paso necesita: el sonido antes de unir, los subtítulos después de componer y la mirada al final', () => {
    const d = doc([fila(1, 'C4', { voz: 'locutor grave' }), fila(2, 'C1', { efecto_sonoro: 'whoosh' }), fila(3, 'C2'), fila(4, 'B3')])
    expect(posproduccionDelDocumento(d, TODO_CON_CAMINO).seccion.pasos).toEqual(['voz', 'efectos_sonoros', 'musica', 'unir', 'composicion', 'efectos_visuales', 'subtitulos', 'mirada'])
    expect(CLAVES_DE_POSPRODUCCION).toEqual(PASOS_DE_POSPRODUCCION.map((p) => p.clave))
    expect(PASOS_DE_POSPRODUCCION.map((p) => p.clave)).toEqual(['voz', 'efectos_sonoros', 'musica', 'unir', 'composicion', 'efectos_visuales', 'subtitulos', 'mirada'])
  })

  it('la plantilla que no compone no lleva composición', () => {
    expect(posproduccionDelDocumento(doc([fila(1, 'A6')]), { componer: false }).seccion.pasos).toEqual(['unir', 'mirada'])
  })

  it('el efecto de sonido entra por el campo de la fila aunque la herramienta del plano sea el generador', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'A6'), fila(2, 'A6', { efecto_sonoro: 'golpe' })]), TODO_CON_CAMINO)
    expect(r.detalle.find((d) => d.clave === 'efectos_sonoros')).toMatchObject({ herramienta: 'C1', planos: [2] })
  })

  it('un campo de efecto vacío o con espacios no pide nada', () => {
    expect(posproduccionDelDocumento(doc([fila(1, 'A6', { efecto_sonoro: '  ', voz: '' })])).seccion.pasos).toEqual(['unir', 'composicion', 'mirada'])
  })

  it('lo dicho en el guion pide subtítulos aunque no haya voz en off', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'A6'), fila(2, 'A6')], [undefined, '¡Llegó el encebollado!']))
    expect(r.seccion.pasos).toEqual(['unir', 'composicion', 'subtitulos', 'mirada'])
    expect(r.detalle.find((d) => d.clave === 'subtitulos')).toMatchObject({ herramienta: 'B4', planos: [2], por_que: 'el guion dice algo en un plano' })
  })

  it('la voz trae subtítulos y nombra la herramienta que eligió el director', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'C5', { voz: 'alloy' }), fila(2, 'A6')]), TODO_CON_CAMINO)
    expect(r.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: 'C5', planos: [1] })
    expect(r.detalle.find((d) => d.clave === 'subtitulos')).toMatchObject({ planos: [1], por_que: 'la pieza lleva voz' })
  })

  it.each(['C3', 'C4', 'C5', 'C6'])('cada código de voz (%s) pide voz en off y subtítulos aunque la fila no traiga el campo voz', (codigo) => {
    const r = posproduccionDelDocumento(doc([fila(1, codigo), fila(2, 'A6')]), TODO_CON_CAMINO)
    expect(r.seccion.pasos).toEqual(['voz', 'unir', 'composicion', 'subtitulos', 'mirada'])
    expect(r.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: codigo, planos: [1] })
  })

  it('una voz sin herramienta de voz nombrada no se adivina: herramienta null', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'A6', { voz: 'Santa' })]), TODO_CON_CAMINO)
    expect(r.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: null, sin_camino: false })
  })

  it('dos herramientas de voz distintas: herramienta null (no se elige una)', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'C3'), fila(2, 'C5')]), TODO_CON_CAMINO)
    expect(r.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: null, planos: [1, 2] })
  })

  it('herramienta sin camino (Listado 1): el paso se queda, se marca y va a Riesgos con su reemplazo · no bloquea', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'C4', { voz: 'locutor grave' }), fila(2, 'C2')]))
    expect(r.seccion.pasos).toEqual(['voz', 'musica', 'unir', 'composicion', 'subtitulos', 'mirada'])
    expect(r.detalle.filter((d) => d.sin_camino).map((d) => d.clave)).toEqual(['voz', 'musica'])
    expect(r.riesgos).toEqual([
      { que: 'Voz en off: la herramienta C4 hoy no se puede pedir', origen: 'herramienta_sin_camino', plano: 1, reemplazo: 'la pieza sale sin voz en off; lo dicho va como texto en pantalla' },
      { que: 'Música: la herramienta C2 hoy no se puede pedir', origen: 'herramienta_sin_camino', plano: 2, reemplazo: 'la pieza conserva el audio del clip, sin música propia' },
    ])
  })

  it('voz sin herramienta nombrada: sin camino solo si NINGUNA herramienta de voz lo tiene', () => {
    const d = doc([fila(1, 'A6', { voz: 'Santa' })])
    expect(posproduccionDelDocumento(d).detalle.find((x) => x.clave === 'voz')?.sin_camino).toBe(true)
    expect(posproduccionDelDocumento(d, { sin_camino: ['C3', 'C4', 'C6'] }).detalle.find((x) => x.clave === 'voz')?.sin_camino).toBe(false)
  })

  it('la voz nombrada sin camino va a Riesgos aunque otra voz del paso sí tenga camino', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'C5', { voz: 'alloy' })]), { sin_camino: ['C5'] })
    expect(r.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: 'C5', sin_camino: true })
    const ok = posproduccionDelDocumento(doc([fila(1, 'C3', { voz: 'Santa' })]), { sin_camino: ['C4', 'C5', 'C6'] })
    expect(ok.detalle.find((d) => d.clave === 'voz')).toMatchObject({ herramienta: 'C3', sin_camino: false })
  })

  it('el catálogo vivo manda sobre la foto del Listado 1', () => {
    const r = posproduccionDelDocumento(doc([fila(1, 'A6')]), { sin_camino: ['B2'] })
    expect(r.detalle.find((d) => d.clave === 'composicion')?.sin_camino).toBe(true)
    expect(r.riesgos).toEqual([{ que: 'Composición (textos de cada plano y cierre con la marca): la herramienta B2 hoy no se puede pedir', origen: 'herramienta_sin_camino', reemplazo: 'se entrega el video unido sin textos encima' }])
  })

  it('un documento sin lista de planos ni guion: lo mínimo', () => {
    const d = documentoNuevo({ tipo_de_pieza: 'video', red: 'tiktok', formato: '9:16', duracion_s: null, idioma: 'es-EC', tope_usd: 45 })
    expect(posproduccionDelDocumento(d).seccion.pasos).toEqual(['unir', 'composicion', 'mirada'])
  })

  it('los planos de un paso van sin repetir y en orden', () => {
    const r = posproduccionDelDocumento(doc([fila(3, 'C1'), fila(1, 'A6', { efecto_sonoro: 'pop' }), fila(3, 'C1')]))
    expect(r.detalle.find((d) => d.clave === 'efectos_sonoros')?.planos).toEqual([1, 3])
  })
})

describe('las secciones 7 y 8 contra la validación del contrato (CC1)', () => {
  // 23-dic · ya no hay sección de Riesgos (orden de Emilio): lo que suman la posproducción y el pie son avisos para quien aprueba, fuera del documento
  it('los avisos que suman la posproducción y el pie traen qué y un origen válido, y el documento valida sin ellos', () => {
    const d = doc([fila(1, 'C4', { voz: 'locutor grave' }), fila(2, 'C2')])
    const pos = posproduccionDelDocumento(d)
    expect(pos.riesgos.length).toBe(2)
    d.secciones.posproduccion = pos.seccion
    for (const a of [...pos.riesgos, ...faltasDelPie(null), ...faltasDelPie({ pie_de_foto: 'x', hashtags: ['#a b'] })]) {
      expect(a.que.trim().length).toBeGreaterThan(0)
      expect(ORIGENES_DEL_RIESGO).toContain(a.origen)
    }
    const r = validarDocumento(d)
    expect(r.problemas.filter((x: string) => x.startsWith('10 ·'))).toEqual([])
    expect(Object.keys(d.secciones)).not.toContain('riesgos')
  })
})

describe('sección 8 · pie de foto y hashtags', () => {
  it('el copy_video de la mesa pasa tal cual, recortando espacios', () => {
    expect(pieDesdeLaMesa({ pie_de_foto: '  Encebollado de domingo 🐟  ', hashtags: [' #Encebollado', '#Guayaquil '] })).toEqual({ pie_de_foto: 'Encebollado de domingo 🐟', hashtags: ['#Encebollado', '#Guayaquil'] })
  })

  it('quita hashtags repetidos sin mirar mayúsculas ni el «#», y los vacíos o que no son texto', () => {
    expect(pieDesdeLaMesa({ pie_de_foto: 'x', hashtags: ['#Mar', 'mar', '#MAR', '', '#', 3, null, 'Playas'] })?.hashtags).toEqual(['#Mar', 'Playas'])
  })

  it('sin pie con texto no hay sección 8 (no se inventa)', () => {
    for (const c of [null, undefined, 'texto', [], {}, { pie_de_foto: '   ' }, { pie_de_foto: 5, hashtags: ['#a'] }]) expect(pieDesdeLaMesa(c)).toBeNull()
  })

  it('sin hashtags: lista vacía', () => {
    expect(pieDesdeLaMesa({ pie_de_foto: 'hola' })).toEqual({ pie_de_foto: 'hola', hashtags: [] })
  })

  it('la sección 8 vuelve a la forma que leen los chequeos de hoy, sin compartir la lista', () => {
    const pie = { pie_de_foto: 'hola', hashtags: ['#a'] }
    const cv = copyVideoDesdeElPie(pie)
    expect(cv).toEqual({ pie_de_foto: 'hola', hashtags: ['#a'] })
    cv.hashtags.push('#b')
    expect(pie.hashtags).toEqual(['#a'])
  })

  it('faltas: sin pie → riesgo de dato faltante; hashtags con espacios → riesgo; bien escrito → nada', () => {
    expect(faltasDelPie(null)).toEqual([{ que: 'la pieza no tiene pie de foto', origen: 'falta_dato', reemplazo: 'la mesa escribe el pie antes de mostrar las propuestas' }])
    expect(faltasDelPie({ pie_de_foto: '  ', hashtags: [] })).toHaveLength(1)
    expect(faltasDelPie({ pie_de_foto: 'hola', hashtags: ['#ok', '#mal escrito'] })).toEqual([{ que: 'hashtags con espacios: «#mal escrito»', origen: 'otro', reemplazo: 'escribirlos en una sola palabra' }])
    expect(faltasDelPie({ pie_de_foto: 'hola', hashtags: ['#ok'] })).toEqual([])
  })
})

describe('23-dic (Lenovo 17:05Z) · ya no hay sección de Riesgos', () => {
  it('ningún paso de la posproducción manda su reemplazo a «Riesgos»; la mirada que falta deja un aviso para quien aprueba', () => {
    for (const p of PASOS_DE_POSPRODUCCION) expect(p.reemplazo).not.toMatch(/riesgo/i)
    expect(PASOS_DE_POSPRODUCCION.find((p) => p.clave === 'mirada')?.reemplazo).toBe('la pieza sale sin la mirada automática y con un aviso para quien aprueba')
  })
})
