/**
 * 30-nov · Sprint 3 · M4c-4 (CC4) · decisión de Emilio 17:15Z/17:32Z: la hoja del guion de VIDEO ofrece la línea `Efecto:` en cada plano
 * (paleta, no menú; sin tope; el dato solo si está en el material). Lo que escribe la mesa con esa forma lo lee el guion (M4c-2). US$ 0, puro.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { traducirGuion } from '../video/guion'
import { bibliotecaDelEstudio, fichaLegiblePorId, fichasDeOtrosCatalogos, indiceDeLaBiblioteca, problemasDeLaBiblioteca, seccionDeLaBibliotecaDelEstudio } from '../biblioteca-del-estudio'
import { CATALOGO_DE_ESTILOS } from '../video/estilos'
import { CATALOGO_DE_EFECTOS } from '../video/efectos'
import { FICHAS_DE_EFECTOS } from '../video/fichas-de-efectos'

const lineasDeEfecto = (hoja: string) => hoja.split('\n').filter((l) => l.startsWith('Efecto: '))

describe('M4c-4 · la hoja del guion ofrece «Efecto:» por plano', () => {
  it('🔴 con una sola propuesta y con varias: cada plano de la hoja trae la línea, opcional, con «ninguno» y el dato del material', () => {
    for (const v of [VIDEO_POR_OMISION, { ...VIDEO_POR_OMISION, propuestas: 3 }, { ...VIDEO_POR_OMISION, locucion: true }]) {
      const hoja = convencionDelGuion(v)
      const planos = hoja.split('\n').filter((l) => /^## Plano 1 /.test(l)).length
      const lineas = lineasDeEfecto(hoja)
      expect(planos, JSON.stringify(v)).toBeGreaterThan(0)
      expect(lineas.length, JSON.stringify(v)).toBe(planos)
      for (const l of lineas) {
        expect(l).toMatch(/biblioteca del estudio/)
        expect(l).toMatch(/\| ninguno/)
        expect(l).toMatch(/opcional/)
        expect(l).toMatch(/cifra que esté en el material: sin ella, ninguno/)
        expect(l).toMatch(/«Por qué»/)
      }
    }
  })
  it('🔴 la línea va después de «Texto en pantalla:» y antes de «Foto:» (el orden en que la mesa piensa el plano)', () => {
    const hoja = convencionDelGuion(VIDEO_POR_OMISION).split('\n')
    const t = hoja.findIndex((l) => l.startsWith('Texto en pantalla: '))
    expect(hoja[t + 1]).toMatch(/^Efecto: /)
    expect(hoja[t + 2]).toMatch(/^Foto: /)
  })
  it('🔴 describe, no ordena: sin tope por plano ni «cuándo sí / cuándo no» (Emilio 17:32Z)', () => {
    const l = lineasDeEfecto(convencionDelGuion(VIDEO_POR_OMISION))[0]
    expect(l).toMatch(/varios se separan con «;»/)
    expect(l).not.toMatch(/m[aá]ximo|solo uno|un solo efecto|cu[aá]ndo (s[ií]|no)\s*:/i)
  })
  it('🔴 lo que la mesa escribe con esa forma llega al plano (ida y vuelta con el traductor)', () => {
    const t = traducirGuion(['## Plano 1 · 0–3 s', 'Se ve: el dueño frente al local', 'Texto en pantalla: 35 años', 'Efecto: Billete · dato: 35 años; Papel que se rasga', '## Plano 2 · 3–6 s', 'Se ve: la vitrina', 'Efecto: ninguno', '## Pie', 'Ven hoy', '## Etiquetas', '#local'].join('\n'))
    expect(t.ok).toBe(true)
    expect(t.planos.map((p) => p.efectos ?? null)).toEqual([[{ id: 'billete', dato: '35 años' }, { id: 'papel_que_se_rasga' }], null])
    expect(t.avisos.filter((a) => /efecto|Efecto/.test(a))).toEqual([])
  })
})

describe('M4c-4 · los efectos entran a la paleta del estudio (la biblioteca de CC2)', () => {
  it('🔴 la biblioteca trae todos los efectos del catálogo como fichas de clase «efecto», sin ids repetidos con el resto', () => {
    const B = bibliotecaDelEstudio()
    const efectos = B.filter((f) => f.clase === 'efecto').map((f) => f.id)
    expect(efectos).toEqual(CATALOGO_DE_EFECTOS.map((r) => r.id))
    expect(efectos).toHaveLength(CATALOGO_DE_EFECTOS.length)
    expect(problemasDeLaBiblioteca(B)).toEqual([])
    // también con los estilos que trae la plantilla: los efectos no dependen de ellos
    const conOtros = fichasDeOtrosCatalogos([{ ...CATALOGO_DE_ESTILOS[0], clave: 'estilo_de_la_plantilla' }])
    expect(conOtros.filter((f) => f.clase === 'efecto')).toEqual(FICHAS_DE_EFECTOS)
  })
  it('🔴 la mesa de video ve los efectos en su paleta (en el índice o «a pedido») y el índice de la clase trae los ⛔ del catálogo', () => {
    const B = bibliotecaDelEstudio()
    // lo que la mesa recibe de la clase «efecto» (hoy en la sección; con M17e, lo que le devuelve pedir_estudio por clase): su índice
    const indice = indiceDeLaBiblioteca(B.filter((f) => f.clase === 'efecto'))
    expect(indice.startsWith('### Efecto\n')).toBe(true)
    for (const r of CATALOGO_DE_EFECTOS) expect(indice).toContain(`\`${r.id}\``)
    for (const f of FICHAS_DE_EFECTOS) for (const d of f.pide.duro) expect(indice).toContain(`⛔ ${d}`)
    expect(FICHAS_DE_EFECTOS.some((f) => f.pide.duro.length > 0)).toBe(true)
    // y la sección de la mesa los anuncia: enteros en el índice, o contados «a pedido»
    const s = seccionDeLaBibliotecaDelEstudio()
    expect(s.includes(indice) || s.includes(`- \`efecto\` · efecto: ${CATALOGO_DE_EFECTOS.length} fichas`)).toBe(true)
  })
  it('🔴 el director lee la ficha entera de un efecto citado por su id', () => {
    const id = CATALOGO_DE_EFECTOS[0].id
    const f = fichaLegiblePorId(id)
    expect(f).toContain(`(\`${id}\`)`)
    expect(f).toContain(FICHAS_DE_EFECTOS[0].nombre)
  })
})
