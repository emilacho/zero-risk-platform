/**
 * 21-dic · M4 (1) · LOS EFECTOS QUE VAN ENCIMA DEL VIDEO (CC4 · SPRINT IMPLEMENTAR · decisión de Emilio 21:24Z · US$ 0).
 * Decisión literal: «construir el dibujo de los efectos con nombre, empezando por los 10 aprobados el 30-nov».
 * Cómo se usan en el reel 17 (aprobado el 30-nov a las 17:15Z con «construye los 10 encima»): cada efecto va ENCIMA de la toma, en el plano que
 * lo pide; el estilo es el del boceto que vio Emilio (`raw/evidencia/2026-11-30-m4c-catalogo-de-efectos/boceto-documento.html`).
 *
 * Esta primera tanda dibuja los 5 del boceto: palabra a lápiz, corte de navaja, papel que se rasga, billete y comentario que cae.
 * Diferencias con el boceto (para el LEEME): el boceto animaba con CSS; aquí cada capa la mueve el MISMO reloj de la línea de animación
 * (`seek(t)` llama a `window.__zrAlSeek`, como el fondo ilustrado), así el render adelanta los cuadros igual que todo lo demás y nada depende
 * del reloj real. Las tipografías son las del manual (el titular), no Georgia. Los rótulos del boceto no van.
 *  · Determinista: el mismo pedido da los mismos cuadros (sin azar, reloj ni red).
 *  · El texto se ESCAPA; lo que no cuadra (id desconocido, números no finitos, texto que falta o que no cabe) se descarta.
 *  · Sin efectos, el documento de la composición sale idéntico al de siempre.
 * Agnóstico: no sabe de rubros ni de clientes.
 */
import { escaparHtml, limpio } from './anuncio-html'

/**
 * 23-dic · S4-18 (1) · visto de Emilio (Lenovo 05:26Z / 05:30Z) a los 4 del boceto `evidencia/2026-12-22-cc4-s4-18-1-glitch-y-registro/`: glitch en el corte,
 * destello blanco, texto con glitch y brillo que cruza. Recetas del registro de HyperFrames (Apache-2.0) REESCRITAS: ni su código ni sus nombres.
 * El «azar» del glitch es fijo por cuadro (`hz`): el mismo segundo da siempre el mismo dibujo.
 * 29-dic · M4 (2b) · ORDEN DE EMILIO 29-dic: los otros 4 del reel 17 que van encima, con el dibujo del boceto del 21-dic
 * (`evidencia/2026-12-21-cc4-m4-1b-boceto-otros-cuatro/`): índice que corre, teclas que predicen, clavado en la letra y portada de diario.
 */
export const EFECTOS_ENCIMA = ['palabra_a_lapiz', 'corte_de_navaja', 'papel_que_se_rasga', 'billete', 'comentario_que_cae', 'glitch_en_el_corte', 'destello_blanco', 'texto_con_glitch', 'brillo_que_cruza', 'indice', 'teclas_que_predicen', 'clavado_en_la_letra', 'portada_de_diario'] as const
export type IdDeEfectoEncima = (typeof EFECTOS_ENCIMA)[number]
/** los que parten, tiñen o atraviesan el VIDEO (sin video, con fondo pintado o ilustrado, no van) */
export const EFECTOS_SOBRE_EL_VIDEO: ReadonlySet<IdDeEfectoEncima> = new Set<IdDeEfectoEncima>(['corte_de_navaja', 'glitch_en_el_corte', 'clavado_en_la_letra', 'portada_de_diario'])
/** los que no llevan texto */
export const EFECTOS_SIN_TEXTO: ReadonlySet<IdDeEfectoEncima> = new Set<IdDeEfectoEncima>(['corte_de_navaja', 'glitch_en_el_corte', 'destello_blanco', 'brillo_que_cruza', 'indice'])
/** las bandas del glitch: cada una es una copia del video recortada en una franja */
export const BANDAS_DEL_GLITCH = 6

/**
 * un efecto encima, en segundos del video. `texto`: la palabra (lápiz, papel), el comentario o la cifra del billete; `bajada`: lo que acompaña
 * a la cifra del billete («años en la costa»). El corte de navaja no lleva texto.
 */
export interface EfectoEncima {
  id: IdDeEfectoEncima
  desde: number
  hasta: number
  texto?: string
  /** billete: lo que acompaña a la cifra · portada de diario: la cabecera (el nombre del diario) */
  bajada?: string
  /** índice: los efectos de la pieza, en su orden, con el segundo en que empieza cada uno (se resalta el que está sonando) */
  lista?: Array<{ texto: string; desde: number }>
  /** teclas que predicen: las TRES sugerencias, reales (del dato) */
  sugerencias?: string[]
}

