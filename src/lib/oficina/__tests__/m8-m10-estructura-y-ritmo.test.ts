/**
 * 29-nov · Sprint 3 · M8 (bloques con tiempo) + M10 (planos cortos encadenados y series por etapas) + A3 de OpenMontage (apertura, momento clave, cierre, un solo sello) · CC1.
 * La hoja pide «## Estructura» antes de los planos y una guía de ritmo cuyo largo mínimo de plano sale de la ficha del modelo (nunca pide planos que se paguen de más).
 * Los 3 ganchos como texto de M8 NO van aquí: chocan con la FIRMA «una sola voz de gancho» y esperan la decisión de Lenovo/Emilio. US$ 0: puro.
 */
import { describe, expect, it } from 'vitest'
import { convencionDelGuion, PLANO_CORTO_S, REGLA_DEL_GANCHO, ritmoYContinuidad, VIDEO_POR_OMISION } from '../mesa/pedidos'
import { fichaPorOmision } from '../../video/parametros'
import { traducirGuion } from '../video/guion'

const ESTRUCTURA = 'Bloques: Gancho 0–3 s · Problema 3–6 s · Solución 6–12 s · Llamado 12–15 s\nApertura: la olla tapada · Momento clave: plano 3 · Cierre: el bowl servido\nSello: el vapor en espiral · en planos: 1 y 4'
const hoja = (titulo = '## Estructura') => [
  titulo,
  ESTRUCTURA,
  '## Plano 1 · 0–4 s',
  'Se ve: la olla tapada',
  '## Plano 2 · 4–8 s',
  'Se ve: la olla abierta',
  '## Audio', 'olas', '## Pie', 'pie', '## Etiquetas', '#a',
].join('\n')

describe('M8 · la hoja trae «## Estructura»', () => {
  it('🔴 el traductor la guarda tal cual y NO la cuenta como plano', () => {
    const g = traducirGuion(hoja())
    expect(g.ok).toBe(true)
    expect(g.planos).toHaveLength(2)
    expect(g.estructura).toBe(ESTRUCTURA)
  })
  it('acepta «## Arco»; sin la sección no se inventa', () => {
    expect(traducirGuion(hoja('## Arco de la pieza')).estructura).toBe(ESTRUCTURA)
    const sin = traducirGuion(hoja().replace(`## Estructura\n${ESTRUCTURA}\n`, ''))
    expect(sin.ok).toBe(true)
    expect(sin.estructura).toBeUndefined()
  })
})

describe('la convención del guion', () => {
  for (const propuestas of [1, 3]) {
    const c = convencionDelGuion({ ...VIDEO_POR_OMISION, propuestas })
    it(`🔴 ${propuestas} propuesta(s): pide bloques con segundos, apertura/momento clave/cierre y UN sello en 1 o 2 planos, antes del primer plano`, () => {
      expect(c).toContain('## Estructura')
      expect(c).toContain('Bloques: Gancho 0–3 s · Problema … · Solución … · Llamado …')
      expect(c).toContain('Apertura: <la primera imagen> · Momento clave: <el plano de la revelación> · Cierre: <la última imagen>')
      expect(c).toContain('Sello: <UN recurso visual propio de esta pieza, que no sea genérico> · en planos: <1 o 2, no en todos>')
      // el encabezado de la sección (la frase de arranque también nombra «## Estructura»)
      const seccion = c.indexOf('## Estructura   (el arco')
      expect(seccion).toBeGreaterThan(-1)
      expect(seccion).toBeLessThan(c.indexOf('## Plano 1 · 0–3 s'))
      expect(c).toContain(ritmoYContinuidad())
    })
  }
  it('🔴 la regla del gancho único sigue intacta (los ganchos de reserva esperan decisión)', () => {
    const c = convencionDelGuion()
    expect(c).toContain('El Plano 1 es el gancho y hay UNO solo')
    expect(REGLA_DEL_GANCHO).toContain('el guion lleva un solo gancho')
  })
})

