/**
 * SPRINT 3 · M17d · fichas de 3 repositorios de motion (dale de Emilio 30-nov 21:42Z vía Lenovo): estructuras de apertura, estilos visuales y explicativos
 * de Bang Motion, y familias de ilustración de Huashu Art Motion y Claude Drawing. Puro.
 */
import { describe, expect, it } from 'vitest'
import { FICHAS_DE_MOTION, bibliotecaDelEstudio, indiceDeLaBiblioteca, problemasDeLaBiblioteca } from '../biblioteca-del-estudio'

const de = (prefijo: string) => FICHAS_DE_MOTION.filter((f) => f.fuente.startsWith(prefijo))
const APERTURAS = de('Bang Motion (MIT, bangtutorial), estructuras de apertura')
const VISUALES = de('Bang Motion (MIT, bangtutorial), estilos visuales')
const EXPLICATIVOS = de('Bang Motion (MIT, bangtutorial), estilos de video explicativo')
const ILUSTRACION = de('Huashu Art Motion (MIT, Huashu) y Claude Drawing (MIT, cloveric), familia de estilos')

describe('M17d · lo que trae cada repositorio', () => {
  it('🔴 Bang Motion: 17 aperturas (las 19 menos las 2 que se repiten como estilo), 10 estilos visuales y 6 explicativos; 13 familias de ilustración', () => {
    expect(APERTURAS).toHaveLength(17)
    expect(VISUALES).toHaveLength(10)
    expect(EXPLICATIVOS).toHaveLength(6)
    expect(ILUSTRACION).toHaveLength(13)
    expect(FICHAS_DE_MOTION).toHaveLength(17 + 10 + 6 + 13)
  })
  it('🔴 las clases: las aperturas son estructuras; los estilos visuales, explicativos e ilustraciones son estilos', () => {
    for (const f of APERTURAS) expect(f.clase, f.id).toBe('estructura')
    for (const f of [...VISUALES, ...EXPLICATIVOS, ...ILUSTRACION]) expect(f.clase, f.id).toBe('estilo')
  })
  it('🔴 las dos aperturas repetidas quedan en una sola ficha, la de estilo', () => {
    const ids = FICHAS_DE_MOTION.map((f) => f.id)
    expect(ids).toContain('pop_plano_con_fotos')
    expect(ids).toContain('degradado_con_grano')
    expect(APERTURAS.map((f) => f.nombre).join(' ').toLowerCase()).not.toMatch(/pop plano|degradado/)
  })
  it('🔴 entran a la biblioteca sin problemas, con sus parientes en la biblioteca', () => {
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'macro_de_producto')!.parientes).toEqual(['motion_de_producto'])
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'numero_vivo')!.parientes).toEqual(['dato_sobre_la_accion', 'gancho_la_cifra'])
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'cine_oscuro')!.parientes).toEqual(['cine'])
  })
  // 01-dic · 🟡 de CC6 (i4) · las familias de ilustración que declaran parientes los conservan (`ilustracion()` los copia), y el pariente los devuelve
  it('🔴 las familias de ilustración con parientes los conservan: grabado ↔ boceto antiguo y papel ↔ collage', () => {
    const de = (id: string) => FICHAS_DE_MOTION.find((f) => f.id === id)!.parientes
    expect(de('ilustracion_grabado_e_impresion')).toEqual(['explicativo_boceto_antiguo'])
    expect(de('ilustracion_papel_hilo_y_arcilla')).toEqual(['explicativo_collage_de_caricatura'])
    expect(de('explicativo_boceto_antiguo')).toEqual(['ilustracion_grabado_e_impresion'])
    expect(de('explicativo_collage_de_caricatura')).toEqual(['ilustracion_papel_hilo_y_arcilla'])
    // las demás familias no inventan parientes
    const conParientes = FICHAS_DE_MOTION.filter((f) => f.id.startsWith('ilustracion_') && f.parientes).map((f) => f.id)
    expect(conParientes).toEqual(['ilustracion_grabado_e_impresion', 'ilustracion_papel_hilo_y_arcilla'])
    expect(indiceDeLaBiblioteca()).toContain('- `plano_continuo` · Plano continuo (estructura): ')
  })
})

describe('M17d · lo que Lenovo pidió para las familias de ilustración (21:42Z)', () => {
  it('🔴 cada familia: sirve sin material, sus dos ⛔ (no pintar lo real como foto; cifras reales) y el riesgo de comerse la marca', () => {
    for (const f of ILUSTRACION) {
      expect(f.que_logra[0], f.id).toBe('identidad y belleza sin necesidad de material propio: sirve también a quien empieza desde cero')
      expect(f.pide.duro, f.id).toEqual(['no se pinta el producto, el local ni personas reales como si fueran fotos', 'las cifras, siempre reales'])
      expect(f.riesgos[0], f.id).toBe('un estilo demasiado artístico se come la marca')
      expect(f.id, f.id).toMatch(/^ilustracion_/)
    }
  })
  it('🔴 las familias que nombró Lenovo están: tinta, acuarela, grabado, pixel y ukiyo-e', () => {
    const ids = ILUSTRACION.map((f) => f.id)
    for (const id of ['ilustracion_tinta_y_aguada', 'ilustracion_acuarela', 'ilustracion_grabado_e_impresion', 'ilustracion_pixel_y_pantallas_retro', 'ilustracion_ukiyo_e']) expect(ids).toContain(id)
  })
})

describe('M17d · dato real donde la ficha lo necesita', () => {
  it('🔴 las que muestran pantallas del cliente piden su pantalla real; las de producto, el producto real; el número vivo, la cifra real', () => {
    for (const id of ['recorrido_por_la_pantalla', 'ecosistema_de_pantallas', 'recorrido_con_argumentos'])
      expect(FICHAS_DE_MOTION.find((f) => f.id === id)!.pide.duro, id).toEqual(['la pantalla real del producto del cliente: no se inventa una interfaz ni funciones que no tiene'])
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'macro_de_producto')!.pide.duro.join(' ')).toMatch(/producto real/)
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'numero_vivo')!.pide.duro.join(' ')).toMatch(/cifra real/)
    expect(FICHAS_DE_MOTION.find((f) => f.id === 'explicativo_periodismo_visual')!.pide.duro.join(' ')).toMatch(/fuente a la vista/)
  })
  it('🔴 agnósticas y sin franquicias: ningún cliente ni marca de dibujos animados por su nombre', () => {
    const todo = JSON.stringify(FICHAS_DE_MOTION).toLowerCase()
    for (const x of ['náufrago', 'naufrago', 'pérez', 'ghibli', 'kirby', 'pixar', 'rick', 'south park', 'kurzgesagt', 'vox', 'disney', 'shinkai']) expect(todo, x).not.toContain(x)
  })
})
