/**
 * LA LÍNEA DE ANIMACIÓN DE LA COMPOSICIÓN · «súmale todo» parte 1 (CC4 · DALE de Emilio 1-dic 08:07Z · US$ 0).
 *
 * Hasta hoy la composición no tenía animación: las capas aparecen y desaparecen en sus segundos (`data-no-timeline`).
 * Esto le suma una línea de tiempo PROPIA (sin GSAP): una lista de cambios por capa (escala, mover, girar, opacidad) entre dos
 * segundos, con una curva. El servicio de render la adelanta cuadro a cuadro llamando a `seek(t)` sobre `window.__timelines.main`
 * (el contrato de hyperframes: tiempo = cuadro / fps, nunca el reloj real).
 *  · Determinista: el mismo pedido da los mismos cuadros. Nada de azar, reloj ni red (el modo estricto del render lo exige).
 *  · Sin animaciones, la composición sale IDÉNTICA a la de siempre (la prueba lo fija byte a byte).
 *  · Lo que no cuadra se descarta (capa que no existe, números no finitos, tramos vacíos o encimados); los valores se acotan.
 * Las recetas de cámara y texto (parte 2) se arman encima de esto. Agnóstico: no sabe de rubros ni de clientes.
 */

/** 2b · `cifra` = el número que escribe una pieza con cifra (`data-cifra`, ver `texto-en-piezas.ts`): el contador */
export const PROPIEDADES_ANIMABLES = ['escala', 'mover_x', 'mover_y', 'girar', 'opacidad', 'cifra'] as const
export type PropiedadAnimada = (typeof PROPIEDADES_ANIMABLES)[number]
/**
 * lineal · suave (entra y sale despacio) · entra (arranca despacio) · sale (frena al final) ·
 * 22-dic (S4-06 b, rediseño de #1405 con CC1) · anticipa (retrocede un poco antes de salir, «back.in») · rebota (se pasa un poco y vuelve, «back.out»).
 * Las dos últimas salen de su rango a mitad del tramo (es el gesto) y terminan exactas en sus extremos.
 */
export const CURVAS_DE_ANIMACION = ['lineal', 'suave', 'entra', 'sale', 'anticipa', 'rebota'] as const
/** cuánto se pasan «anticipa» y «rebota» (el valor por omisión de GSAP: ≈ 10 % del recorrido) */
export const EXCESO_DE_LAS_CURVAS = 1.70158
export type CurvaDeAnimacion = (typeof CURVAS_DE_ANIMACION)[number]

/**
 * un cambio animado de una capa, en segundos del video. Unidades: escala = factor (1 = igual) · mover_x / mover_y = fracción del ancho /
 * alto del video (0,1 = un décimo) · girar = grados · opacidad = 0 a 1 · cifra = el número escrito.
 */
export interface AnimacionDeCapa { capa: string; propiedad: PropiedadAnimada; desde: number; hasta: number; de: number; a: number; curva: CurvaDeAnimacion }

/** el valor de cada propiedad cuando no se anima */
export const VALOR_NEUTRO: Record<PropiedadAnimada, number> = { escala: 1, mover_x: 0, mover_y: 0, girar: 0, opacidad: 1, cifra: 0 }
/** los topes de cada propiedad (un valor fuera se acota, no se descarta) */
export const TOPES_DE_ANIMACION: Record<PropiedadAnimada, readonly [number, number]> = {
  escala: [0.05, 20], mover_x: [-2, 2], mover_y: [-2, 2], girar: [-720, 720], opacidad: [0, 1], cifra: [-1e12, 1e12],
}
/** un tramo más corto que esto no alcanza a verse (menos de un cuadro a 60 fps) */
export const SEGUNDOS_MINIMOS_DE_ANIMACION = 1 / 60

const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const acotar = (x: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, x))
const redondo = (n: number) => Math.round(n * 10000) / 10000

/**
 * las animaciones que se pueden dibujar: capa conocida, propiedad y curva del catálogo, números finitos; los segundos se recortan a la
 * pieza y los valores a sus topes. Ordenadas por capa, propiedad y segundo; un tramo que se encima con el anterior de la misma capa y
 * propiedad se descarta (queda el primero). Puro.
 */
export function animacionesValidas(lista: unknown, capas: ReadonlySet<string>, segundos: number): AnimacionDeCapa[] {
  if (!Array.isArray(lista) || !(segundos > 0)) return []
  const buenas: AnimacionDeCapa[] = []
  for (const x of lista) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const capa = typeof o.capa === 'string' ? o.capa : ''
    const propiedad = PROPIEDADES_ANIMABLES.find((p) => p === o.propiedad)
    const curva = CURVAS_DE_ANIMACION.find((c) => c === o.curva)
    if (!capas.has(capa) || !propiedad || !curva) continue
    if (!finito(o.desde) || !finito(o.hasta) || !finito(o.de) || !finito(o.a)) continue
    const desde = redondo(Math.max(0, o.desde))
    const hasta = redondo(Math.min(segundos, o.hasta))
    if (hasta - desde < SEGUNDOS_MINIMOS_DE_ANIMACION) continue
    const tope = TOPES_DE_ANIMACION[propiedad]
    buenas.push({ capa, propiedad, desde, hasta, de: redondo(acotar(o.de, tope)), a: redondo(acotar(o.a, tope)), curva })
  }
  const orden = (a: AnimacionDeCapa) => `${a.capa} ${PROPIEDADES_ANIMABLES.indexOf(a.propiedad)}`
  buenas.sort((a, b) => (orden(a) < orden(b) ? -1 : orden(a) > orden(b) ? 1 : a.desde - b.desde))
  const sinEncimar: AnimacionDeCapa[] = []
  for (const a of buenas) {
    const prev = sinEncimar[sinEncimar.length - 1]
    if (prev && prev.capa === a.capa && prev.propiedad === a.propiedad && a.desde < prev.hasta) continue
    sinEncimar.push(a)
  }
  return sinEncimar
}