/** lo que dura cada efecto (el del boceto); si el plano es más corto, dura lo que dura el plano */
export const SEGUNDOS_DEL_EFECTO: Record<IdDeEfectoEncima, number> = { palabra_a_lapiz: 2.2, corte_de_navaja: 2, papel_que_se_rasga: 1.4, billete: 2, comentario_que_cae: 2.5, glitch_en_el_corte: 0.4, destello_blanco: 0.42, texto_con_glitch: 1.5, brillo_que_cruza: 1, indice: 3, teclas_que_predicen: 2.6, clavado_en_la_letra: 1.8, portada_de_diario: 2.6 }
/** un efecto más corto que esto no alcanza a leerse */
export const SEGUNDOS_MINIMOS_DEL_EFECTO = 0.6
/** los del corte son un golpe: duran menos que eso a propósito (el glitch 0,4 s; el destello sube en 0,12 s y baja en 0,3 s) */
export const SEGUNDOS_MINIMOS_DEL_GOLPE = 0.3
export type IdConTexto = Exclude<IdDeEfectoEncima, 'corte_de_navaja' | 'glitch_en_el_corte' | 'destello_blanco' | 'brillo_que_cruza' | 'indice'>
/** el texto más largo que cabe en una línea, por efecto (no se recorta: si no cabe, no va) · el clavado entra por UNA letra */
export const LETRAS_MAXIMAS: Record<IdConTexto, number> = { palabra_a_lapiz: 16, papel_que_se_rasga: 18, billete: 8, comentario_que_cae: 18, texto_con_glitch: 18, teclas_que_predicen: 16, clavado_en_la_letra: 1, portada_de_diario: 40 }
/** índice: de 2 a 6 renglones de hasta 22 letras · teclas: cada sugerencia hasta 22 letras · portada: la cabecera hasta 24 */
export const RENGLONES_DEL_INDICE = { min: 2, max: 6 } as const
export const LETRAS_MAXIMAS_DEL_RENGLON = 22
export const LETRAS_MAXIMAS_DE_LA_CABECERA = 24
export const LETRAS_MAXIMAS_DE_LA_BAJADA = 28

const finito = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const r4 = (n: number) => Math.round(n * 10000) / 10000
const letras = (s: string): string[] => Array.from(s)

/** el texto que pide el efecto, limpio y en una línea · null = falta o no cabe */
export function textoDelEfecto(id: IdDeEfectoEncima, texto: unknown): string | null {
  if (EFECTOS_SIN_TEXTO.has(id)) return null
  const conTexto = id as IdConTexto
  const t = limpio(typeof texto === 'string' ? texto : '')
  if (!t || letras(t).length > LETRAS_MAXIMAS[conTexto]) return null
  if (id === 'billete' && !/\d/.test(t)) return null
  if (id === 'clavado_en_la_letra' && !/^\p{L}+$/u.test(t)) return null
  return t
}

/**
 * los efectos que se pueden dibujar: id conocido, segundos finitos (recortados a la pieza, al menos `SEGUNDOS_MINIMOS_DEL_EFECTO`), el texto que
 * cada uno pide y, el corte de navaja, una pieza CON video (parte las dos mitades del video). Dos efectos iguales que se encimen: va el primero.
 * Ordenados por segundo. Puro.
 */
export function efectosEncimaValidos(lista: unknown, segundos: number, conVideo: boolean): EfectoEncima[] {
  if (!Array.isArray(lista) || !(segundos > 0)) return []
  const buenos: EfectoEncima[] = []
  for (const x of lista) {
    if (!x || typeof x !== 'object') continue
    const o = x as Record<string, unknown>
    const id = EFECTOS_ENCIMA.find((e) => e === o.id)
    if (!id || !finito(o.desde) || !finito(o.hasta)) continue
    const desde = r4(Math.max(0, o.desde))
    const hasta = r4(Math.min(segundos, o.hasta))
    const golpe = id === 'glitch_en_el_corte' || id === 'destello_blanco'
    if (hasta - desde < (golpe ? SEGUNDOS_MINIMOS_DEL_GOLPE : SEGUNDOS_MINIMOS_DEL_EFECTO)) continue
    if (EFECTOS_SOBRE_EL_VIDEO.has(id) && !conVideo) continue
    if (id === 'indice') {
      const lista = listaDelIndice(o.lista, segundos)
      if (lista) buenos.push({ id, desde, hasta, lista })
      continue
    }
    if (EFECTOS_SIN_TEXTO.has(id)) {
      buenos.push({ id, desde, hasta })
      continue
    }
    const texto = textoDelEfecto(id, o.texto)
    if (!texto) continue
    if (id === 'teclas_que_predicen') {
      const sug = Array.isArray(o.sugerencias) ? o.sugerencias.map((x) => limpio(typeof x === 'string' ? x : '')) : []
      if (sug.length !== 3 || sug.some((x) => !x || letras(x).length > LETRAS_MAXIMAS_DEL_RENGLON)) continue
      buenos.push({ id, desde, hasta, texto, sugerencias: sug })
      continue
    }
    const conBajada = id === 'billete' || id === 'portada_de_diario'
    const bajada = conBajada ? limpio(typeof o.bajada === 'string' ? o.bajada : '') : ''
    if (bajada && letras(bajada).length > (id === 'portada_de_diario' ? LETRAS_MAXIMAS_DE_LA_CABECERA : LETRAS_MAXIMAS_DE_LA_BAJADA)) continue
    if (id === 'portada_de_diario' && !bajada) continue
    buenos.push(bajada ? { id, desde, hasta, texto, bajada } : { id, desde, hasta, texto })
  }
  buenos.sort((a, b) => a.desde - b.desde)
  const sinEncimar: EfectoEncima[] = []
  for (const e of buenos) {
    if (sinEncimar.some((p) => p.id === e.id && e.desde < p.hasta)) continue
    sinEncimar.push(e)
  }
  return sinEncimar
}