describe('M10 · ritmo y continuidad', () => {
  it('🔴 (Emilio 14:07Z «sí, probamos con 2,5 s») pide planos de 2,5 a 4,5 s y dice que por debajo del mínimo del modelo se paga el mínimo', () => {
    const min = fichaPorOmision().segundos_min
    const t = ritmoYContinuidad()
    expect(PLANO_CORTO_S).toEqual({ desde: '2,5', hasta: '4,5' })
    expect(t).toContain('planos cortos encadenados de 2,5 a 4,5 s')
    expect(t).toContain(`el modelo genera como mínimo ${min} s por plano, así que un plano más corto se paga como de ${min} s (la cotización lo muestra)`)
  })
  it('el mínimo que se avisa sale de la ficha: con otro modelo, cambia solo', () => {
    expect(ritmoYContinuidad(5)).toContain('como mínimo 5 s por plano')
    expect(ritmoYContinuidad(5)).not.toContain('como mínimo 4 s')
  })
  it('pide la serie por etapas con el mismo «Se ve:» de base y el ritmo del video corto', () => {
    const t = ritmoYContinuidad()
    expect(t).toContain('serie por etapas: la misma escena en planos seguidos, con el mismo «Se ve:» de base')
    expect(t).toContain('un cambio visual cada 1 a 3 s')
    expect(t).toContain('primer medio segundo')
  })
  it('🔴 criterios de Seedance 2.5 de las skills (scenario-labs `3c4d18c` · higgsfield-ai `2700040`, MIT) en el «Prompt de video»', () => {
    const c = convencionDelGuion()
    expect(c).toContain('No vuelvas a describir lo que ya está en el cuadro: solo lo que se mueve.')
    expect(c).toContain('Cada tramo empieza en la posición en que terminó el anterior y el último termina dentro del plano.')
    expect(c).toContain('Escribe la acción como física, no con adjetivos: cómo se acerca, el contacto, la fuerza y cómo se recupera, y lo blando con su retraso')
    expect(c).toContain('Cámara de rodaje real (trípode, riel, grúa, en mano), un solo movimiento dominante; si es fija, que no derive.')
    expect(c).toContain('nunca «sin música» ni instrumentos o géneros (la música va una sola vez sobre el video unido)')
    expect(c).toContain('dos manos con cinco dedos cada una')
    // el sonido va en la línea del tramo: un renglón «Sonido: …» lo descartaría el traductor (ver la prueba de abajo)
    expect(c).toContain('nombrado en positivo («the sizzle of the pan, cutlery, room tone»), en la misma línea del tramo y sin «:»')
  })
  it('🔴 un tramo con su sonido en la misma línea llega entero al traductor (la guía no hace escribir «Sonido:», que se perdería)', () => {
    const tramo = '[0–2 s] slow push-in as steam rises from the bowl, the sizzle of the pan and room tone'
    const g = traducirGuion(hoja().replace('Se ve: la olla tapada', `Se ve: la olla tapada\nPrompt de video: from the key frame\n${tramo}`))
    expect(g.planos[0].prompt_video).toContain(tramo)
    // y es por eso: un renglón «Sonido: …» se pierde
    const conEtiqueta = traducirGuion(hoja().replace('Se ve: la olla tapada', 'Se ve: la olla tapada\nPrompt de video: from the key frame\nSonido: the sizzle of the pan'))
    expect(conEtiqueta.planos[0].prompt_video ?? '').not.toContain('sizzle')
  })
  it('la guía de etapas no rompe el traductor: «etapa 2 de 4: …» dentro de «Se ve:» llega entero', () => {
    const g = traducirGuion(hoja().replace('Se ve: la olla abierta', 'Se ve: la olla en la hornilla, etapa 2 de 4: el agua hierve'))
    expect(g.planos[1].se_ve).toBe('la olla en la hornilla, etapa 2 de 4: el agua hierve')
  })
})
