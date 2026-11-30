/**
 * SPRINT 3 · M3 · EL ESTILO COMO RECETA DE UN CATÁLOGO (CC2 · GO Lenovo 29-nov · informe de mejoras M3 🟢 CC6 · OpenMontage A6) · certifica CC6.
 *  · la mesa elige UN estilo del catálogo del estudio en «## Estilo» (o «manual», si el manual del cliente trae su sección para producir con IA);
 *  · la receta se destila en cada plano (no se pega igual) y lleva un solo recurso distintivo en 1 o 2 planos;
 *  · el código revisa lo exacto y lo AVISA (nunca frena); el catálogo es dato de la plantilla si se quiere.
 * Sin red, US$ 0.
 */
import { describe, expect, it } from 'vitest'
import { avisosDelEstilo, CATALOGO_DE_ESTILOS, catalogoDeEstilos, clavesDelCatalogo, largoDelComienzoComun, ESTILO_DEL_MANUAL, leerEstilo, leerSello, textoDelCatalogo } from '../video/estilos'
import { traducirGuion } from '../video/guion'
import { parametrosDelVideo, traducirPropuestas } from '../video/propuestas'
import { convencionDelGuion, reglasDelEstilo, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { FOTOS } from './memoria'

// la misma hoja de `sprint2-hoja-de-planos-y-propuestas.test.ts` (copiada: importarla corre también todas sus pruebas)
const PLANO_COMPLETO = [
  '## Plano 1 · 0–3 s', 'Rol: gancho', 'Dice: el pan sale caliente cada mañana', 'Intención: que se detenga el pulgar', 'Se ve: el pan recién salido del horno, el vapor sube',
  'Producto: sí', 'Tamaño: detalle · Lente: 85 mm · Luz: lateral cálida de la mañana', 'Movimiento: acercamiento lento', 'Termina en: el pan en el centro, vapor arriba a la izquierda',
  'Texto en pantalla: Recién salido', `Foto: foto:${FOTOS[0].id}`, 'Prompt de imagen: Close-up of a sourdough loaf fresh from the oven, steam rising, warm side light, no text',
  'Prompt de video: Slow push-in toward the loaf; steam keeps rising; ends centered',
].join('\n')
const PROPUESTA = (n: number, nombre: string, segundos: number) => [
  `# Propuesta ${n} · ${nombre}`, `Concepto: ${nombre} contado en ${segundos} segundos`, `Duración: ${segundos} s · Red: instagram · Objetivo: que reserven la mesa`,
  'Por qué: muestra el producto antes de los 3 segundos', PLANO_COMPLETO, `## Plano 2 · 3–${segundos} s`, 'Rol: llamado', 'Se ve: la puerta abierta con la mesa puesta', 'Producto: no',
  '## Audio', 'ambiente de cocina, sin voz', '## Pie', `Pie de ${nombre}.`, '## Etiquetas', '#pan #desayuno',
].join('\n')

const CLAVES = clavesDelCatalogo(CATALOGO_DE_ESTILOS)

describe('M3 · el catálogo del estudio', () => {
  it('🔴 cada estilo trae receta completa (aspecto, luz, recursos, ritmo, receta y ancla) y las claves no se repiten; «manual» no es una clave del catálogo', () => {
    expect(CATALOGO_DE_ESTILOS.length).toBeGreaterThanOrEqual(6)
    expect(new Set(CLAVES).size).toBe(CLAVES.length)
    for (const e of CATALOGO_DE_ESTILOS) {
      for (const k of ['nombre', 'cuando', 'aspecto', 'luz', 'ritmo', 'receta', 'ancla'] as const) expect(e[k].trim().length, `${e.clave}.${k}`).toBeGreaterThan(0)
      expect(e.recursos.length, e.clave).toBeGreaterThan(0)
      expect(e.receta, e.clave).not.toMatch(/premium|epic|cinematic|stunning|photorealistic/i)
    }
    expect(CLAVES).not.toContain(ESTILO_DEL_MANUAL)
  })
  it('🔴 la plantilla agrega, reemplaza y quita por clave; lo incompleto y la clave «manual» se ignoran; sin dato, el del estudio', () => {
    expect(catalogoDeEstilos(undefined)).toEqual([...CATALOGO_DE_ESTILOS])
    const cat = catalogoDeEstilos({ video: { estilos: [
      { clave: 'Neón Nocturno', nombre: 'Neón nocturno', receta: 'night city neon light' },
      { clave: 'acuarela', nombre: 'Acuarela de la casa', receta: 'house watercolor' },
      { clave: 'stop_motion', quitar: true },
      { clave: 'sin_receta', nombre: 'Sin receta' },
      { clave: 'manual', nombre: 'x', receta: 'y' },
    ] } })
    const claves = clavesDelCatalogo(cat)
    expect(claves).toContain('neon_nocturno')
    expect(claves).not.toContain('stop_motion')
    expect(claves).not.toContain('sin_receta')
    expect(claves).not.toContain('manual')
    const acuarela = cat.find((e) => e.clave === 'acuarela')!
    expect(acuarela).toMatchObject({ nombre: 'Acuarela de la casa', receta: 'house watercolor' })
    expect(acuarela.recursos).toEqual(CATALOGO_DE_ESTILOS.find((e) => e.clave === 'acuarela')!.recursos)
  })
})

describe('M3 · la hoja: «## Estilo»', () => {
  it('🔴 en una línea, en varias, con negritas o la clave sola; sin clave, nada', () => {
    expect(leerEstilo(['Estilo: foto_natural · Recurso distintivo: contraluz suave · En planos: 1, 4'])).toEqual({ clave: 'foto_natural', recurso: 'contraluz suave', planos_del_recurso: [1, 4] })
    expect(leerEstilo(['- **Estilo:** `Ilustración plana`', '- **Recurso:** iconos (uno solo)', '- En los planos: 3'])).toEqual({ clave: 'ilustracion_plana', recurso: 'iconos', planos_del_recurso: [3] })
    expect(leerEstilo(['Estilo: manual'])).toEqual({ clave: 'manual' })
    expect(leerEstilo(['acuarela'])).toEqual({ clave: 'acuarela' })
    expect(leerEstilo(['Recurso distintivo: grano fino'])).toBeNull()
    expect(leerEstilo([])).toBeNull()
  })
})

describe('M3 · lo que el código avisa (no frena)', () => {
  const planos = [{ n: 1, prompt_imagen: 'A loaf, steam rising' }, { n: 2, prompt_imagen: 'Hands slicing bread' }, { n: 3, prompt_imagen: 'The open door, table set' }]
  const avisos = (estilo: Parameters<typeof avisosDelEstilo>[0]['estilo'], ps = planos) => avisosDelEstilo({ estilo, planos: ps, claves: CLAVES })
  it('🔴 bien elegido y destilado: ningún aviso; «manual» vale aunque no esté en el catálogo', () => {
    expect(avisos({ clave: 'foto_natural', recurso: 'contraluz suave', planos_del_recurso: [1, 3] })).toEqual([])
    expect(avisos({ clave: 'manual' })).toEqual([])
  })
  it('🔴 sin «## Estilo», con una clave que no existe, con el recurso en más de 2 planos o en un plano que no existe: un aviso por cosa', () => {
    expect(avisos(null)).toEqual([expect.stringContaining('la hoja no dice su estilo')])
    expect(avisos({ clave: 'vaporwave' })).toEqual([expect.stringContaining('«vaporwave» no está en el catálogo')])
    expect(avisos({ clave: 'cine', planos_del_recurso: [1, 2, 3] })).toEqual([expect.stringContaining('va en 3 planos (1, 2, 3)')])
    expect(avisos({ clave: 'cine', planos_del_recurso: [2, 9] })).toEqual([expect.stringContaining('que la hoja no tiene: 9')])
    expect(avisos(null, [])).toEqual([])
  })
  it('🔴 el mismo comienzo pegado en TODOS los prompts (3 planos o más) se avisa; un comienzo corto, dos planos o un plano sin prompt, no', () => {
    const pegado = 'Hand-painted watercolor illustration, soft bleeding edges, visible paper texture: '
    const ps = planos.map((p) => ({ ...p, prompt_imagen: pegado + p.prompt_imagen }))
    expect(largoDelComienzoComun(ps.map((p) => p.prompt_imagen))).toBe(pegado.length)
    expect(avisos({ clave: 'acuarela' }, ps)).toEqual([expect.stringContaining('todos los «Prompt de imagen» empiezan con las mismas ')])
    expect(avisos({ clave: 'acuarela' }, ps.slice(0, 2))).toEqual([])
    expect(avisos({ clave: 'acuarela' }, [...ps.slice(0, 2), { n: 3, prompt_imagen: '' }])).toEqual([])
    expect(avisos({ clave: 'acuarela' }, planos.map((p) => ({ ...p, prompt_imagen: 'A ' + p.prompt_imagen })))).toEqual([])
  })
})

describe('M3 · el traductor del guion', () => {
  const hoja = (estilo: string[]) => [...estilo, PLANO_COMPLETO, '## Plano 2 · 3–8 s', 'Rol: llamado', 'Se ve: la puerta abierta', 'Producto: no', '## Audio', 'ambiente', '## Pie', 'Pie.', '## Etiquetas', '#pan'].join('\n')
  it('🔴 lee «## Estilo» y, con las claves del catálogo, avisa lo exacto', () => {
    const g = traducirGuion(hoja(['## Estilo', 'Estilo: foto_natural · Recurso distintivo: grano fino · En planos: 2']), { estilos: CLAVES })
    expect(g.estilo).toEqual({ clave: 'foto_natural', recurso: 'grano fino', planos_del_recurso: [2] })
    expect(g.avisos.filter((a) => /estilo|recurso/.test(a))).toEqual([])
    const sin = traducirGuion(hoja([]), { estilos: CLAVES })
    expect(sin.estilo).toBeUndefined()
    expect(sin.avisos).toContain('la hoja no dice su estilo («## Estilo»): cada plano se genera con el estilo que traiga su prompt')
  })
  it('🔴 sin las claves (quien no pasa el catálogo) lo lee pero no avisa: lo de siempre', () => {
    const sin = traducirGuion(hoja([]))
    expect(sin.avisos.some((a) => /estilo/.test(a))).toBe(false)
    expect(traducirGuion(hoja(['## Estilo', 'Estilo: cine'])).estilo).toEqual({ clave: 'cine' })
  })
  it('🔴 con varias propuestas, cada una trae su estilo', () => {
    const con = (n: number, nombre: string, estilo: string) => PROPUESTA(n, nombre, 12).replace(PLANO_COMPLETO, `## Estilo\nEstilo: ${estilo}\n${PLANO_COMPLETO}`)
    const r = traducirPropuestas([con(1, 'El vapor', 'foto_natural'), con(2, 'La mesa', 'acuarela')].join('\n'), { objetivo: 2, estilos: CLAVES })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.resultado.propuestas.map((p) => p.guion.estilo?.clave)).toEqual(['foto_natural', 'acuarela'])
  })
})