/** los renglones del índice: texto limpio que cabe, segundo dentro de la pieza, en orden creciente · null = no cuadra */
function listaDelIndice(v: unknown, segundos: number): Array<{ texto: string; desde: number }> | null {
  if (!Array.isArray(v)) return null
  const xs: Array<{ texto: string; desde: number }> = []
  for (const x of v) {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
    const texto = limpio(typeof o.texto === 'string' ? o.texto : '')
    if (!texto || letras(texto).length > LETRAS_MAXIMAS_DEL_RENGLON || !finito(o.desde) || o.desde < 0 || o.desde >= segundos) return null
    xs.push({ texto, desde: r4(o.desde) })
  }
  if (xs.length < RENGLONES_DEL_INDICE.min || xs.length > RENGLONES_DEL_INDICE.max) return null
  for (let i = 1; i < xs.length; i++) if (!(xs[i].desde > xs[i - 1].desde)) return null
  return xs
}

/** el reloj de los efectos que corre DENTRO de la página (las pruebas lo ejecutan tal cual). `__ZR_EFECTOS__` = `{ ancho, alto, efectos: [{ id, k, desde, hasta, n }] }` */
export const MOTOR_DE_LOS_EFECTOS = `(function(){
var Z=__ZR_EFECTOS__;
function cl(x){return x<0?0:x>1?1:x}
function tr(u,a,b){return cl((u-a)/(b-a))}
function sale(x){var y=1-x;return 1-y*y*y}
function suave(x){return x<0.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}
function r4(n){return Math.round(n*10000)/10000}
function el(id){return document.getElementById(id)}
function op(id,v){var e=el(id);if(e)e.style.opacity=String(r4(v))}
function tf(id,s){var e=el(id);if(e)e.style.transform=s}
function st(id,p,v){var e=el(id);if(e)e.style[p]=v}
var kx=Z.ancho/720,ky=Z.alto/1280;
function lapiz(f,u,dentro){var p='ef'+f.k;op(p,dentro?(u<0.92?1:1-tr(u,0.92,1)):0);if(!dentro)return;
var a=suave(tr(u,0.045,0.727)),b=sale(tr(u,0.682,0.909));st(p+'-t','strokeDashoffset',String(r4(f.n*(1-a))));st(p+'-t','fillOpacity',String(r4(b)));st(p+'-t','strokeWidth',String(r4(f.g*(1-b))))}
function navaja(f,u,dentro){var p='ef'+f.k;var v=dentro?1:0;op(p+'-negro',v);op(p+'-a',v);op(p+'-b',v);
var m=u<0.25?0:u<0.6?suave(tr(u,0.25,0.6)):u<0.85?1:1-suave(tr(u,0.85,1));if(!dentro)m=0;
var dx=r4(26*kx*m),dy=r4(46*ky*m);tf(p+'-a','translate('+(-dx)+'px,'+(-dy)+'px)');tf(p+'-b','translate('+dx+'px,'+dy+'px)');
var s=tr(u,0,0.2025);tf(p+'-tajo','rotate(-4.8deg) scaleX('+r4(dentro?s:0)+')');op(p+'-tajo',dentro?1-tr(u,0.2025,0.45):0)}
function papel(f,u,dentro){var p='ef'+f.k;var v=dentro?tr(u,0,0.08):0;op(p+'-i',v);op(p+'-d',v);
var m=dentro?suave(tr(u,0.45,1)):0;tf(p+'-i','translateX('+r4(-560*kx*m)+'px) rotate('+r4(-7*m)+'deg)');tf(p+'-d','translateX('+r4(560*kx*m)+'px) rotate('+r4(7*m)+'deg)')}
function billete(f,u,dentro){var p='ef'+f.k;op(p,dentro?1:0);if(!dentro)return;
var c=tr(u,0.15,0.5),e=c<1?1+Math.sin(c*Math.PI)*0.12:1;tf(p+'-cifra','scale('+r4((0.8+0.2*sale(c))*e)+')');op(p+'-cifra',c);op(p+'-que',tr(u,0.3,0.6))}
function comentario(f,u,dentro,s){var p='ef'+f.k;op(p,dentro?1:0);if(!dentro)return;
var d=f.hasta-f.desde,paso=f.n>1?Math.min(0.2,Math.max(0,(d-1.05)/(f.n-1))):0;
for(var i=0;i<f.n;i++){var v=cl((s-0.2-paso*i)/0.55),y,g;
if(v<0.8){var w=v/0.8;w=w*w;y=-760*ky*(1-w)+8*ky*w;g=-20+23*w}else{var w2=(v-0.8)/0.2;y=8*ky*(1-w2);g=3*(1-w2)}
op(p+'-l-'+(i+1),v>0?1:0);tf(p+'-l-'+(i+1),'translateY('+r4(y)+'px) rotate('+r4(g)+'deg)')}
op(p+'-c',Math.floor(s/0.25)%2===0?1:0)}
function hz(a,b){var v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)}
function glitch(f,u,dentro,s){var p='ef'+f.k;var n=Math.floor((f.desde+s)*30+1e-6);var fu=dentro?1-Math.abs(2*u-1):0;
for(var i=1;i<=f.n;i++){var q=p+'-g-'+i;op(q,dentro?1:0);if(!dentro)continue;
var y=r4(hz(n,i)*90),a=r4(4+hz(n,i+50)*14);st(q,'clipPath','inset('+y+'% 0 '+r4(Math.max(0,100-y-a))+'% 0)');
tf(q,'translateX('+r4((hz(n,i+99)-0.5)*90*kx*fu)+'px)');var c=r4(10*kx*fu);st(q,'filter','drop-shadow('+c+'px 0 0 rgba(255,42,42,.75)) drop-shadow('+(-c)+'px 0 0 rgba(32,224,255,.75))')}}
function destello(f,u,dentro){var p='ef'+f.k;var c=0.12/0.42;op(p,dentro?(u<c?suave(u/c):1-suave((u-c)/(1-c))):0)}
function textoGlitch(f,u,dentro,s){var p='ef'+f.k;op(p,dentro?1:0);if(!dentro)return;var n=Math.floor((f.desde+s)*30+1e-6);var g=u>=0.3&&u<0.57;
op(p+'-r',g?1:0);op(p+'-c',g?1:0);
tf(p+'-r','translate('+r4((hz(n,1)-0.5)*16*kx)+'px,'+r4((hz(n,2)-0.5)*6*ky)+'px)');tf(p+'-c','translate('+r4((hz(n,3)-0.5)*16*kx)+'px,'+r4((hz(n,4)-0.5)*6*ky)+'px)');
tf(p+'-t','translateX('+r4(g?(hz(n,5)-0.5)*6*kx:0)+'px)')}
function brillo(f,u,dentro){var p='ef'+f.k;op(p,dentro?1:0);if(!dentro)return;tf(p+'-b','translateX('+r4((-0.6+suave(u)*2.2)*Z.ancho)+'px) rotate(15deg)')}
function indice(f,u,dentro,s){var p='ef'+f.k;op(p,dentro?(u<0.12?sale(tr(u,0,0.12)):1-tr(u,0.9,1)):0);if(!dentro)return;var t=f.desde+s,a=-1;
for(var i=0;i<f.r.length;i++)if(t>=f.r[i])a=i;
for(var j=0;j<f.r.length;j++){op(p+'-r-'+(j+1),j===a?1:0.45);tf(p+'-r-'+(j+1),'translateX('+r4(j===a?14*kx:0)+'px)')}}
function teclas(f,u,dentro){var p='ef'+f.k;op(p,dentro?1:0);if(!dentro)return;
var sube=u<0.12?sale(tr(u,0,0.12)):u>0.9?1-suave(tr(u,0.9,1)):1;tf(p+'-tec','translateY('+r4(560*ky*(1-sube))+'px)');op(p+'-campo',sube);
var n=Math.floor(tr(u,0.12,0.5)*f.n+1e-9);for(var i=0;i<f.n;i++)op(p+'-l-'+(i+1),i<n?1:0);
var pulsada=(n>0&&u<0.52)?f.letra[n-1]:'';for(var q=0;q<f.teclas.length;q++)st(p+'-k-'+(q+1),'background',f.teclas[q]===pulsada?'#9aa0aa':'');
for(var j=0;j<3;j++){var v=tr(u,0.52+0.07*j,0.64+0.07*j);op(p+'-s-'+(j+1),v);tf(p+'-s-'+(j+1),'translateY('+r4(18*ky*(1-sale(v)))+'px)')}}
function clavado(f,u,dentro){var p='ef'+f.k;op(p,dentro?(u<0.08?tr(u,0,0.08):1-tr(u,0.86,1)):0);if(!dentro)return;
var z=tr(u,0.3,1);tf(p+'-g','scale('+r4(1+z*z*z*59)+')')}
function portada(f,u,dentro){var p='ef'+f.k;op(p,dentro?(u<0.1?tr(u,0,0.1):1-tr(u,0.9,1)):0);if(!dentro)return;
var e=u<0.15?1.12-0.12*sale(tr(u,0,0.15)):1+Math.pow(tr(u,0.62,1),2)*(f.z-1);tf(p+'-pag','scale('+r4(e)+')');op(p+'-tinta',1-tr(u,0.8,1))}
var dib={palabra_a_lapiz:lapiz,corte_de_navaja:navaja,papel_que_se_rasga:papel,billete:billete,comentario_que_cae:comentario,glitch_en_el_corte:glitch,destello_blanco:destello,texto_con_glitch:textoGlitch,brillo_que_cruza:brillo,indice:indice,teclas_que_predicen:teclas,clavado_en_la_letra:clavado,portada_de_diario:portada};
function pintar(t){for(var i=0;i<Z.efectos.length;i++){var f=Z.efectos[i];var dentro=t>=f.desde&&t<f.hasta;var u=cl((t-f.desde)/(f.hasta-f.desde));dib[f.id](f,u,dentro,t-f.desde)}}
window.__zrAlSeek=(window.__zrAlSeek||[]).concat([pintar]);
})();`

