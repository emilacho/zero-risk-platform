/**
 * SPRINT 3 · M17f · fichas «Cámara y lente» (dale de Emilio vía Lenovo 01-dic 07:35Z): 6 cuerpos de cámara, 11 lentes, 6 focales y 3 aperturas del
 * Cinema Studio de open-higgsfield-ai (MIT). Puro.
 */
import { describe, expect, it } from 'vitest'
import {
  CLASES_SIEMPRE, FICHAS_DE_CAMARA, bibliotecaDelEstudio, fichaLegiblePorId, problemasDeLaBiblioteca, respuestaDelEstudio, seccionDeLaBibliotecaDelEstudio,
} from '../biblioteca-del-estudio'

const del = (grupo: string) => FICHAS_DE_CAMARA.filter((f) => f.fuente === `Cinema Studio de open-higgsfield-ai (MIT, sunnychase), ${grupo}`)
const CAMARAS = del('cuerpos de cámara'), LENTES = del('lentes'), FOCALES = del('focales'), APERTURAS = del('aperturas')
const enElPedido = (id: string) => FICHAS_DE_CAMARA.find((f) => f.id === id)!.como_se_ve.find((x) => x.startsWith('en el pedido de imagen: '))

describe('M17f · lo que trae la fuente', () => {
  it('🔴 6 cámaras, 11 lentes, 6 focales y 3 aperturas, todas de la clase «cámara y lente» y con la fuente citada', () => {
    expect([CAMARAS.length, LENTES.length, FOCALES.length, APERTURAS.length]).toEqual([6, 11, 6, 3])
    expect(FICHAS_DE_CAMARA).toHaveLength(26)
    for (const f of FICHAS_DE_CAMARA) expect(f.clase, f.id).toBe('camara')
  })
  it('🔴 las focales son las de la fuente (8 a 85 mm) y las aperturas f/1.4, f/4 y f/11', () => {
    expect(FOCALES.map((f) => f.id)).toEqual(['focal_8mm', 'focal_14mm', 'focal_24mm', 'focal_35mm', 'focal_50mm', 'focal_85mm'])
    expect(APERTURAS.map((f) => f.id)).toEqual(['diafragma_f1_4', 'diafragma_f4', 'diafragma_f11'])
  })
  it('🔴 cada ficha lleva las palabras exactas que la fuente agrega al pedido de imagen', () => {
    for (const f of FICHAS_DE_CAMARA) expect(enElPedido(f.id), f.id).toMatch(/^en el pedido de imagen: «.+»$/)
    expect(enElPedido('camara_pelicula_16mm')).toBe('en el pedido de imagen: «shot on a classic 16mm film camera»')
    expect(enElPedido('camara_digital_s35_estudio')).toBe('en el pedido de imagen: «shot on a Super 35 studio digital camera»')
    expect(enElPedido('lente_anamorfico_clasico')).toBe('en el pedido de imagen: «using a classic anamorphic lens»')
    expect(enElPedido('lente_filtro_halation')).toBe('en el pedido de imagen: «using a halation diffusion filter»')
    expect(enElPedido('lente_macro_extremo')).toBe('en el pedido de imagen: «using an extreme macro lens»')
    expect(enElPedido('lente_prime_nitido_clinico')).toBe('en el pedido de imagen: «using an ultra-sharp clinical prime lens»')
    expect(enElPedido('focal_35mm')).toBe('en el pedido de imagen: «at 35mm (natural cinematic perspective)»')
    expect(enElPedido('focal_85mm')).toBe('en el pedido de imagen: «at 85mm (classic portrait perspective)»')
    expect(enElPedido('diafragma_f1_4')).toBe('en el pedido de imagen: «aperture f/1.4, shallow depth of field, creamy bokeh»')
    expect(enElPedido('diafragma_f11')).toBe('en el pedido de imagen: «aperture f/11, deep focus clarity, sharp foreground to background»')
    for (const f of CAMARAS) expect(enElPedido(f.id), f.id).toMatch(/^en el pedido de imagen: «shot on a /)
    for (const f of LENTES) expect(enElPedido(f.id), f.id).toMatch(/^en el pedido de imagen: «using an? /)
  })
  // 01-dic · c12 de CC5 (#1323, vivo aceptado): solo 10 de los 26 textos estaban fijados palabra por palabra. Aquí van los 26, copiados de
  // `CAMERA_MAP`, `LENS_MAP`, `FOCAL_PERSPECTIVE` y `APERTURE_EFFECT` de la fuente (commit 3364a34), con «an» delante de vocal
  it('🔴 los 26 textos para la imagen, palabra por palabra, tal como los arma la fuente', () => {
    const EXACTOS: Record<string, string> = {
      camara_digital_modular_8k: 'shot on a modular 8K digital cinema camera',
      camara_digital_full_frame: 'shot on a full-frame digital cinema camera',
      camara_pelicula_70mm: 'shot on a grand format 70mm film camera',
      camara_digital_s35_estudio: 'shot on a Super 35 studio digital camera',
      camara_pelicula_16mm: 'shot on a classic 16mm film camera',
      camara_digital_gran_formato: 'shot on a premium large-format digital cinema camera',
      lente_basculante_creativo: 'using a creative tilt lens effect',
      lente_anamorfico_compacto: 'using a compact anamorphic lens',
      lente_macro_extremo: 'using an extreme macro lens',
      lente_prime_cine_70s: 'using a 1970s cinema prime lens',
      lente_anamorfico_clasico: 'using a classic anamorphic lens',
      lente_prime_moderno_premium: 'using a premium modern prime lens',
      lente_prime_calido: 'using a warm-toned cinema prime lens',
      lente_bokeh_en_remolino: 'using a swirl bokeh portrait lens',
      lente_prime_vintage: 'using a vintage prime lens',
      lente_filtro_halation: 'using a halation diffusion filter',
      lente_prime_nitido_clinico: 'using an ultra-sharp clinical prime lens',
      focal_8mm: 'at 8mm (ultra-wide perspective)',
      focal_14mm: 'at 14mm (wide-angle perspective)',
      focal_24mm: 'at 24mm (wide-angle dynamic perspective)',
      focal_35mm: 'at 35mm (natural cinematic perspective)',
      focal_50mm: 'at 50mm (standard portrait perspective)',
      focal_85mm: 'at 85mm (classic portrait perspective)',
      diafragma_f1_4: 'aperture f/1.4, shallow depth of field, creamy bokeh',
      diafragma_f4: 'aperture f/4, balanced depth of field',
      diafragma_f11: 'aperture f/11, deep focus clarity, sharp foreground to background',
    }
    expect(Object.fromEntries(FICHAS_DE_CAMARA.map((f) => [f.id, enElPedido(f.id)]))).toEqual(
      Object.fromEntries(Object.entries(EXACTOS).map(([id, t]) => [id, `en el pedido de imagen: «${t}»`])),
    )
  })
  it('🔴 cada ficha avisa que el modelo interpreta las palabras (look, no física exacta)', () => {
    for (const f of FICHAS_DE_CAMARA) expect(f.riesgos.at(-1), f.id).toBe('el modelo de imagen interpreta las palabras: da el look, no la física exacta de esa cámara o lente')
  })
})