describe('M3 · el pedido a la mesa', () => {
  it('🔴 la hoja trae «## Estilo» y el catálogo con su receta y su ancla; la receta se destila por plano y el recurso va en 1 o 2 momentos; con el manual, manda el manual', () => {
    const t = convencionDelGuion(VIDEO_POR_OMISION)
    expect(t).toContain('## Estilo')
    expect(t).toContain('Estilo: <clave del catálogo> | manual')
    expect(t).toContain(textoDelCatalogo(CATALOGO_DE_ESTILOS))
    expect(t).toMatch(/NO se pega igual en cada plano: destílala/)
    expect(t).toMatch(/Cierra cada «Prompt de imagen» con el ancla de calidad/)
    expect(t).toMatch(/1 o 2 momentos/)
    expect(t).toMatch(/manda el manual/)
    expect(t).not.toMatch(/estilo DISTINTO/)
    expect(t.indexOf('## Estilo')).toBeLessThan(t.indexOf('## Plano 1 ·'))
  })
  it('🔴 con varias propuestas, cada una prueba un estilo distinto (el dueño elige mirando)', () => {
    const t = convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas: 3 })
    expect(t).toContain('## Estilo')
    expect(t).toMatch(/cada propuesta prueba un estilo DISTINTO/)
  })
  it('🔴 el catálogo de la plantilla llega a la mesa; sin dato, los parámetros del video no cambian', () => {
    expect(parametrosDelVideo({ limites: {} } as never)).not.toHaveProperty('estilos')
    const v = parametrosDelVideo({ limites: { video: { estilos: [{ clave: 'neon', nombre: 'Neón', receta: 'neon night light' }] } } } as never)
    expect(clavesDelCatalogo(v.estilos!)).toContain('neon')
    expect(convencionDelGuion(v)).toContain('`neon` · Neón')
    expect(reglasDelEstilo([], false)).toContain('Catálogo de estilos')
  })
})