/** lo que la composición necesita para dibujar los efectos: las medidas, el video (para las mitades del corte) y la tipografía del titular */
export interface LienzoDeLosEfectos {
  ancho: number
  alto: number
  segundos: number
  video: string
  titular: string
  /** la letra del cuerpo del manual (índice, teclado); sin ella, la del titular */
  cuerpo?: string
  /** el color de la marca (el fondo del clavado en la letra); sin él, casi negro */
  color?: string
}

/**
 * las piezas del documento para los efectos (ya validados): `css`, `bajo` (las mitades del corte de navaja, justo encima del video y debajo de
 * los textos), `encima` (lo demás, debajo de subtítulos y cierre) y `script` (el reloj, que va ANTES de la línea de animación). Puro.
 */
export function htmlDeLosEfectos(efectos: readonly EfectoEncima[], l: LienzoDeLosEfectos): { css: string; bajo: string; encima: string; script: string } {
  const { ancho: W, alto: H } = l
  const kx = W / 720
  const ky = H / 1280
  const px = (n: number) => `${Math.round(n)}px`
  const s = (n: number) => String(r4(n))
  const fuente = `'${l.titular}',serif`
  const fCuerpo = `'${l.cuerpo ?? l.titular}',sans-serif`
  const marca = /^#[0-9a-f]{6}$/i.test(l.color ?? '') ? (l.color as string) : '#111111'
  // la foto de la portada (en el lienzo de 720×1280: x 60, y 430, 600×420) · para llenar la pantalla, la página crece tanto como
  const foto = { x: 60 * kx, y: 430 * ky, w: 600 * kx, h: 420 * ky }
  const zoomDeLaPortada = r4(Math.max(W / foto.w, H / foto.h) * 1.04)
  const filas = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm']
  /** 29-dic · M4 (2b) · la letra más grande (hasta `tope`) con la que `n` letras entran en `ancho` (una letra de palo seco ocupa ~0,6 de su cuerpo) */
  const cabe = (tope: number, ancho: number, n: number) => Math.round(Math.min(tope, ancho / (Math.max(1, n) * 0.6)))
  const css = [
    `.ef-capa{position:absolute;top:0;left:0;width:${W}px;height:${H}px;pointer-events:none;opacity:0}`,
    `.ef-mitad{position:absolute;top:0;left:0;width:${W}px;height:${H}px;overflow:hidden;opacity:0}`,
    `.ef-mitad video{position:absolute;top:0;left:0;width:${W}px;height:${H}px;object-fit:cover}`,
    `.ef-tajo{position:absolute;left:${px(-40 * kx)};top:${px(H / 2 - 2 * ky)};width:${px(W + 80 * kx)};height:${px(Math.max(2, 3 * kx))};background:#ffffff;box-shadow:0 0 ${px(12 * kx)} #ffffff;transform-origin:left center;transform:rotate(-4.8deg) scaleX(0);opacity:0}`,
    `.ef-lapiz text{font-family:${fuente};font-style:italic;fill:#ffffff;stroke:#ffffff}`,
    `.ef-hoja{position:absolute;top:0;left:0;width:${W}px;height:${H}px;background:#f1ead9 repeating-linear-gradient(0deg,rgba(0,0,0,.025) 0 2px,transparent 2px 5px);opacity:0}`,
    `.ef-hoja b{position:absolute;top:${px(560 * ky)};left:0;width:${W}px;text-align:center;font-family:${fuente};font-size:${px(118 * kx)};color:#1a1a1a;font-weight:700;white-space:nowrap}`,
    `.ef-billete .grabado{position:absolute;inset:0;background:repeating-linear-gradient(115deg,rgba(18,52,38,.55) 0 1.4px,transparent 1.4px 4px);mix-blend-mode:multiply;backdrop-filter:grayscale(1) sepia(.35) hue-rotate(70deg) contrast(1.7) brightness(1.05);-webkit-backdrop-filter:grayscale(1) sepia(.35) hue-rotate(70deg) contrast(1.7) brightness(1.05)}`,
    `.ef-billete .marco{position:absolute;inset:${px(34 * kx)};border:${px(6 * kx)} double #1d3b2d;border-radius:${px(26 * kx)};box-shadow:inset 0 0 0 ${px(10 * kx)} rgba(241,234,217,.9),inset 0 0 0 ${px(13 * kx)} #1d3b2d}`,
    `.ef-billete .cifra{position:absolute;left:0;width:${W}px;bottom:${px(250 * ky)};text-align:center;font-family:${fuente};color:#f4eedc;font-size:${px(132 * kx)};font-weight:700;letter-spacing:4px;text-shadow:3px 3px 0 #1d3b2d;opacity:0}`,
    `.ef-billete .que{position:absolute;left:0;width:${W}px;bottom:${px(212 * ky)};text-align:center;color:#f4eedc;font-size:${px(30 * kx)};letter-spacing:6px;font-weight:700;text-transform:uppercase;text-shadow:2px 2px 0 #1d3b2d;opacity:0}`,
    `.ef-caja{position:absolute;left:${px(40 * kx)};right:${px(40 * kx)};bottom:${px(280 * ky)};height:${px(120 * kx)};border-radius:${px(60 * kx)};background:rgba(255,255,255,.95);box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;align-items:center;padding:0 ${px(34 * kx)};gap:4px;font-size:${px(52 * kx)};font-weight:700;color:#111111;overflow:hidden}`,
    `.ef-caja .l{display:inline-block;white-space:pre;opacity:0}`,
    `.ef-caja .cursor{width:4px;height:${px(58 * kx)};background:#111111;margin-left:4px}`,
    // S4-18 (1) · los 4 del boceto del 22-dic
    `.ef-banda{position:absolute;top:0;left:0;width:${W}px;height:${H}px;overflow:hidden;opacity:0}`,
    `.ef-banda video{position:absolute;top:0;left:0;width:${W}px;height:${H}px;object-fit:cover}`,
    `.ef-destello{background:#ffffff}`,
    `.ef-glitch span{position:absolute;left:0;width:${W}px;top:${px(H * 0.72 - 24 * kx)};text-align:center;font-family:'${l.titular}',sans-serif;font-weight:900;font-size:${px(68 * kx)};letter-spacing:1px;white-space:nowrap;line-height:1}`,
    `.ef-glitch .r{color:#ff2a2a;mix-blend-mode:screen;opacity:0}`,
    `.ef-glitch .c{color:#20e0ff;mix-blend-mode:screen;opacity:0}`,
    `.ef-glitch .t{color:#ffffff;text-shadow:0 2px ${px(8 * kx)} rgba(0,0,0,.45)}`,
    `.ef-brillo{overflow:hidden}`,
    `.ef-brillo i{position:absolute;top:${px(-0.3 * H)};left:${px(-0.25 * W)};width:${px(0.5 * W)};height:${px(1.6 * H)};background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.55),rgba(255,255,255,0));mix-blend-mode:screen}`,
    // M4 (2b) · los 4 del boceto del 21-dic
    `.ef-indice{position:absolute;left:${px(36 * kx)};top:${px(170 * ky)};padding:${px(22 * kx)} ${px(28 * kx)};border-radius:${px(22 * kx)};background:rgba(10,10,10,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:${fCuerpo};color:#ffffff}`,
    `.ef-indice i{display:block;font-style:normal;font-size:${px(22 * kx)};letter-spacing:3px;text-transform:uppercase;opacity:.7;margin-bottom:${px(10 * kx)}}`,
    `.ef-indice b{display:block;font-size:${px(34 * kx)};font-weight:700;line-height:1.45;white-space:nowrap;opacity:.45}`,
    `.ef-campo{position:absolute;left:${px(50 * kx)};right:${px(50 * kx)};top:${px(470 * ky)};height:${px(96 * kx)};border-radius:${px(48 * kx)};background:#ffffff;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;align-items:center;padding:0 ${px(36 * kx)};font-family:${fCuerpo};font-size:${px(46 * kx)};font-weight:700;color:#111111;opacity:0}`,
    `.ef-campo .l{white-space:pre;opacity:0}`,
    `.ef-teclado{position:absolute;left:0;bottom:0;width:${W}px;padding:${px(14 * kx)} ${px(8 * kx)} ${px(40 * ky)};background:#d1d4da;font-family:${fCuerpo};box-sizing:border-box}`,
    `.ef-sug{display:flex;justify-content:space-around;padding:${px(10 * kx)} 0 ${px(16 * kx)};font-size:${px(30 * kx)};font-weight:600;color:#111111}`,
    `.ef-sug span{flex:1 1 0;text-align:center;opacity:0;white-space:nowrap}`,
    `.ef-fila{display:flex;justify-content:center;gap:${px(8 * kx)};margin-top:${px(10 * kx)}}`,
    `.ef-fila span{width:${px(60 * kx)};height:${px(80 * kx)};border-radius:${px(10 * kx)};background:#f7f7f9;box-shadow:0 2px 0 #9a9ca3;display:flex;align-items:center;justify-content:center;font-size:${px(32 * kx)};color:#111111}`,
    `.ef-pag{position:absolute;top:0;left:0;width:${W}px;height:${H}px;transform-origin:${px(foto.x + foto.w / 2)} ${px(foto.y + foto.h / 2)}}`,
    `.ef-cabecera{position:absolute;left:0;top:${px(70 * ky)};width:${W}px;text-align:center;font-family:${fuente};font-size:${px(78 * kx)};font-weight:700;color:#141414;white-space:nowrap}`,
    `.ef-raya{position:absolute;left:${px(60 * kx)};width:${px(600 * kx)};border-top:${px(3 * kx)} solid #141414}`,
    `.ef-titular{position:absolute;left:${px(60 * kx)};width:${px(600 * kx)};top:${px(205 * ky)};font-family:${fuente};font-size:${px(54 * kx)};font-weight:700;line-height:1.05;color:#141414}`,
    `.ef-tinta{position:absolute;left:${px(foto.x)};top:${px(foto.y)};width:${px(foto.w)};height:${px(foto.h)};backdrop-filter:grayscale(1) contrast(1.6) brightness(1.05);-webkit-backdrop-filter:grayscale(1) contrast(1.6) brightness(1.05);background:radial-gradient(rgba(20,20,20,.35) 1px,transparent 1.4px) 0 0/${px(5 * kx)} ${px(5 * kx)}}`,
    `.ef-columnas{position:absolute;left:${px(60 * kx)};top:${px(880 * ky)};width:${px(600 * kx)};height:${px(330 * ky)};background:repeating-linear-gradient(180deg,#9b968a 0 ${px(5 * ky)},transparent ${px(5 * ky)} ${px(16 * ky)})}`,
  ].join('\n')
  const bajo: string[] = []
  const encima: string[] = []
  const datos: Array<{ id: IdDeEfectoEncima; k: number; desde: number; hasta: number; n: number; g?: number; r?: number[]; teclas?: string[]; letra?: string[]; z?: number }> = []
  efectos.forEach((e, i) => {
    const k = i + 1
    const p = `ef${k}`
    if (e.id === 'corte_de_navaja') {
      const copia = (lado: 'a' | 'b', poligono: string) =>
        `<div id="${p}-${lado}" class="ef-mitad" style="clip-path:polygon(${poligono})"><video id="${p}-${lado}-video" class="clip" src="${l.video}" data-start="0" data-duration="${s(l.segundos)}" data-track-index="${10 + 2 * i + (lado === 'a' ? 0 : 1)}" muted playsinline></video></div>`
      bajo.push(`<div id="${p}-negro" class="ef-capa" style="background:#0b0b0b"></div>${copia('a', '0 0,100% 0,100% 47%,0 53%')}${copia('b', '0 53%,100% 47%,100% 100%,0 100%')}<div class="ef-capa" style="opacity:1"><div id="${p}-tajo" class="ef-tajo"></div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
      return
    }
    if (e.id === 'glitch_en_el_corte') {
      // cada banda, una copia del video con id y pista propios (como las mitades del corte de navaja)
      const bandas = Array.from({ length: BANDAS_DEL_GLITCH }, (_, j) =>
        `<div id="${p}-g-${j + 1}" class="ef-banda"><video id="${p}-g-${j + 1}-video" class="clip" src="${l.video}" data-start="0" data-duration="${s(l.segundos)}" data-track-index="${100 + BANDAS_DEL_GLITCH * i + j}" muted playsinline></video></div>`).join('')
      bajo.push(bandas)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: BANDAS_DEL_GLITCH })
      return
    }
    if (e.id === 'destello_blanco') {
      encima.push(`<div id="${p}" class="ef-capa ef-destello"></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
      return
    }
    if (e.id === 'brillo_que_cruza') {
      encima.push(`<div id="${p}" class="ef-capa ef-brillo"><i id="${p}-b"></i></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
      return
    }
    if (e.id === 'indice') {
      const rs = e.lista ?? []
      encima.push(`<div id="${p}" class="ef-capa"><div class="ef-indice"><i>en este video</i>${rs.map((r, j) => `<b id="${p}-r-${j + 1}">${escaparHtml(r.texto)}</b>`).join('')}</div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: rs.length, r: rs.map((r) => r.desde) })
      return
    }
    const t = e.texto ?? ''
    if (e.id === 'texto_con_glitch') {
      const x = escaparHtml(t)
      encima.push(`<div id="${p}" class="ef-capa ef-glitch"><span id="${p}-r" class="r">${x}</span><span id="${p}-c" class="c">${x}</span><span id="${p}-t" class="t">${x}</span></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
      return
    }
    if (e.id === 'teclas_que_predicen') {
      const ls = letras(t)
      const teclas = filas.flatMap((f) => letras(f))
      let q = 0
      const fila = (f: string) => `<div class="ef-fila">${letras(f).map((c) => `<span id="${p}-k-${++q}">${c}</span>`).join('')}</div>`
      const sug = e.sugerencias ?? []
      encima.push(`<div id="${p}" class="ef-capa"><div id="${p}-campo" class="ef-campo">${ls.map((c, j) => `<span id="${p}-l-${j + 1}" class="l">${escaparHtml(c)}</span>`).join('')}</div><div id="${p}-tec" class="ef-teclado"><div class="ef-sug" style="font-size:${cabe(30 * kx, (W - 16 * kx) / 3 - 12 * kx, Math.max(...sug.map((x) => letras(x).length)))}px">${sug.map((x, j) => `<span id="${p}-s-${j + 1}">${escaparHtml(x)}</span>`).join('')}</div>${filas.map(fila).join('')}</div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: ls.length, teclas, letra: ls.map((c) => c.toLowerCase()) })
      return
    }
    if (e.id === 'clavado_en_la_letra') {
      const m = `${p}-m`
      encima.push(`<div id="${p}" class="ef-capa"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#ffffff"/><g id="${p}-g" style="transform-origin:${Math.round(W / 2)}px ${Math.round(H / 2)}px"><text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + 330 * kx)}" text-anchor="middle" font-family="${escaparHtml(fuente)}" font-weight="700" font-size="${Math.round(940 * kx)}" fill="#000000">${escaparHtml(t)}</text></g></mask></defs><rect width="${W}" height="${H}" fill="${marca}" mask="url(#${m})"/></svg></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
      return
    }
    if (e.id === 'portada_de_diario') {
      const m = `${p}-m`
      encima.push(`<div id="${p}" class="ef-capa"><div id="${p}-pag" class="ef-pag"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="position:absolute;top:0;left:0"><defs><mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#ffffff"/><rect x="${Math.round(foto.x)}" y="${Math.round(foto.y)}" width="${Math.round(foto.w)}" height="${Math.round(foto.h)}" fill="#000000"/></mask></defs><rect width="${W}" height="${H}" fill="#efe9dc" mask="url(#${m})"/></svg><div class="ef-cabecera" style="font-size:${cabe(78 * kx, 600 * kx, letras(e.bajada ?? '').length)}px">${escaparHtml(e.bajada ?? '')}</div><div class="ef-raya" style="top:${px(170 * ky)}"></div><div class="ef-raya" style="top:${px(182 * ky)}"></div><div class="ef-titular">${escaparHtml(t)}</div><div id="${p}-tinta" class="ef-tinta"></div><div class="ef-columnas"></div></div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0, z: zoomDeLaPortada })
      return
    }
    if (e.id === 'palabra_a_lapiz') {
      const tam = Math.round(Math.min(150 * kx, (W * 0.86) / Math.max(1, letras(t).length * 0.55)))
      const largo = Math.round(letras(t).length * tam * 3)
      const grosor = r4(Math.max(1.5, 2.2 * (tam / 150)))
      encima.push(`<svg id="${p}" class="ef-capa ef-lapiz" viewBox="0 0 ${W} ${H}"><text id="${p}-t" x="${Math.round(W / 2)}" y="${Math.round(520 * ky)}" text-anchor="middle" font-size="${tam}" style="fill-opacity:0;stroke-width:${grosor};stroke-dasharray:${largo};stroke-dashoffset:${largo}">${escaparHtml(t)}</text></svg>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: largo, g: grosor })
    } else if (e.id === 'papel_que_se_rasga') {
      const izq = '0 0,52% 0,47% 12%,55% 24%,46% 37%,54% 50%,45% 63%,53% 76%,47% 88%,51% 100%,0 100%'
      const der = '52% 0,100% 0,100% 100%,51% 100%,47% 88%,53% 76%,45% 63%,54% 50%,46% 37%,55% 24%,47% 12%'
      encima.push(`<div class="ef-capa" style="opacity:1"><div id="${p}-i" class="ef-hoja" style="clip-path:polygon(${izq})"><b>${escaparHtml(t)}</b></div><div id="${p}-d" class="ef-hoja" style="clip-path:polygon(${der})"><b>${escaparHtml(t)}</b></div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
    } else if (e.id === 'billete') {
      encima.push(`<div id="${p}" class="ef-capa ef-billete"><div class="grabado"></div><div class="marco"></div><div id="${p}-cifra" class="cifra">${escaparHtml(t)}</div>${e.bajada ? `<div id="${p}-que" class="que">${escaparHtml(e.bajada)}</div>` : ''}</div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: 0 })
    } else {
      const ls = letras(t)
      encima.push(`<div id="${p}" class="ef-capa"><div class="ef-caja">${ls.map((c, j) => `<span id="${p}-l-${j + 1}" class="l">${escaparHtml(c)}</span>`).join('')}<span id="${p}-c" class="cursor"></span></div></div>`)
      datos.push({ id: e.id, k, desde: e.desde, hasta: e.hasta, n: ls.length })
    }
  })
  const json = JSON.stringify({ ancho: W, alto: H, efectos: datos }).replace(/</g, '\\u003c')
  return { css, bajo: bajo.join(''), encima: encima.join(''), script: `<script>${MOTOR_DE_LOS_EFECTOS.replace('__ZR_EFECTOS__', () => json)}</script>` }
}