/**
 * el motor que corre DENTRO de la página (un solo lugar: las pruebas lo ejecutan tal cual). `__ZR_DATOS__` se reemplaza por
 * `{ segundos, ancho, alto, capas: [{ id, props: { escala?: [...], ... } }] }`. Registra la línea en `window.__timelines.main`;
 * `seek(t)` pone cada capa en su estado del segundo t (sin `seek` de argumento, devuelve el segundo actual, como lo lee el render).
 * Parte 3 · después de las capas llama a lo que esté en `window.__zrAlSeek` (el fondo ilustrado se repinta en ese segundo).
 */
export const MOTOR_DE_LA_LINEA = `(function(){
var Z=__ZR_DATOS__;
function curva(c,x){x=x<0?0:x>1?1:x;if(c==='lineal')return x;if(c==='entra')return x*x*x;if(c==='sale'){var y=1-x;return 1-y*y*y}var k=${EXCESO_DE_LAS_CURVAS};if(c==='anticipa')return (k+1)*x*x*x-k*x*x;if(c==='rebota'){var w=x-1;return 1+(k+1)*w*w*w+k*w*w}return x<0.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function valor(g,t,neutro){if(!g||!g.length)return neutro;var v=g[0].de;for(var i=0;i<g.length;i++){var a=g[i];if(t<a.desde)return v;if(t>=a.hasta){v=a.a;continue}return a.de+(a.a-a.de)*curva(a.curva,(t-a.desde)/(a.hasta-a.desde))}return v}
function r4(n){return Math.round(n*10000)/10000}
function cifra(v,f){var s=Math.abs(v).toFixed(f.decimales).split('.');var e=f.miles?s[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g,f.miles):s[0];return f.pre+(v<0?'-':'')+e+(f.decimales?f.decimal+s[1]:'')+f.post}
function aplicar(t){for(var i=0;i<Z.capas.length;i++){var c=Z.capas[i],el=document.getElementById(c.id);if(!el)continue;var p=c.props;
if(p.escala||p.mover_x||p.mover_y||p.girar){el.style.transform='translate('+r4(valor(p.mover_x,t,0)*Z.ancho)+'px,'+r4(valor(p.mover_y,t,0)*Z.alto)+'px) scale('+r4(valor(p.escala,t,1))+') rotate('+r4(valor(p.girar,t,0))+'deg)'}
if(p.opacidad){el.style.opacity=String(r4(valor(p.opacidad,t,1)))}
if(p.cifra){if(c.f===undefined){try{c.f=JSON.parse(el.getAttribute('data-cifra')||'null')}catch(e){c.f=null}}if(c.f)el.textContent=cifra(valor(p.cifra,t,0),c.f)}}
var otros=window.__zrAlSeek;if(otros)for(var j=0;j<otros.length;j++)otros[j](t)}
var ahora=0;
var linea={seek:function(t){if(arguments.length===0)return ahora;var n=Number(t);ahora=n>0?(n<Z.segundos?n:Z.segundos):0;aplicar(ahora);return linea},
time:function(){return ahora},pause:function(){return linea},play:function(){return linea},paused:function(){return true},
duration:function(){return Z.segundos},totalDuration:function(){return Z.segundos}};
window.__timelines=window.__timelines||{};window.__timelines.main=linea;aplicar(0);
})();`

/** los datos que lee el motor, agrupados por capa y propiedad (en el orden de `animacionesValidas`) */
export function datosDeLaLinea(animaciones: AnimacionDeCapa[], segundos: number, ancho: number, alto: number) {
  const capas: { id: string; props: Partial<Record<PropiedadAnimada, Omit<AnimacionDeCapa, 'capa' | 'propiedad'>[]>> }[] = []
  for (const a of animaciones) {
    let c = capas.find((x) => x.id === a.capa)
    if (!c) capas.push((c = { id: a.capa, props: {} }))
    ;(c.props[a.propiedad] ??= []).push({ desde: a.desde, hasta: a.hasta, de: a.de, a: a.a, curva: a.curva })
  }
  return { segundos, ancho, alto, capas }
}

/** el `<script>` de la línea: datos en JSON (con `<` escapado: nunca cierra la etiqueta) + el motor */
export function scriptDeLaLinea(animaciones: AnimacionDeCapa[], segundos: number, ancho: number, alto: number): string {
  const json = JSON.stringify(datosDeLaLinea(animaciones, segundos, ancho, alto)).replace(/</g, '\\u003c')
  return `<script>${MOTOR_DE_LA_LINEA.replace('__ZR_DATOS__', () => json)}</script>`
}