describe('M3 sobre M8 · el recurso distintivo es el «Sello» de «## Estructura» (una sola instrucción para la mesa)', () => {
  const hoja = (antes: string[]) => [...antes, PLANO_COMPLETO, '## Plano 2 · 3–8 s', 'Rol: llamado', 'Se ve: la puerta abierta', 'Producto: no', '## Audio', 'ambiente', '## Pie', 'Pie.', '## Etiquetas', '#pan'].join('\n')
  const ESTRUCTURA = (sello: string) => ['## Estructura', 'Bloques: Gancho 0–3 s · Llamado 3–8 s', 'Apertura: el vapor · Momento clave: el plato · Cierre: la puerta', sello]
  it('🔴 leerSello: el recurso y sus planos; la plantilla sin llenar («<…>») no es un recurso; sin «Sello:», nada', () => {
    expect(leerSello(['Bloques: Gancho 0–3 s · Problema 3–6 s', 'Sello: contraluz suave · en planos: 4, 2'])).toEqual({ recurso: 'contraluz suave', planos_del_recurso: [2, 4] })
    expect(leerSello(['- **Sello:** grano fino (uno solo) · En los planos: 3'])).toEqual({ recurso: 'grano fino', planos_del_recurso: [3] })
    expect(leerSello(['Sello: <UN recurso visual propio de esta pieza> · en planos: <1 o 2, no en todos>'])).toEqual({})
    expect(leerSello(['Apertura: el vapor · Momento clave: el plato'])).toEqual({})
  })
  it('🔴 el traductor toma el recurso del Sello cuando «## Estilo» solo trae la clave, y avisa si va en demasiados planos o en uno que no existe', () => {
    const g = traducirGuion(hoja(['## Estilo', 'Estilo: foto_natural', ...ESTRUCTURA('Sello: contraluz suave · en planos: 2')]), { estilos: CLAVES })
    expect(g.estilo).toEqual({ clave: 'foto_natural', recurso: 'contraluz suave', planos_del_recurso: [2] })
    expect(g.avisos.filter((a) => /sello|estilo/.test(a))).toEqual([])
    const muchos = traducirGuion(hoja(['## Estilo', 'Estilo: foto_natural', ...ESTRUCTURA('Sello: contraluz suave · en planos: 1, 2, 9')]), { estilos: CLAVES })
    expect(muchos.avisos).toEqual(expect.arrayContaining([expect.stringContaining('el sello (recurso distintivo) va en 3 planos (1, 2, 9)'), expect.stringContaining('que la hoja no tiene: 9')]))
  })
  it('🔴 si la línea del estilo ya trae su recurso, manda esa; sin «## Estilo», el sello solo no inventa un estilo', () => {
    const g = traducirGuion(hoja(['## Estilo', 'Estilo: cine · Recurso distintivo: grano fino · En planos: 1', ...ESTRUCTURA('Sello: contraluz suave · en planos: 2')]), { estilos: CLAVES })
    expect(g.estilo).toEqual({ clave: 'cine', recurso: 'grano fino', planos_del_recurso: [1] })
    expect(traducirGuion(hoja(ESTRUCTURA('Sello: contraluz suave · en planos: 2')), { estilos: CLAVES }).estilo).toBeUndefined()
  })
  it('🔴 el pedido a la mesa: la línea del estilo ya no pide un recurso aparte; las reglas mandan elegir el Sello entre los recursos del estilo', () => {
    const t = convencionDelGuion(VIDEO_POR_OMISION)
    expect(t).not.toContain('Recurso distintivo:')
    expect(t).toContain('el «Sello» de «## Estructura» sale de los recursos de este estilo')
    expect(t).toMatch(/El «Sello» de «## Estructura» es el recurso distintivo de la pieza: elígelo entre los recursos del estilo, UNO solo, en 1 o 2 momentos/)
    expect(t.split('Sello:').length - 1).toBe(1)
  })
})

describe('M3 · las 4 pruebas que pidió CC6 (🟡 30-nov 15:49Z: a7, a8, c3, r1)', () => {
  const ps = (prefijo: string, n: number) => Array.from({ length: n }, (_, i) => ({ n: i + 1, prompt_imagen: `${prefijo}${['A loaf', 'Hands slicing', 'The open door', 'The street'][i]}` }))
  it('a7 · 🔴 con un plano SIN prompt no hay aviso de prefijo, aunque los otros 3 compartan el comienzo', () => {
    const pegado = 'Hand-painted watercolor illustration, soft bleeding edges, visible paper texture: '
    const cuatro = [...ps(pegado, 3), { n: 4, prompt_imagen: '' }]
    expect(avisosDelEstilo({ estilo: { clave: 'acuarela' }, planos: cuatro, claves: CLAVES })).toEqual([])
    // control: los cuatro con prompt sí avisan
    expect(avisosDelEstilo({ estilo: { clave: 'acuarela' }, planos: ps(pegado, 4), claves: CLAVES })).toEqual([expect.stringContaining('empiezan con las mismas')])
  })
  it('a8 · 🔴 el umbral es de 60 letras: 40 o 59 en común no avisan; 60 sí', () => {
    const de = (n: number) => 'x'.repeat(n - 1) + ' '
    expect(de(60).length).toBe(60)
    expect(avisosDelEstilo({ estilo: { clave: 'acuarela' }, planos: ps(de(40), 3), claves: CLAVES })).toEqual([])
    expect(avisosDelEstilo({ estilo: { clave: 'acuarela' }, planos: ps(de(59), 3), claves: CLAVES })).toEqual([])
    expect(avisosDelEstilo({ estilo: { clave: 'acuarela' }, planos: ps(de(60), 3), claves: CLAVES })).toEqual(['todos los «Prompt de imagen» empiezan con las mismas 60 letras: el estilo se destila en cada plano, no se pega igual (vuelve iguales las escenas)'])
  })
  it('c3 · 🔴 reemplazar un estilo con solo nombre y receta hereda del estudio cuándo, aspecto, luz, recursos, ritmo y ancla', () => {
    const base = CATALOGO_DE_ESTILOS.find((e) => e.clave === 'foto_natural')!
    const nuevo = catalogoDeEstilos({ video: { estilos: [{ clave: 'foto_natural', nombre: 'Luz de la casa', receta: 'house light' }] } }).find((e) => e.clave === 'foto_natural')!
    expect(nuevo).toEqual({ ...base, nombre: 'Luz de la casa', receta: 'house light' })
    for (const k of ['cuando', 'aspecto', 'luz', 'ritmo', 'ancla'] as const) expect(nuevo[k], k).toBe(base[k])
    expect(nuevo.recursos).toEqual(base.recursos)
  })
  it('r1 · 🔴 las propuestas pasan las claves a su guion: una clave fuera del catálogo sale avisada en ESA propuesta', () => {
    const con = (n: number, nombre: string, estilo: string) => PROPUESTA(n, nombre, 12).replace(PLANO_COMPLETO, `## Estilo\nEstilo: ${estilo}\n${PLANO_COMPLETO}`)
    const r = traducirPropuestas([con(1, 'El vapor', 'foto_natural'), con(2, 'La mesa', 'vaporwave')].join('\n'), { objetivo: 2, estilos: CLAVES })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const [p1, p2] = r.resultado.propuestas
    expect(p2.guion.avisos).toContain('el estilo «vaporwave» no está en el catálogo del estudio: se usa lo que la mesa escribió en cada plano')
    expect(p1.guion.avisos.some((a) => a.includes('no está en el catálogo'))).toBe(false)
  })
})