describe('M17f · ⛔ solo donde toca el material real del cliente', () => {
  it('🔴 el macro y el lente clínico piden el producto real; el retrato en remolino y el 85 mm, la persona real; el resto no lleva ⛔', () => {
    const conDuro = Object.fromEntries(FICHAS_DE_CAMARA.filter((f) => f.pide.duro.length).map((f) => [f.id, f.pide.duro]))
    const producto = ['el producto que se ve de cerca es el real del cliente: no se inventan su textura, sus detalles ni su etiqueta']
    const persona = ['si es una persona real del cliente, su foto real: no se inventa su cara']
    expect(conDuro).toEqual({ lente_macro_extremo: producto, lente_prime_nitido_clinico: producto, lente_bokeh_en_remolino: persona, focal_85mm: persona })
  })
})

describe('M17f · en la biblioteca y en el turno', () => {
  it('🔴 entran sin problemas, con parientes que existen y sin ids repetidos', () => {
    expect(problemasDeLaBiblioteca(bibliotecaDelEstudio())).toEqual([])
    expect(FICHAS_DE_CAMARA.find((f) => f.id === 'lente_macro_extremo')!.parientes).toEqual(['macro_de_producto', 'lente_prime_nitido_clinico'])
  })
  it('🔴 los parientes dentro del grupo se devuelven: si A nombra a B (del grupo), B nombra a A', () => {
    const ids = new Set(FICHAS_DE_CAMARA.map((f) => f.id))
    for (const f of FICHAS_DE_CAMARA)
      for (const q of f.parientes ?? []) if (ids.has(q)) expect(FICHAS_DE_CAMARA.find((x) => x.id === q)!.parientes ?? [], `${q} → ${f.id}`).toContain(f.id)
  })
  it('🔴 la clase va «a pedido»: el turno ve su línea con 26 fichas y no el índice', () => {
    expect(CLASES_SIEMPRE).not.toContain('camara')
    const s = seccionDeLaBibliotecaDelEstudio()
    expect(s).toContain('- `camara` · cámara y lente: 26 fichas')
    expect(s).not.toContain('`focal_35mm`')
  })
  it('🔴 `pedir_estudio` por clase trae el índice de las 26 y por id la ficha entera', () => {
    const r = respuestaDelEstudio({ clases: ['camara'], ids: ['Focal_85mm'] })
    expect(r.ok).toBe(true)
    const texto = r.ok ? r.texto : ''
    expect(texto.startsWith('### Cámara y lente\n')).toBe(true)
    expect(texto.split('\n').filter((l) => l.startsWith('- `') && l.includes('(cámara y lente)'))).toHaveLength(26)
    expect(texto).toContain(fichaLegiblePorId('focal_85mm')!)
    expect(fichaLegiblePorId('focal_85mm')).toContain('⛔ si es una persona real del cliente, su foto real: no se inventa su cara')
  })
  it('🔴 agnósticas y sin marcas de cámaras: ningún cliente ni fabricante por su nombre', () => {
    const todo = JSON.stringify(FICHAS_DE_CAMARA).toLowerCase()
    for (const x of ['náufrago', 'naufrago', 'pérez', 'extintor', 'arri', 'alexa', 'red komodo', 'panavision', 'cooke', 'zeiss', 'imax', 'muapi', 'nano banana'])
      expect(todo, x).not.toMatch(new RegExp(`(?<!\\p{L})${x}(?!\\p{L})`, 'u'))
  })
})
