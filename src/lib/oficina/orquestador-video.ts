/**
 * EL BRAZO DE VIDEO DESDE LA OFICINA · parte 2 (31-oct · orden «construir todo antes de probar»). Familia `video_mesa`: la MESA escribe el guion (dirección creativa + guionista + coach de video corto
 * + especialista de YouTube + texto + curaduría de fotos propias); lo que sigue aquí es cola mecánica:
 *   abrir_video → (mesa) → pedido_de_video → video (el brazo `POST /api/video/generate`; espera ASÍNCRONA: un turno `brazo` que el vigía sondea) → chequeos_video → (jefatura) → empaquetar_entrega_video → cierre
 * Reglas de oficio: en dry_run NO se llama al brazo (el puerto devuelve un pedido simulado); el gasto del video entra al libro de la oficina como concepto `video` con el `session_id` del libro central
 * (`vid-<request_id>`); un video que falla, se cancela o se corta por NSFW cierra el encargo FALLIDO visible (nunca se rellena); un video que no vuelve en el plazo también.
 * Todo el contacto con el mundo entra por los puertos (`P.video` es el brazo).
 */
import { conReferenciasDeEstilo, referenciasDeEstiloEncendidas, referenciasDeLaPieza, textoSinLugarParaElEstilo } from './video/referencias-de-estilo'
import { catalogoDeEstilos, type EstiloDeLaHoja } from './video/estilos'
import crypto from 'node:crypto'
import { datos, fichaNueva } from './ayudas'
import { formasDeIA, frasesDeIA, frasesEncontradas } from './frases-de-ia'
import { fichasDeLasMedidas } from './video/medidas'
import { ARTEFACTO_DE_LA_ESCUCHA, CONTRATO_DE_LA_ESCUCHA, type EscuchaDelVideo, costoEstimadoDeLaEscucha, escuchaDelArtefacto, escuchaEncendida, escuchaLegible, leerEscucha, PASO_ESCUCHAR_VIDEO, tareaDeLaEscucha } from './video/escucha'
import { bloquesEnLaRevisionEncendido, estructuraParaLaRevision, fichasDeLosBloques } from './video/bloques'
import { ARTEFACTO_REVISION_DE_CLIPS, clipsRepetidos, dictamenConLaRevision, ESQUEMA_REVISION_DE_CLIPS, fichasDeLaRevisionDeClips, leerRevisionDeClips, PASO_CUADROS_DE_LOS_REPETIDOS, PASO_REVISAR_CADA_CLIP, PASO_REVISAR_LOS_REPETIDOS, revisionDeCadaClipEncendida, revisionLegible, tareaDeLaRevisionDeClips, type ClipParaRevisar, type RondaDeRevision } from './video/cada-clip'
import { marcasLegibles, reglasDelEditorEncendidas, reglasQueNoSeCumplen, SECCION_DE_LAS_REGLAS } from './video/reglas-del-editor'
import { fechaLimiteDelBrief, parsearBrief, planDeOrigen, proporcionDelBrief, type BriefLeido } from './brief'
import { briefEsDelEncargo, claseDeLaFamilia } from './familia-del-brief'
import { claseDe } from './clase'
import { chequeosDePost, type FuentesDelCliente } from './chequeos'
import { corregirContactoDeLaPieza } from './contacto-ajeno'
import type { ContextoDelRevisor } from './ciego'
import { aUtc, chequeosDeEntrega, cuandoSePublica, manifiesto, nombreDeArchivo, textoParaCopiar, type ArchivoDeEntrega } from './entrega'
import { registrarPaso, siguientePaso, type ResultadoDePaso } from './motor'
import { materialDe } from './material-orquestador'
import { avanzar, fallar, plantillaDe, type Respuesta } from './orquestador'
import { FUNCION_DEL_BRIEF, FUNCION_DEL_MANUAL, FUNCION_DEL_PLAN, FUNCION_DEL_PORTERO } from './pedidos'
import { FUNCION_DEL_TABLERO } from './pedidos-laminas'
import type { Cambios, CotizacionDeVideo, Encargo, EstadoDelBrazo, FuentesCompletas, Puertos } from './puertos'
import { fotosPropiasConPersonas, type PermisoDePersonaReal } from './video/permisos'
import type { Estado, Ficha, Paso, Plantilla } from './tipos'
import { CATALOGO_POR_OMISION, RELACIONES_PERMITIDAS, RELACION_POR_FORMATO, RESOLUCION_APROBADA, fichaPorOmision, type CatalogoDeModelos } from '../video/parametros'
import { sessionIdDeVideo } from '../video/libro'
import { guionLegible, type PersonajeDeLaHoja, type Plano, type TraduccionDeGuion } from './video/guion'
import { LISTA_DE_FOTOS } from './mesa/pedidos'
import { aplicarTopesPorDuracion, conResolucion, costoDeVolver } from './topes-por-duracion'
import { CLAVE_DE_LA_DURACION, duracionAbierta, maximoDeLaPlantilla } from './video/duracion-de-la-pieza'
import { armarPedidoDeLaOficina, buscarFotoPropia, formatoDeEntrega, formatoDeVideo, fotosPropiasConDireccion, pedidosParaCotizar, type PedidoDeVideoDeLaOficina } from './video/pedido'
import { avisoDeLaMiradaALaMesa, leerMirada, lineaDeLaDevolucion, miradaLegible, nombreDelCuadro, PASO_MIRAR_VIDEO, tareaDeLaMirada, type CuadroDelVideo, type MiradaDelVideo, type SenalesDelVideo } from './video/mirada'
import { fotosPorEscena, nombreDeLaFotoDelGuion } from './video/guion-grafico'
import type { CuadroDelGuionSacado } from './video/cuadros'
import { CONTRATOS_EN_TEXTO } from './pedidos'
import { fotosDeReferencia, type FotoDeReferencia } from './foto-de-referencia'
import { fotoPorId } from './id-de-foto'
import { armarKitEnPiezas, configDelKit,elementosConKit, kitDe, kitsDeLaHoja, promptDelKit, promptDelKitFinal, tipoDe, type KitDelElemento } from './video/kit'
import { configDeLaPruebaDeEstilos, estilosDeLaPrueba, planoDeLaPrueba, promptDeLaPrueba, type PruebaDeEstilos, type VersionDeLaPrueba } from './video/prueba-de-estilos'
import { idDeLaGuia, promptDeLaGuia, seriePorEtapasEncendida, type GuiaDeLaSerieGenerada, type SerieDeEtapas } from './video/serie'
import { avisoDeLaRevisionALaMesa, calidadDeLaFase, criticaDuraEncendida, faseDeProduccion, hayCritica, lineaDeLaCritica, imagenesClaveVigentes, leerRevisionDeImagenesClave, pedidosDeImagenClave, promptDeImagenClave, PASO_IMAGENES_CLAVE, PASO_REVISAR_IMAGENES_CLAVE, SEGUNDOS_PARA_DOS_CUADROS, tareaDeLaRevisionDeImagenesClave, type ImagenClaveDelPlano, type ImagenesClave, type PlanoDeLaHoja } from './video/imagen-clave'
import { aprobacionDe, propuestasDe } from './video/aprobacion'
import { esCalidadDelVideo, esClaveDeEstilo, parametrosDelVideo, sonFormatosDeLaPieza } from './video/propuestas'
import { bibliotecaDelEstudio, fichaLegiblePorId, fichasCitadas } from './biblioteca-del-estudio'
import { ARTEFACTO_PEDIDO_BORRADOR, avisoDeBorradorIncompleto, borradorActivo, borradoresOmitidos, OMITIDO_APAGADO, FUNCION_BORRADOR_VIDEO, pedidosDeLosBorradores, RESOLUCION_DEL_BORRADOR_POR_OMISION, resolucionDelBorrador, type BorradorDeLaPropuesta, type BorradoresDeVideo } from './video/borradores'
import { conPrimerCuadro, pedidoComoElVideoEncendido, pedidosPorPlano, type PedidoDePlano } from './video/planos'
import { corridaUnicaEncendida, tramosDeLosClips } from './video/corrida'
import { avisoDeNoEspera, clipAnteriorDe, eslabonesDeLaCadena, esperaEnLaCadena, plazoDeLaCadena, queHacerConElEslabon, respaldoDelEslabon, ultimoCuadroContinuaEncendido, type PrimerCuadroDeLaCadena } from './video/continuidad'
import { cotizarElFinal, type CotizacionFinal } from './video/cotizacion-final'
import { FUNCION_LOCUCION, pasoDeLocucion } from './video/locucion'
import { FUNCION_LOCUCION_PROPUESTAS, pasoDeLocucionDeLasPropuestas } from './video/locucion-de-las-propuestas'
import { planosParaLosCuadros, ponerZonas, type CaraEnPantalla } from './video/cortes'
import { cortarYComponer, FUNCION_CORTAR_Y_COMPONER } from './video/paso-grabado'
import { correrAnimatic, FUNCION_ANIMATIC } from './video/paso-animatic'
import { FUNCION_SONIDO_DEL_ANIMATIC, pasoDelSonidoDelAnimatic } from './video/animatic-sonido'
import { documentoMaestroEncendido } from './documento-maestro/contrato'
// 1-ene · fila 29 (CC1) · el documento maestro dentro de video_mesa (apagado por `limites.documento_maestro`)
import { abrirDocumentoDelVideo, FUNCION_ABRIR_DOCUMENTO, FUNCION_INTEGRAR_TURNO, integrarTurno, notasDelDirectorPorPlano, PASO_DIRECTOR_PLANOS, PASO_DIRECTOR_VISION, pedidoDelDocumento, planosConLaDireccion, turnoDelPasoDeIntegracion } from './documento-maestro/en-video-mesa'
import { ensayoEncendido, ensayosParaElClip, FUNCION_ENSAYO_3D, FUNCION_ENSAYO_3D_PROPUESTAS, pasoDelEnsayo3d, pasoDelEnsayo3dDeLasPropuestas } from './video/ensayo-del-plano'
import { FUNCION_MODELO_3D, pasoDelModelo3d } from './video/modelo-3d-del-plano'
import { FUNCION_DESCRIBIR_CLIPS, pasoDescribirClips } from './video/descripciones-del-material'
import { FUNCION_LEER_TRANSCRIPCIONES, pasoLeerTranscripciones } from './video/transcripciones-del-material'
import { ARTEFACTO_LIMPIEZA_DE_VOZ, FUNCION_LIMPIEZA_DE_VOZ, pasoDeLimpiezaDeVoz } from './video/limpieza-de-voz'
import { limpiezaDeLaLista, tomasDeLaLimpieza } from './video/eleccion-de-limpieza'
import { audioSoloDeLaEscena, musicaPropiaEncendida } from './video/audio-del-clip'
import { cuadroExactoEncendido } from './video/cuadro-exacto'
import { AVISO_LOCUCION_SIN_ARTEFACTO, avisosDeLaMedida, efectosMedidosEncendido, locucionEncendida, mezclaDeLaPieza, refuerzoDeLosEfectos, sonidoEncendido, vozDeLaPieza, type ClipEnOrden, type MedidaDelSonido, type MezclaDelUnidor, type PlanoConSonido } from './video/mezcla'
import { golpeDeLaPieza } from './video/golpe-del-corte'
import { artefactoDeColocar, colocacionLegible, CONTRATO_DE_LA_COLOCACION, efectosAColocar, efectosQueSuenan, efectosVanDespues, ESQUEMA_COLOCACION, leerColocacion, loteDelPaso, lotesDeLasTiras, mezclaDeLosColocados, PASO_PONER_EFECTOS, PASO_TIRAS_DE_EFECTOS, tareaDeLaColocacion, type ColocacionJunta, type EfectoAColocar, type ImagenDeLaTira, type LoteDeLaTira } from './video/efectos-mirando'
import { leerListaDeCortes as leerLaListaDeCortes, sonidoDeLaLista, VERSION_DE_LA_LISTA_DE_CORTES } from './video/cortes'
import { comoPedidoDelBrazo, cotizarYEnviar, encuadrarFotos, leerPlanos, separarPagados, textoDeLoCobrado, unirClips, type ClipCobrado, type PlanoEnviado } from './video/motor-planos'
import { ARTEFACTO_REARMADO, revisarLineaEditada } from './video/linea-editada'
import { aplicarElCambio, ARTEFACTO_CAMBIO, ARTEFACTO_CAMBIO_PEDIDO, CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA, cotizacionDelCambio, ESQUEMA_CAMBIO, RESOLUCION_DE_LA_VISTA_PREVIA, resolucionDeLaVersion, vistaPreviaA540pEncendida, leerCambio, PASO_APLICAR_CAMBIO, PASO_INTERPRETAR_CAMBIO, tareaDelCambio, type CambioLeido, type CambioPedido } from './video/cambio'
import { ARTEFACTO_DEL_DIRECTOR, dictamenLegible, directorEncendido, directorRevisaLasFichas, fichasElegidasDeLaPieza, efectosDeLosPlanos, efectosParaElDirector, efectosQueQuedan, ESQUEMA_DIRECTOR, instantesDelClip, leerDirector, PASO_CUADROS_DE_LOS_CLIPS, PASO_DIRIGIR_PLANOS, PASO_UNIR_DIRIGIDO, planosDirigidos, tareaDelDirector, type ClipParaElDirector, type DictamenDelDirector } from './video/director'
import { componerConPalabras, empezarComposicion, empezarRearmado, pasoDeComposicion, type LineaDeLaPieza, type ComposicionGuardada, type ContextoDeComposicion, type InfoDelCompuesto, type VideoUnido } from './video/motor-composicion'
import { ARTEFACTO_SUBTITULADO, ESQUEMA_SUBTITULADO, locucionDeLaPieza, palabrasParaComponer, PASO_COMPONER_SUBTITULOS, PASO_SUBTITULAR, subtituladoEncendido, tareaDelSubtitulado, vocabularioDeLaMarca, type OidoDeLaPieza, type SubtituladoGuardado } from './video/subtitulado'
import type { PlanoParaComponer } from './video/composicion-del-video'
import { avisoDeEfectosQueNoSalen } from './video/avisos-de-efectos'
import { devolucionDeLaRevision, ESQUEMA_MONTAJE, leerListaDeCortes, leerMaterialGrabado, materialParaElMontajista, PASO_MONTAR, tareaDelMontajista, verificarLista, type ListaDeCortes, type MaterialGrabado } from './video/montajista'
import { comoDataUri, disenoDeAnuncio } from './composicion'
import { guiaDeCorteEncendida } from './video/guia-de-corte'

/** 17-nov · DECISIÓN de Emilio: el rótulo de la entrega dice que el video y su audio son GENERADOS; ya no afirma «sin voces» (la voz la decide la mesa) */
/** revisión 2 · pregunta 4 · el rótulo de la ficha del gasto sobre el tope por video: no bloquea; el cierre lo convierte en UNA alarma de gasto */
export const TOPE_POR_VIDEO = 'tope por video'

export const ROTULO_DEL_VIDEO_GENERADO = '⚠️ El video es GENERADO por un modelo (Seedance), no una grabación real; su audio también es generado.'

/** para la jefatura: qué es el contexto «lo que vio el agente» */
/** 29-dic · (CC3) la función de la escucha para la jefatura */
export const FUNCION_DE_LA_ESCUCHA = 'lo que un modelo que recibió el video ENTERO, con su sonido, oyó segundo a segundo; es dato, no un veredicto: el sonido del video terminado'
export const FUNCION_DE_LA_COLOCACION = 'dónde suena cada efecto de sonido del video terminado: lo que movió, dejó o quitó el agente que miró las tiras de cuadros; es dato, no un veredicto'
export const FUNCION_DE_LA_MIRADA = 'lo que un agente con visión vio en los cuadros del video terminado (uno por plano), comparado con el guion y la fila; la imagen manda si no coinciden'

export type FamiliaDeVideo = 'video'
export const familiaDeVideo = (pl: Pick<Plantilla, 'clase'>): FamiliaDeVideo | null => (claseDe(pl) === 'video' ? 'video' : null)

/** el mismo marcador de lo simulado que usa `adaptadores.ts` (`PREFIJO_DRY`): `descargar` lo reconoce y no sale a la red */
const PREFIJO_DRY = 'https://dry.invalid/'
/** cuánto espera la oficina a que el brazo entregue un video antes de darlo por perdido (el brazo tarda ≈ 5–8 min por video; el peor caso medido 31-oct fue ≈ 7 min) */
export const MINUTOS_PARA_ESPERAR_AL_BRAZO = 45
/** 11-nov · #21 · lo que se mide del brazo: sus turnos terminados (`lectorDeVidaDeLaOficina` en `vigia.ts` lee `brazo:video` en los turnos de la oficina) */
export const AGENTE_DEL_BRAZO = 'brazo:video'

const r = (status: number, cuerpo: Record<string, unknown>): Respuesta => ({ status, cuerpo })
const sha = (x: unknown) => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex')
const txt = (x: unknown): string => (typeof x === 'string' ? x : x == null ? '' : String(x))
const arr = <T = string>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : [])
const turnoDe = (e: Estado) => e.pasos_ejecutados + 1

export interface BaseV { brief: BriefLeido; proporcion: string; /** 11-nov · regla #17 · la proporción del brief no la admitía el generador: se usó la de por omisión (se avisa en la hoja de publicar) */ aviso_proporcion?: string; F: FuentesCompletas; familia: 'video'; plataforma: string; elementos: never[]; formato_video: string; /** 17-nov · Sprint 3 · T1 · el catálogo de modelos que leyó el encargo al ABRIR (el mismo que valida la ruta); los encargos de antes no lo traen: el del código */ catalogo_de_modelos?: CatalogoDeModelos; /** 17-nov · T1b (corrección Lenovo) · las fotos propias con personas: viajan como material del cliente (él responde por su material); se dejan anotadas */ fotos_con_personas_del_cliente?: string[] }
const baseV = (e: Estado): BaseV => datos(e, 'encargo') as unknown as BaseV

/** lo que la mesa deja en el artefacto `guion` */
export type GuionDeLaMesa = TraduccionDeGuion & { texto: string }
/** lo que deja el paso `video` (y lo que lee todo lo de después) */
export interface VideoDelEncargo {
  request_id: string
  status: string
  simulado: boolean
  video_url: string | null
  url_proveedor: string | null
  copia: 'bucket' | 'solo_proveedor' | 'simulada' | null
  costo_usd: number
  costo_estimado_usd: number
  expires_at: string | null
  enviado_en: string
  terminado_en: string | null
  aviso?: string | null
  error?: string | null
  /** 11-nov · camino B · los clips de cada plano que se unieron (en orden) */
  planos?: Array<{ n: number; request_id: string; costo_usd: number; video_url: string }>
  /** 18-nov · T5 tramo 3 · si se compuso con la marca (y si no, por qué); solo con `limites.video.componer` */
  compuesto?: InfoDelCompuesto
  /** 21-dic · M6 (CC3) · la medida del sonido de la pieza (`limites.video.efectos_medidos`): todo aquí; a Riesgos solo lo fuera de rango */
  medida_del_sonido?: MedidaDelSonido
  /** M14 · con el director encendido, el paso `video` deja los clips SUELTOS (sin unir): los mira el director y los une `unir_dirigido` */
  por_unir?: true
  /** 10-dic · E2 · el subtitulado encendido: el paso que une dejó el borrador del oído; lo corrige `subtitular` y lo rinde `componer_subtitulos` */
  por_subtitular?: true
  oido?: OidoDeLaPieza
  subtitulado_pendiente?: ComposicionGuardada
  /** M14 · lo que pasó con el dictamen al unir: qué planos se rehicieron y cuáles no (con el porqué) */
  director?: LoQueHizoElDirector
  /** 13-dic · Sprint 4 · material grabado (`cortar_y_componer`): lo que dice cada corte (la Locución del grabado), las caras que se ven y la relación · sin guion */
  locucion?: string | null
  caras?: CaraEnPantalla[]
  relacion?: string
  resolucion?: string
}
/** M14 · lo que `unir_dirigido` hizo con el dictamen (va al artefacto `video` y a la ficha) */
export interface LoQueHizoElDirector { rehechos: number[]; sin_rehacer: Array<{ n: number; porque: string }>; legible: string }
interface EnvioGuardado { request_id: string; status: string; costo_estimado_usd: number; costo_lista_usd?: number; descuento_pct?: number; enviado_en: string; n: number; /** 11-nov · camino B · un envío por plano */ planos?: PlanoEnviado[]; /** 17-nov · §2 de CC7 · el envío falló a mitad: el motivo; se espera a los enviados para anotar lo cobrado y el lote no se une */ lote_incompleto?: string; /** 18-nov · T5 tramo 3 · el video unido se está componiendo (las fases se retoman entre vueltas) */ composicion?: ComposicionGuardada; /** M14 · el director está encendido: este envío NO se une, deja los clips sueltos */ solo_clips?: true; /** M14 · lo que `unir_dirigido` hizo con el dictamen */ director?: LoQueHizoElDirector; /** 22-dic · M10 (c) · los planos cotizados que esperan a su plano anterior (salen en las vueltas del vigía) */ en_cadena?: Array<{ pedido: PedidoDePlano; costo_estimado_usd: number }>; /** 22-dic · M10 (c) · el tope del video (cada eslabón sale con lo que le queda) */ tope_usd?: number; /** 22-dic · M10 (c) · la cadena más larga: el plazo de la espera crece una tanda por eslabón */ eslabones?: number; /** 22-dic · M10 (c) · los respaldos y los planos que no salieron: van al aviso del video */ avisos_de_continuidad?: string[] }

/** 18-nov · T5 tramo 3 · se enciende por la plantilla (`limites.video.componer: true`); apagado => el video unido sale como hoy */
export const componerEncendido = (pl: Plantilla): boolean => ((pl.limites.video ?? {}) as { componer?: unknown }).componer === true
/** 16-dic · OBSERVACIÓN de Emilio (muestra 06) · cada texto de plano entra (sube y aparece); se enciende por la plantilla (`limites.video.entrada_del_texto: true`) */
/** 31-dic · S4-03 (g) · formato «explicador» (`limites.video.formato_explicador`): APAGADO salvo `true` */
export const formatoExplicadorEncendido = (pl: Plantilla): boolean => ((pl.limites.video ?? {}) as { formato_explicador?: unknown }).formato_explicador === true
export const entradaDelTextoEncendida = (pl: Plantilla): boolean => ((pl.limites.video ?? {}) as { entrada_del_texto?: unknown }).entrada_del_texto === true
/** 21-dic · M4 (1) · los efectos con nombre se dibujan encima del video; se enciende por la plantilla (`limites.video.efectos_encima: true`, solo el booleano) */
export const efectosEncimaEncendidos = (pl: Plantilla): boolean => ((pl.limites.video ?? {}) as { efectos_encima?: unknown }).efectos_encima === true
/**
 * 30-nov · decisión de Emilio («no se enciende para todos: una opción a elegir en cada propuesta») · ¿se compone ESTA pieza?
 * Manda lo que el dueño eligió al aprobar (`texto_animado`); sin elección guardada (aprobaciones de antes, o un solo guion sin propuestas), manda la plantilla.
 */
export function componerLaPieza(pl: Plantilla, e: Pick<Estado, 'artefactos'>): boolean {
  const a = aprobacionDe(e)
  if (a?.estado === 'aprobada' && typeof a.texto_animado === 'boolean') return a.texto_animado
  return componerEncendido(pl)
}
/**
 * 10-dic · botón «Subtítulos» (boceto aprobado por Emilio 18:34Z) · ¿lleva subtítulos ESTA pieza? Manda lo que el dueño eligió al aprobar;
 * sin elección guardada (aprobaciones de antes), como antes: el guion los pide («## Subtítulos») y solo si la pieza se compone.
 */
export function subtitulosDeLaPieza(e: Pick<Estado, 'artefactos'>, g: Pick<GuionDeLaMesa, 'subtitulos'> | undefined, componer: boolean): boolean {
  const a = aprobacionDe(e)
  if (a?.estado === 'aprobada' && typeof a.subtitulos === 'boolean') return a.subtitulos
  return componer && !!g?.subtitulos
}

/**
 * 21-dic · M3 (ii) · Lenovo 22:55Z («Emilio dijo "Emilio elige en las propuestas": se suma `estilo` a la aprobación») · el estilo que el dueño eligió en la
 * prueba de estilos, para las imágenes clave del FINAL. Solo con la prueba encendida, la propuesta aprobada y una clave del catálogo de la pieza con receta.
 * Si es el MISMO estilo que ya trae la propuesta aprobada, null: la pieza sale como hoy (la mesa ya destiló ese estilo en cada plano).
 */
export function estiloElegidoDeLaPieza(pl: Plantilla, e: Pick<Estado, 'artefactos'>): { clave: string; receta: string; ancla: string } | 'no_esta' | null {
  if (!configDeLaPruebaDeEstilos(pl.limites as unknown as Record<string, unknown>).encendido) return null
  const a = aprobacionDe(e)
  if (a?.estado !== 'aprobada' || !esClaveDeEstilo(a.estilo)) return null
  const propia = propuestasDe(e)?.propuestas.find((p) => p.id === a.propuesta_id)?.guion?.estilo?.clave
  if (propia === a.estilo) return null
  const c = catalogoDeEstilos(pl.limites as unknown as Record<string, unknown>).find((x) => x.clave === a.estilo)
  return c ? { clave: c.clave, receta: c.receta, ancla: c.ancla ?? '' } : 'no_esta'
}
/**
 * 21-dic · (c) calidad y redes en la propuesta (boceto aprobado por Emilio 20:52Z) · APAGADO salvo `limites.video.calidad_en_la_propuesta: true`.
 * Apagado, la pieza se filma como hoy (la resolución de la plantilla) y en la proporción del encargo, elija lo que elija el dueño.
 * Los topes de cada paso siguen a la calidad elegida (Lenovo 00:12Z/00:32Z): al abrir, lo de hoy; al aprobar, la elegida (`plantillaDe`); si no alcanza, 409 (`calidadesQueNoAlcanzan`).
 */
export const calidadEnLaPropuestaEncendida = (pl: Pick<Plantilla, 'limites'>): boolean => ((pl.limites.video ?? {}) as { calidad_en_la_propuesta?: unknown }).calidad_en_la_propuesta === true
/** la resolución con que se filma ESTA pieza: la que eligió el dueño (con el interruptor), si no la de la plantilla; sin ninguna, undefined (la de siempre del brazo) */
export function calidadDeLaPieza(pl: Pick<Plantilla, 'limites'>, e: Pick<Estado, 'artefactos'>): string | undefined {
  const a = aprobacionDe(e)
  if (calidadEnLaPropuestaEncendida(pl) && a?.estado === 'aprobada' && esCalidadDelVideo(a.calidad)) return a.calidad
  const r = ((pl.limites.video ?? {}) as { resolucion?: unknown }).resolucion
  return typeof r === 'string' && r ? r : undefined
}
/** las redes de ESTA pieza (las lee el recorte de CC4, S4-14 e): las que eligió el dueño (con el interruptor); si no, solo la proporción del encargo */
export function formatosDeLaPieza(pl: Pick<Plantilla, 'limites'>, e: Pick<Estado, 'artefactos'>, proporcion: string): string[] {
  const a = aprobacionDe(e)
  if (calidadEnLaPropuestaEncendida(pl) && a?.estado === 'aprobada' && sonFormatosDeLaPieza(a.formatos)) return [...a.formatos]
  return [proporcion]
}

/** 11-nov · camino B (GO Lenovo 16:43) · se enciende por la plantilla (`limites.video.plano_por_plano: true`); apagado => camino A (una toma), como hoy */
export const planoPorPlanoEncendido = (pl: Plantilla): boolean => ((pl.limites.video ?? {}) as { plano_por_plano?: unknown }).plano_por_plano === true

type SalidaCodigoV = { res: ResultadoDePaso; gastos?: Cambios['gastos']; fallido?: string; /** 22-dic M11 · el encargo cierra `cotizado` (no es fallo): el dueño decide antes de gastar */ cotizado?: string }

// ───────────────────────── funciones de código
export async function ejecutarCodigoV(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<SalidaCodigoV> {
  switch (paso.funcion) {
    case 'abrir_video': return abrir(P, enc, pl)
    case 'pedido_de_video': return pedido(P, enc, pl, enc.estado_del_motor)
    case 'chequeos_video': return chequeos(enc.estado_del_motor, pl, enc)
    case 'cuadros_video': return cuadrosDelVideo(P, enc, pl)
    // 29-dic · ORDEN de Emilio (CC3) · un modelo escucha la pieza terminada (Gemini, por el puerto `escuchar`); apagado por `limites.video.escucha`
    case PASO_ESCUCHAR_VIDEO: return escucharElVideo(P, enc, pl, paso)
    case PASO_CUADROS_DE_LOS_CLIPS: return cuadrosDeLosClips(P, enc, pl)
    // 21-dic · CC5 · revisión de cada clip · después de unir, los cuadros SOLO de los clips que se volvieron a generar (para la segunda ronda)
    case PASO_CUADROS_DE_LOS_REPETIDOS: return cuadrosDeLosClips(P, enc, pl, clipsRepetidos(datos(enc.estado_del_motor, 'video') as never))
    // 29-dic · M6 A (CC3) · cada efecto en su cuadro, mirando el video terminado; apagado por `limites.video.efectos_mirando`
    case PASO_TIRAS_DE_EFECTOS: return tirasDeEfectos(P, enc, pl)
    case PASO_PONER_EFECTOS: return ponerEfectos(P, enc, pl)
    case 'imagenes_clave': return imagenesClave(P, enc, pl, paso)
    case 'empaquetar_entrega_video': return empaquetar(P, enc)
    // 01-dic · 🟡 (a) de CC6 a #1335 · la voz de pago no pasa del tope del paso ni de lo que queda del encargo (como los cuadros)
    case FUNCION_LOCUCION: return pasoDeLocucion(P, enc, Date.now, Math.max(0, Math.min(Number(paso.tope_usd) || 0, +((Number(pl.limites?.tope_encargo_usd) || 0) - (Number(enc.estado_del_motor.gasto_usd) || 0)).toFixed(4))))
    // 21-dic · M5 parte 2 (CC3) · la voz ANTES del borrador fija el largo de cada plano · el mínimo es el del modelo del encargo · tope 0 (solo voces nuestras)
    case FUNCION_LOCUCION_PROPUESTAS: { const fm = fichaPorOmision(catalogoDelEncargo(enc.estado_del_motor)); return pasoDeLocucionDeLasPropuestas(P, enc, pl, fm.segundos_min, Date.now, 0, fm.segundos_max) }
    case FUNCION_ENSAYO_3D: return pasoDelEnsayo3d(P, enc)
    case FUNCION_ENSAYO_3D_PROPUESTAS: return pasoDelEnsayo3dDeLasPropuestas(P, enc, pl.limites as Record<string, unknown>)
    // 22-dic · «3D desde foto» · como la locución: no pasa del tope del paso ni de lo que queda del encargo
    case FUNCION_MODELO_3D: return pasoDelModelo3d(P, enc, pl, Math.max(0, Math.min(Number(paso.tope_usd) || 0, +((Number(pl.limites?.tope_encargo_usd) || 0) - (Number(enc.estado_del_motor.gasto_usd) || 0)).toFixed(4))))
    // 13-dic · S4 (CC1) · el material grabado y la verificación de lo exacto de la lista del montajista
    case 'leer_material_grabado': return leerMaterialDelEncargo(P, enc, pl)
    case 'verificar_cortes': return verificarCortes(enc, pl, paso)
    // 21-dic · M11 (CC5) · «Pedir cambios» por dentro: lo exacto de lo que propuso el editor (US$ 0)
    case PASO_APLICAR_CAMBIO: return aplicarCambio(enc, paso, pl)
    // 13-dic · Sprint 4 (CC2) · las descripciones de los clips del material grabado (solo lee lo vigente; US$ 0)
    case FUNCION_DESCRIBIR_CLIPS: return pasoDescribirClips(P, enc)
    // 13-dic · Sprint 4 · el material grabado: la lista del montajista → el unidor → el video listo para los subtítulos de E2
    case FUNCION_CORTAR_Y_COMPONER: return cortarYComponer(P, enc, pl)
    // 13-dic · Sprint 4 (CC3) · las transcripciones de los clips del material grabado (solo lee lo vigente; US$ 0)
    case FUNCION_LEER_TRANSCRIPCIONES: return pasoLeerTranscripciones(P, enc)
    // 22-dic · S4-14 (2) (CC3) · la limpieza de voz de las tomas: la medida y las versiones suave y limpia (apagada; el agente elige)
    case FUNCION_LIMPIEZA_DE_VOZ: return pasoDeLimpiezaDeVoz(P, enc, pl)
    // 22-dic · c) animatic (CC5) · imágenes fijas de cada propuesta con la voz de CC3; US$ 0, apagado por la plantilla
    case FUNCION_ANIMATIC: return correrAnimatic(P, enc, pl)
    // 22-dic · c) animatic (CC3) · la pista de sonido del animatic de cada propuesta (tiempos + voz + golpes); US$ 0, apagado por la plantilla
    case FUNCION_SONIDO_DEL_ANIMATIC: return pasoDelSonidoDelAnimatic(P, enc, pl)
    // 1-ene · fila 29 (CC1) · el documento maestro de la propuesta aprobada (US$ 0; apagado, pasa de largo sin documento)
    case FUNCION_ABRIR_DOCUMENTO: return abrirDocumentoDelVideo(enc.estado_del_motor, pl, enc.dry_run)
    case FUNCION_INTEGRAR_TURNO: {
      const turno = turnoDelPasoDeIntegracion(paso.clave)
      return turno ? integrarTurno(enc.estado_del_motor, pl, turno) : { res: { costo_usd: 0 }, fallido: `el paso «${paso.clave}» no es de ningún turno del director` }
    }
    default: return { res: { costo_usd: 0 }, fallido: `función de código «${paso.funcion}» sin implementar` }
  }
}

// ───────────────────────── 13-dic · S4 · EL MONTAJISTA (CC1 · ver `video/montajista.ts`)
const ARTEFACTO_MATERIAL_GRABADO = 'material_grabado'
const ARTEFACTO_LISTA = 'lista_de_cortes'
type MaterialDelEncargo = MaterialGrabado & { rango?: { min: number; max: number } }
/** lo que el montajista sabe de cada clip, desde los artefactos del encargo (las transcripciones y las descripciones vienen `por_clip`) */
const materialDelEncargo = (e: Estado) => materialParaElMontajista(
  (datos(e, ARTEFACTO_MATERIAL_GRABADO) ?? { clips: [], faltantes: [] }) as unknown as MaterialGrabado,
  datos(e, 'transcripciones')?.por_clip as Record<string, unknown> | undefined,
  datos(e, 'descripciones')?.por_clip as Record<string, unknown> | undefined,
)
/** el rango del reel: el de la plantilla (`limites.video.segundos_min/max`); queda guardado con el material (el pedido del agente no recibe la plantilla) */
export function rangoDelGrabado(pl: Pick<Plantilla, 'limites'>): { min: number; max: number } {
  const v = (pl.limites.video ?? {}) as { segundos_min?: unknown; segundos_max?: unknown }
  const min = Number(v.segundos_min), max = Number(v.segundos_max)
  return { min: Number.isFinite(min) && min > 0 ? min : 15, max: Number.isFinite(max) && max > min ? max : 60 }
}
const rangoGuardado = (e: Estado): { min: number; max: number } => (datos(e, ARTEFACTO_MATERIAL_GRABADO) as unknown as MaterialDelEncargo | undefined)?.rango ?? { min: 15, max: 60 }

/** los clips grabados del encargo. Sin puerto, o si el puerto falla, la lista queda vacía con una ficha que BLOQUEA (sin material no hay reel): nunca se inventa */
async function leerMaterialDelEncargo(P: Puertos, enc: Encargo, pl: Plantilla): Promise<SalidaCodigoV> {
  const reemplazar = { origen: 'chequeo' as const, donde: 'material_grabado' }
  const rango = rangoDelGrabado(pl)
  const vacio = (causa: string): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { clips: [], faltantes: [causa], rango }, fichas: [fichaNueva(`material-grabado-${enc.estado_del_motor.pasos_ejecutados}`, 'chequeo', 'material_grabado', 'bloquea', `no hay material grabado para montar: ${causa}`, 'material del cliente', 'subir los clips del cliente o revisar la lectura del material')], reemplazar_fichas: reemplazar } })
  if (!P.materialGrabado) return vacio('la oficina no tiene lector del material grabado')
  let r: Awaited<ReturnType<NonNullable<Puertos['materialGrabado']>>>
  try { r = await P.materialGrabado({ client_id: enc.client_id, encargo_id: enc.id, brief_id: enc.brief_id }) } catch (x) { return vacio(`la lectura falló: ${String((x as Error)?.message ?? x)}`) }
  if ('error' in r) return vacio(`la lectura falló: ${r.error}`)
  const m = leerMaterialGrabado(Array.isArray(r.clips) ? r.clips : [])
  if (!m.clips.length) return vacio(m.faltantes.join(' · ') || 'el encargo no tiene clips')
  const fichas = m.faltantes.length ? [fichaNueva(`material-grabado-faltan-${enc.estado_del_motor.pasos_ejecutados}`, 'chequeo', 'material_grabado', 'sugerencia', m.faltantes.join(' · '), 'material del cliente', 'esos clips no entran al montaje')] : []
  return { res: { costo_usd: 0, artefacto: { ...m, rango } as unknown as Record<string, unknown>, fichas, reemplazar_fichas: reemplazar } }
}

/**
 * lo EXACTO de la lista del montajista (`verificarLista`): pasa → `verificada: true` y sigue a los cortes; no pasa → `verificada: false` con la devolución
 * que lee el montajista en su vuelta (UNA, la de la plantilla) y una ficha que BLOQUEA (si a la vuelta pasa, la ficha se reemplaza y desaparece). Nunca se arregla aquí.
 */
/**
 * 21-dic · M11 (CC5) · lo que propuso el editor para el pedido del dueño. Montaje que pasa lo exacto → `rearmado` (el motor salta agentes y jefatura y vuelve
 * a componer con lo ya pagado, US$ 0); en el grabado, además, la lista nueva (la verifica `verificar_cortes` y la corta `cortar_y_componer`).
 * No pasa y queda vuelta → vuelve UNA vez al editor con los errores. Sin vuelta → falla visible. Encargo o mesa → falla con la propuesta (su salida espera la decisión de Lenovo).
 */
function aplicarCambio(enc: Encargo, paso: Paso, pl?: Plantilla): SalidaCodigoV {
  const e = enc.estado_del_motor
  const s = datos(e, ARTEFACTO_CAMBIO_PEDIDO) as unknown as CambioPedido | undefined
  if (!s?.hay) return { res: { costo_usd: 0 }, fallido: 'no hay pedido de cambio que aplicar' }
  const c = ((datos(e, ARTEFACTO_CAMBIO) as { leido?: CambioLeido } | undefined)?.leido) ?? { ok: false as const, error: 'no llegó la respuesta del editor' }
  const a = aplicarElCambio(c, s, {
    revisar: (o, ed) => revisarLineaEditada(o, ed) as ReturnType<Parameters<typeof aplicarElCambio>[2]['revisar']>,
    verificar: (l) => {
      const ex = verificarLista(l, materialDelEncargo(e), rangoGuardado(e))
      // 23-dic · conexión (c)+(f) · M12 dentro del cambio: lo que queda dentro de un tramo vuelve UNA vez al editor del cambio (después, aviso)
      const reglas = reglasDelEditorEncendidas(pl) ? reglasQueNoSeCumplen(l.linea ?? [], materialDelEncargo(e)) : []
      const vuelve = quedaVueltaDelPaso(paso, e)
      return { errores: [...ex.errores, ...(vuelve ? reglas : [])], avisos: [...ex.avisos, ...(vuelve ? [] : reglas)] }
    },
  })
  const reemplazar = { origen: 'chequeo' as const, donde: 'cambio' }
  if (a.aplicado) {
    const avisos = a.avisos.length ? [fichaNueva(`cambio-avisos-${e.pasos_ejecutados}`, 'chequeo', 'cambio', 'sugerencia', a.avisos.join(' · '), 'el cambio pedido', 'mirar el video cambiado')] : []
    // 30-dic · S4-14 (9) · con `vista_previa_540p` la versión del cambio se arma a 540p (la marca la leen unir, componer, efectos y el grabado)
    const otros: Record<string, Record<string, unknown>> = { [ARTEFACTO_REARMADO]: vistaPreviaA540pEncendida(pl) ? { ...a.rearmado, [CAMPO_RESOLUCION_DE_LA_VISTA_PREVIA]: RESOLUCION_DE_LA_VISTA_PREVIA } : a.rearmado }
    if (a.lista) otros[ARTEFACTO_LISTA] = a.lista as unknown as Record<string, unknown>
    return { res: { costo_usd: 0, artefacto: { leido: c, aplicado: true, que_hace: a.que_hace, que_cambio: a.que_cambio, avisos: a.avisos }, otros_artefactos: otros, fichas: avisos, reemplazar_fichas: reemplazar } }
  }
  // Lenovo 22-dic 01:15Z (2) ✅ · encargo o mesa: el encargo cierra `cotizado` (no es fallo) con la propuesta y el tope; la pieza de hoy sigue pendiente; el «Dale» abre la versión de siempre
  const coti = a.camino ? cotizacionDelCambio(c, s, Number(pl?.limites?.tope_encargo_usd) || 0) : null
  if (coti) return { res: { costo_usd: 0, artefacto: { leido: c, aplicado: 'cotizado', cotizacion: coti as unknown as Record<string, unknown> } }, cotizado: `el editor propone ${coti.camino === 'encargo' ? 'un encargo' : 'una mesa'}: el dueño decide antes de gastar` }
  if (!quedaVueltaDelPaso(paso, e)) return { res: { costo_usd: 0, artefacto: { leido: c, aplicado: false, errores: a.errores } }, fallido: `el cambio pedido no se pudo aplicar: ${a.errores.join(' · ')}` }
  const fichas = [fichaNueva(`cambio-${e.pasos_ejecutados}`, 'chequeo', 'cambio', 'bloquea', `el cambio propuesto no se puede aplicar: ${a.errores.join(' · ')}`, 'el cambio pedido', 'el editor corrige su propuesta')]
  return { res: { costo_usd: 0, artefacto: { leido: c, aplicado: false, errores: a.errores, devolucion: devolucionDeLaRevision({ errores: a.errores, avisos: [] }) }, fichas, reemplazar_fichas: reemplazar } }
}

function verificarCortes(enc: Encargo, pl?: Plantilla, paso?: Paso): SalidaCodigoV {
  const e = enc.estado_del_motor
  const reemplazar = { origen: 'chequeo' as const, donde: 'montaje' }
  const crudo = datos(e, ARTEFACTO_LISTA) as Record<string, unknown> | undefined
  if (!crudo) return { res: { costo_usd: 0, artefacto: { linea: [], encima: [], gancho: null, cierre: null, notas: [], faltantes: [], duracion_s: null, verificada: false, devolucion: 'no llegó ninguna lista de cortes' }, fichas: [fichaNueva(`montaje-${e.pasos_ejecutados}`, 'chequeo', 'montaje', 'bloquea', 'el montajista no entregó una lista de cortes', 'lista de cortes', 'revisar el turno del montajista')], reemplazar_fichas: reemplazar } }
  const { verificada: _v, devolucion: _d, errores: _e, avisos: _a, ...resto } = crudo
  const lista = resto as unknown as ListaDeCortes
  const exacto = verificarLista(lista, materialDelEncargo(e), rangoGuardado(e))
  // 21-dic · M12 (CC5) · con `reglas_del_editor`: las pausas > 0,8 s y las muletillas que quedaron DENTRO de un tramo vuelven una vez al editor; sin vuelta, quedan de aviso
  const reglas = reglasDelEditorEncendidas(pl) ? reglasQueNoSeCumplen(lista.linea, materialDelEncargo(e)) : []
  // 23-dic · conexión (c)+(f) · tras un cambio aplicado (rearmado) la vuelta iría a `montar`, que el motor salta: las reglas ya las midió `aplicar_cambio`, aquí son aviso
  const vuelve = !!paso && !datos(e, ARTEFACTO_REARMADO) && quedaVueltaDelPaso(paso, e)
  const r = { errores: [...exacto.errores, ...(vuelve ? reglas : [])], avisos: [...exacto.avisos, ...(vuelve ? [] : reglas)] }
  const avisos = r.avisos.length ? [fichaNueva(`montaje-avisos-${e.pasos_ejecutados}`, 'chequeo', 'montaje', 'sugerencia', r.avisos.join(' · '), 'lista de cortes', 'mirar el corte en el video')] : []
  if (!r.errores.length) return { res: { costo_usd: 0, artefacto: { ...resto, verificada: true, avisos: r.avisos }, fichas: avisos, reemplazar_fichas: reemplazar } }
  const fichas = [fichaNueva(`montaje-${e.pasos_ejecutados}`, 'chequeo', 'montaje', 'bloquea', `la lista de cortes no se puede ejecutar: ${r.errores.join(' · ')}`, 'lista de cortes', 'el montajista corrige su lista'), ...avisos]
  return { res: { costo_usd: 0, artefacto: { ...resto, verificada: false, errores: r.errores, avisos: r.avisos, devolucion: devolucionDeLaRevision(r) }, fichas, reemplazar_fichas: reemplazar } }
}

async function abrir(P: Puertos, enc: Encargo, pl: Plantilla): Promise<SalidaCodigoV> {
  const fu = await P.fuentes(enc.client_id)
  if ('error' in fu) return { res: { costo_usd: 0 }, fallido: `no se pudieron leer las fuentes del cliente: ${fu.error}` }
  // 17-nov · Sprint 3 · T1b · corrección Lenovo (RESPUESTA a CC3/CC7): las fotos PROPIAS que entrega el cliente cuentan como autorizadas por él (responde por su material).
  //   No se retira ninguna: se anotan como dato del cliente. El registro de permisos es para GENERAR o clonar a una persona real o para material de terceros
  //   (las fotos de terceros ya no llegan aquí: `separarFotos` solo deja las propias)
  const fotos_con_personas_del_cliente = fotosPropiasConPersonas(fu.fotos ?? [])
  const parte = await P.parte(enc.parte_id, enc.client_id)
  if (!parte) return { res: { costo_usd: 0 }, fallido: `la parte ${enc.parte_id} no existe para este cliente` }
  const brief = parsearBrief(parte.texto, enc.brief_id)
  if (!brief) return { res: { costo_usd: 0 }, fallido: `el brief ${enc.brief_id} no está en la parte` }
  const planId = planDeOrigen(parte.texto)
  const plan = planId ? await P.plan(planId, enc.client_id) : null
  if (plan) fu.plan_texto = plan
  // GO 11-nov «la mesa confía en la familia»: la familia ya la decidió la cadena; no se re-adivina por el texto del brief (red: la tabla de formatos de la cadena)
  const sala = await briefEsDelEncargo(brief, enc.familia, P.formatosDeLaCadena?.bind(P), claseDeLaFamilia(P))
  if (!sala.ok) return { res: { costo_usd: 0 }, fallido: sala.motivo }
  const formato_video = formatoDeVideo(brief)
  // 11-nov · regla #17: la proporción la escribió la hoja en LÍMITES (dato de la tabla de formatos); sin ella, o si el generador no la admite, la de por omisión del formato CON aviso
  const porOmision = RELACION_POR_FORMATO[formato_video] ?? String(pl.limites.formato_por_omision ?? '9:16')
  const leida = proporcionDelBrief(brief, porOmision)
  const proporcion = RELACIONES_PERMITIDAS.has(leida) ? leida : porOmision
  const aviso_proporcion = proporcion === leida ? undefined : `la proporción ${leida} del brief no la admite el generador de video; se usó ${porOmision}, la de por omisión del formato ${formato_video}`
  const plataforma = `${brief.red.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() || 'red'}-${formato_video}`
  // 11-nov · GO Lenovo 02:52Z · COTIZAR PRIMERO (real): antes de llamar a la mesa, el brazo estima GRATIS cada ruta que el guion puede usar. Si no puede cotizar, el encargo
  //   falla AQUÍ, en el primer paso y a US$ 0 (queda recuperable: `reapertura.ts`), en vez de enterarse al final con la mesa ya pagada. En seco no sale a la red (como el envío).
  // 17-nov · Sprint 3 · T1 · el catálogo de modelos de la configuración del brazo (gratis): la oficina compone con el MISMO que valida la ruta, y queda con el encargo
  const catalogo_de_modelos = await catalogoDelBrazo(P)
  const cotizacion = enc.dry_run ? null : await cotizarPrimero(P, enc, pl, brief, fu.fotos, proporcion, catalogo_de_modelos)
  if (cotizacion && !cotizacion.ok) return { res: { costo_usd: 0 }, fallido: cotizacion.motivo }
  return { res: { costo_usd: 0, artefacto: { brief, proporcion, ...(aviso_proporcion ? { aviso_proporcion } : {}), F: fu, familia: 'video', plataforma, elementos: [], formato_video, catalogo_de_modelos, ...(fotos_con_personas_del_cliente.length ? { fotos_con_personas_del_cliente } : {}), ...(cotizacion ? { cotizacion: cotizacion.rutas, ...(cotizacion.extra_ensayo_usd_s !== null ? { extra_ensayo_usd_s: cotizacion.extra_ensayo_usd_s } : {}) } : {}) } } }
}

/** cuánto se le deja gastar al video al cotizar: el tope por video de la plantilla, sin pasar el del encargo (el brazo además lo recorta al aprobado) */
const topeDeLaCotizacion = (pl: Plantilla): number => {
  const lim = (pl.limites.video ?? {}) as { tope_por_video_usd?: number }
  return Math.max(0, Math.min(lim.tope_por_video_usd ?? pl.limites.tope_encargo_usd, pl.limites.tope_encargo_usd))
}

/** la cotización gratis de cada ruta posible · el texto que devolvió el proveedor, si lo hubo, queda en el motivo del fallo (para poder verlo) */
/** 17-nov · T1b · el registro de permisos del cliente por su puerto · sin método o con error: null (nadie tiene permiso: lo seguro) · nunca lanza */
export async function permisosDelCliente(P: Pick<Puertos, 'permisosDePersonaReal'>, clientId: string): Promise<PermisoDePersonaReal[] | null> {
  if (!P.permisosDePersonaReal) return null
  try {
    const r = await P.permisosDePersonaReal(clientId)
    return Array.isArray(r) ? r : null
  } catch { return null }
}
/** 17-nov · T1 · el catálogo del brazo por su puerto · sin método, o si falla o devuelve algo raro: el del código (nunca lanza) */
export async function catalogoDelBrazo(P: Pick<Puertos, 'video'>): Promise<CatalogoDeModelos> {
  if (!P.video?.catalogo) return CATALOGO_POR_OMISION
  try {
    const c = await P.video.catalogo()
    return catalogoValido(c) ? c : CATALOGO_POR_OMISION
  } catch { return CATALOGO_POR_OMISION }
}
/** el catálogo con que se abrió el encargo (los de antes de T1 no lo traen: el del código) */
const catalogoValido = (c: unknown): c is CatalogoDeModelos => !!c && typeof c === 'object' && !!(c as CatalogoDeModelos).fichas && typeof (c as CatalogoDeModelos).fichas === 'object' && !!(c as CatalogoDeModelos).fichas[(c as CatalogoDeModelos).por_omision]
/**
 * 17-nov · T1 · LA vía de la oficina para la ficha del modelo: `fichaPorOmision(catalogoDelEncargo(estado))` · el catálogo que el encargo guardó al abrir (el mismo que valida la ruta).
 * Acepta el estado del encargo o su base. Nunca la ficha del código sola (`fichaPorOmision()`): repetiría el desajuste ruta/oficina.
 */
export const catalogoDelEncargo = (x: BaseV | Estado): CatalogoDeModelos => { const b = (x as Estado).artefactos ? baseV(x as Estado) : (x as BaseV); return catalogoValido(b?.catalogo_de_modelos) ? b.catalogo_de_modelos : CATALOGO_POR_OMISION }

async function cotizarPrimero(P: Puertos, enc: Encargo, pl: Plantilla, brief: BriefLeido, fotos: FuentesCompletas['fotos'], relacion: string, catalogo: CatalogoDeModelos = CATALOGO_POR_OMISION): Promise<{ ok: true; rutas: Array<{ ruta: string; costo_estimado_usd: number; costo_lista_usd: number | null }>; extra_ensayo_usd_s: number | null } | { ok: false; motivo: string }> {
  const sinGastar = 'no se gastó nada; el encargo queda recuperable'
  if (!P.video?.cotizar) return { ok: false, motivo: `no se puede cotizar el video antes de abrir la mesa: el brazo de video no está conectado (${sinGastar})` }
  const lim = (pl.limites.video ?? {}) as { resolucion?: string }
  const ps = pedidosParaCotizar({ brief, fotos, clave: `${enc.id}:${enc.brief_id}`, relacion, ...(lim.resolucion ? { resolucion: lim.resolucion } : {}), catalogo })
  if (!ps.ok) return { ok: false, motivo: `no se pudo armar el pedido de cotización: ${ps.errores.join(' · ')} (${sinGastar})` }
  const rutas: Array<{ ruta: string; costo_estimado_usd: number; costo_lista_usd: number | null }> = []
  for (const { ruta, pedido: ped } of ps.pedidos) {
    const c = await P.video.cotizar({ pedido: ped, client_id: enc.client_id, encargo_id: enc.id, tope_usd: topeDeLaCotizacion(pl), workflow_id: `oficina:${enc.familia}`, workflow_execution_id: `${enc.id}:cotizar` })
    if (!c.ok) {
      const desc = c.descripcion ? ` · lo que dijo el proveedor sobre sus precios: «${c.descripcion.replace(/\s+/g, ' ').slice(0, 800)}»` : ''
      return { ok: false, motivo: `el brazo de video no pudo cotizar (${ruta === 'foto' ? 'con foto propia' : 'solo texto'}) antes de abrir la mesa: ${c.error}${desc} (${sinGastar})` }
    }
    rutas.push({ ruta, costo_estimado_usd: c.costo_estimado_usd, costo_lista_usd: c.costo_lista_usd ?? null })
  }
  // 11-nov · camino B encendido: también se cotiza UN plano con foto (imagen a video, 4 s) · es la ruta que usarán los planos con foto propia
  const conFoto = ps.pedidos.find((x) => x.ruta === 'foto')?.pedido
  if (planoPorPlanoEncendido(pl) && conFoto) {
    const ped = { ...conFoto, segundos: fichaPorOmision(catalogo).segundos_min, clave: `${conFoto.clave.replace(/:foto$/, '')}:plano_foto`, plano: true as const }
    const c = await P.video.cotizar({ pedido: ped, client_id: enc.client_id, encargo_id: enc.id, tope_usd: topeDeLaCotizacion(pl), workflow_id: `oficina:${enc.familia}`, workflow_execution_id: `${enc.id}:cotizar` })
    if (!c.ok) return { ok: false, motivo: `el brazo de video no pudo cotizar (un plano con foto propia) antes de abrir la mesa: ${c.error}${c.descripcion ? ` · lo que dijo el proveedor sobre sus precios: «${c.descripcion.replace(/\s+/g, ' ').slice(0, 800)}»` : ''} (${sinGastar})` }
    rutas.push({ ruta: 'plano_foto', costo_estimado_usd: c.costo_estimado_usd, costo_lista_usd: c.costo_lista_usd ?? null })
  }
  const base = ps.pedidos.find((x) => x.ruta === 'texto')?.pedido // siempre está: es la primera ruta de `pedidosParaCotizar`, sin fotos
  const extra_ensayo_usd_s = ensayoEncendido(pl) && base ? await extraDelEnsayo(P, enc, pl, base, catalogo) : null
  return { ok: true, rutas, extra_ensayo_usd_s }
}

/** una dirección de video que no existe: `/estimate` solo mira que haya un video de referencia y su duración (no lo baja); jamás se envía (la cotización es en seco) */
export const VIDEO_PARA_COTIZAR = 'https://cotizacion.invalid/ensayo-3d.mp4'

/**
 * 10-dic · #12 · lo que cuesta DE MÁS por segundo un plano con video de referencia (el ensayo 3D), a la tarifa de LISTA del proveedor: dos cotizaciones GRATIS del
 * mismo plano solo texto (la ruta con foto cobra como sin video), con y sin el video. Si el modelo no admite videos, si alguna falla, o si no sale más caro,
 * null: el aviso va sin cifra y el encargo abre igual (el ensayo es opcional; nunca frena la apertura). Nunca lanza.
 */
async function extraDelEnsayo(P: Puertos, enc: Encargo, pl: Plantilla, base: PedidoDeVideoDeLaOficina, catalogo: CatalogoDeModelos): Promise<number | null> {
  const ficha = catalogo.fichas[base.modelo ?? catalogo.por_omision] ?? fichaPorOmision(catalogo)
  if (!P.video?.cotizar || !ficha.videos_max || !ficha.videos_segundos_max) return null
  const segundos = ficha.segundos_min
  const plano = { ...base, segundos, plano: true as const }
  const cotizar = (pedido: PedidoDeVideoDeLaOficina, sufijo: string) =>
    P.video!.cotizar!({ pedido: { ...pedido, clave: `${base.clave}:${sufijo}` }, client_id: enc.client_id, encargo_id: enc.id, tope_usd: topeDeLaCotizacion(pl), workflow_id: `oficina:${enc.familia}`, workflow_execution_id: `${enc.id}:cotizar` })
  try {
    const [sin, con] = [await cotizar(plano, 'ensayo_sin'), await cotizar({ ...plano, videos: [{ url: VIDEO_PARA_COTIZAR, segundos: Math.min(segundos, ficha.videos_segundos_max) }] }, 'ensayo_con')]
    const lista = (c: CotizacionDeVideo) => (c.ok ? (c.costo_lista_usd ?? c.costo_estimado_usd) : null)
    const a = lista(sin), b = lista(con)
    if (a === null || b === null || !(b > a)) return null
    return Math.round(((b - a) / segundos) * 1e6) / 1e6
  } catch { return null }
}

/** 10-dic · #12 · el extra por segundo del ensayo que guardó la cotización al abrir (los encargos de antes no lo traen: null, y el aviso va sin cifra) */
export function extraDelEnsayoGuardado(e: Estado): number | null {
  const x = (baseV(e) as unknown as { extra_ensayo_usd_s?: unknown } | undefined)?.extra_ensayo_usd_s
  return typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : null
}

/** el guion de la mesa → el pedido al brazo (sin red): la clave idempotente es `<encargo>:<brief>:v<versión del guion>` */
async function pedido(P: Puertos, enc: Encargo, pl: Plantilla, e: Estado): Promise<SalidaCodigoV> {
  const b = baseV(e)
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  // Sprint 2 · S2-1 · con propuestas, el guion es la ELEGIDA: sin aprobación todavía no hay qué filmar (una plantilla que pide propuestas necesita su paso de aprobación antes de este)
  if ((!g || !Array.isArray(g.planos) || !g.planos.length) && e.artefactos.propuestas_video) return { res: { costo_usd: 0 }, fallido: 'hay propuestas del video sin aprobar y no hay guion elegido que pedir (la plantilla pide propuestas pero no tiene el paso de aprobación del dueño antes del pedido)' }
  if (!g || !Array.isArray(g.planos) || !g.planos.length) return { res: { costo_usd: 0 }, fallido: 'no hay guion traducido que pedir (la mesa no dejó planos)' }
  // 19-nov · G5b (A′ · GO Lenovo 03:41Z, cambio 2: «nada se recorta») · el guion dura MÁS que lo que abrió el brief: los topes de este encargo se recalculan con la
  //   duración del guion, dentro del tope de la campaña (el del encargo), y se avisa. Solo si no cabe vuelve UNA vez a la mesa con el aviso; sin vuelta, no se recorta: queda para decidir
  const abierta = duracionAbierta(enc)
  let duracionNueva: { duracion_s: number; aviso_duracion: string } | undefined
  if (abierta !== null && Number.isFinite(g.segundos) && g.segundos > abierta) {
    const leida = await P.almacen.leerPlantilla(enc.familia)
    const cruda = leida?.cruda ?? leida?.plantilla
    // 22-dic · (c) · el recálculo por duración usa también la calidad elegida (con el interruptor)
    const crudaR = cruda && calidadEnLaPropuestaEncendida(cruda) ? ((r) => (r ? conResolucion(cruda, r) : cruda))(calidadDeLaPieza(cruda, e)) : cruda
    const nueva = crudaR ? aplicarTopesPorDuracion(crudaR, g.segundos).plantilla : null
    const segundos = Math.round(g.segundos)
    if (nueva && nueva.limites.tope_encargo_usd <= enc.tope_usd + 1e-9) {
      duracionNueva = { duracion_s: segundos, aviso_duracion: `el guion dura ${segundos} s y la pieza se abrió con ${abierta} s: los topes se recalcularon para ${segundos} s (encargo hasta US$ ${nueva.limites.tope_encargo_usd}), dentro del tope de la campaña (US$ ${enc.tope_usd})` }
    } else {
      const porQue = nueva ? `con ${segundos} s el encargo pediría hasta US$ ${nueva.limites.tope_encargo_usd} y el tope de la campaña es US$ ${enc.tope_usd}` : 'no se pudo leer la plantilla para recalcular los topes'
      if (quedaVueltaALaMesa(pl, e)) return { res: { costo_usd: 0, artefacto: { clave: `${enc.id}:${enc.brief_id}:v${e.artefactos['guion']?.version ?? 1}`, fotos_no_halladas: [], avisos_del_guion: g.avisos ?? [], vuelve_a_la_mesa: true, aviso_a_la_mesa: `El guion dura ${segundos} s y la pieza se abrió con ${abierta} s: ${porQue}. Rehaz el guion dentro de ${abierta} s, o escribe en el guion por qué esta pieza necesita más.` } } }
      return { res: { costo_usd: 0 }, fallido: `el guion dura ${segundos} s y la pieza se abrió con ${abierta} s: ${porQue}, y ya volvió a la mesa. No se recorta: hace falta subir el tope de la campaña o acortar el guion` }
    }
  }
  const lim = (pl.limites.video ?? {}) as { resolucion?: string }
  const clave = `${enc.id}:${enc.brief_id}:v${e.artefactos['guion']?.version ?? 1}`
  // 21-dic · M5 · con locución propia el clip tampoco habla: pide solo el sonido de su escena (como con música propia)
  const mp = audioSoloDeLaEscena(pl) ? { musica_propia: true } : {}
  // 31-dic · piezas de más de 30 s (Lenovo 04:48Z) · plano por plano, cada plano (o corrida) se mide contra el clip del modelo en `pedidosPorPlano`; la pieza entera, contra el tope de la plantilla
  //   nada que hoy pasa como un clip deja de pasar: el tope nunca baja del máximo por clip del modelo (el traductor ya ajusta el guion al tope de la plantilla)
  const porPlanos = planoPorPlanoEncendido(pl) && g.planos.length >= 2
  const topeDeLaPieza = Math.max(maximoDeLaPlantilla(pl), fichaPorOmision(catalogoDelEncargo(b)).segundos_max)
  const a = armarPedidoDeLaOficina({ catalogo: catalogoDelEncargo(b), guion: g, brief: b.brief, fotos: b.F.fotos, clave, relacion: b.proporcion, ...((r) => (r ? { resolucion: r } : {}))(calidadDeLaPieza(pl, e)), ...mp, ...(porPlanos ? { tope_de_la_pieza_s: topeDeLaPieza } : {}) })
  if (!a.ok) return { res: { costo_usd: 0 }, fallido: `el pedido al brazo de video no es válido: ${a.errores.join(' · ')}` }
  const fichas: Ficha[] = []
  // 11-nov · GO Lenovo 16:34 · si el guion nombra fotos que no existen (o un nombre corto que coincide con varias), el pedido VUELVE UNA SOLA VEZ a la mesa con el aviso de cuáles;
  //   la mesa rehace el guion con lo que hay y sigue. Sin freno: si ya no quedan vueltas (o la plantilla no tiene la vuelta), sigue como antes, con la ficha.
  const vuelve = a.pedido.fotos_no_halladas.length > 0 && quedaVueltaALaMesa(pl, e)
  if (vuelve) return { res: { costo_usd: 0, artefacto: { pedido: a.pedido, clave, fotos_no_halladas: a.pedido.fotos_no_halladas, avisos_del_guion: g.avisos ?? [], vuelve_a_la_mesa: true, aviso_a_la_mesa: avisoDeFotosALaMesa(a.pedido.fotos_no_halladas, a.ambiguas, b.F.fotos) } } }
  // 11-nov · GO Lenovo 18:50 · si le quedaba la vuelta pero no cabe en el tope, la ficha lo dice (no se calla por qué no volvió)
  const pasoPedido = pl.pasos.find((p) => p.funcion === 'pedido_de_video')
  const sinTope = a.pedido.fotos_no_halladas.length > 0 && !!pasoPedido && quedaVueltaDelPaso(pasoPedido, e) ? ' · no volvió a la mesa: rehacer el guion no cabe en el tope del encargo' : ''
  if (a.pedido.fotos_no_halladas.length) fichas.push(fichaNueva(`video-fotos-no-halladas-${e.pasos_ejecutados}`, 'chequeo', 'video', 'sugerencia', `el guion nombra fotos que no están entre las propias del cliente y no viajan al modelo: ${a.pedido.fotos_no_halladas.join(', ')}${sinTope}`, 'fotos propias del cliente', 'mirar el video: esos planos salen sin referencia'))
  if (a.pedido.prompt_recortado) fichas.push(fichaNueva(`video-prompt-recortado-${e.pasos_ejecutados}`, 'chequeo', 'video', 'sugerencia', 'el guion era más largo de lo que el modelo admite y se recortó', 'límite del pedido al modelo', 'mirar que el video cubra todos los planos'))
  // 11-nov · camino B: con 2 o más planos y el interruptor encendido, además del pedido de una toma (lo que ven la jefatura y la hoja) va un pedido POR PLANO
  let planos: PedidoDePlano[] | undefined
  if (planoPorPlanoEncendido(pl) && g.planos.length >= 2) {
    // 17-nov · S2-4 · cada clip arranca de la imagen clave FINAL de su plano (#1072/#1076); el encuadre la lleva a la proporción de la red como a cualquier foto
    const ic = imagenesClaveVigentes(e)
    // 01-dic · M16 C2 · los ensayos dibujados viajan solo si el dueño eligió «ensayo 3D» al aprobar
    const ensayos = ensayosParaElClip(e)
    const pp = pedidosPorPlano({ catalogo: catalogoDelEncargo(b), guion: g, brief: b.brief, fotos: b.F.fotos, clave, relacion: b.proporcion, ...(ensayos ? { ensayos } : {}), ...((r) => (r ? { resolucion: r } : {}))(calidadDeLaPieza(pl, e)), ...(pedidoComoElVideoEncendido(pl) ? { pedido_como_el_video: true } : {}), ...(ic?.planos?.length ? { imagenesClave: ic.planos.map((x) => ({ n: x.n, url: x.url })) } : {}), ...kitsDeLaHoja(ic?.kits, null), ...mp, ...(corridaUnicaEncendida(pl.limites) ? { corridaUnica: true } : {}), ...(ultimoCuadroContinuaEncendido(pl.limites) ? { continuidad: { cierres: (ic?.planos ?? []).flatMap((x) => (x.imagenes && x.imagenes.length > 1 && x.imagenes[1] ? [{ n: x.n, url: x.imagenes[1] }] : [])) } } : {}), ...(seriePorEtapasEncendida(pl.limites) ? { serie_por_etapas: true } : {}) })
    if (!pp.ok) return { res: { costo_usd: 0 }, fallido: `los pedidos por plano no son válidos: ${pp.errores.join(' · ')}` }
    planos = pp.pedidos
    // 1-ene · fila 29 (CC1) · «video_mesa usa el documento»: la dirección de la lista de planos (sección 8) al final del texto de cada plano; sin documento, igual
    let direccion_sin_entrar: number[] = []
    if (documentoMaestroEncendido(pl.limites)) ({ planos, sin_entrar: direccion_sin_entrar } = planosConLaDireccion(planos, notasDelDirectorPorPlano(e)))
    if (direccion_sin_entrar.length) fichas.push(fichaNueva(`video-direccion-sin-entrar-${e.pasos_ejecutados}`, 'chequeo', 'video', 'sugerencia', `la dirección de la lista de planos no entra en el texto del clip de los planos ${direccion_sin_entrar.join(', ')}: salen como los escribió el guion`, 'el documento maestro (sección 8)', 'mirar esos planos'))
    // 22-dic · M10 (a) · lo que la corrida dejó sin usar (la imagen propia de un plano de adentro) va como chequeo: nunca en silencio
    for (const [i, av] of (pp.avisos ?? []).entries()) fichas.push(fichaNueva(`video-corrida-${e.pasos_ejecutados}-${i}`, 'chequeo', 'video', 'sugerencia', av, 'una sola corrida (M10 a)', 'mirar que el plano siga bien sin su imagen propia'))
  }
  return { res: { costo_usd: 0, artefacto: { pedido: a.pedido, clave, fotos_no_halladas: a.pedido.fotos_no_halladas, avisos_del_guion: g.avisos ?? [], vuelve_a_la_mesa: false, ...(planos ? { planos } : {}), ...(duracionNueva ?? {}) }, ...(fichas.length ? { fichas } : {}) } }
}

/** ¿al paso del pedido le queda su vuelta a la mesa Y CABE en el tope? (dato de la plantilla: `vuelve_a` del paso `pedido_de_video`; sin él, nunca vuelve).
 *  11-nov · GO Lenovo 18:50: la misma cuenta que la mirada del video (`quedaVueltaDelPaso` + `cabeLaVuelta(costoDeVolver)`), para que ninguna vuelta cierre el encargo por tope. */
export function quedaVueltaALaMesa(pl: Plantilla, e: Estado): boolean {
  const paso = pl.pasos.find((p) => p.funcion === 'pedido_de_video')
  return !!paso && quedaVueltaDelPaso(paso, e) && cabeLaVuelta(pl, e, costoDeVolver(pl, paso))
}

/** el aviso con que el pedido vuelve a la mesa: qué fotos no existen (o son ambiguas) y cuáles sí hay, con la MISMA lista de fotos que la mesa ya ve (`LISTA_DE_FOTOS`). Puro. */
export function avisoDeFotosALaMesa(noHalladas: string[], ambiguas: string[], fotos: FuentesCompletas['fotos']): string {
  const amb = new Set(ambiguas)
  const faltan = noHalladas.filter((x) => !amb.has(x))
  const partes: string[] = []
  if (faltan.length) partes.push(`${faltan.length === 1 ? 'la foto' : 'las fotos'} ${faltan.map((x) => `«${x}»`).join(', ')} no ${faltan.length === 1 ? 'existe' : 'existen'} entre las fotos propias del cliente`)
  if (ambiguas.length) partes.push(`${ambiguas.length === 1 ? 'el nombre' : 'los nombres'} ${ambiguas.map((x) => `«${x}»`).join(', ')} ${ambiguas.length === 1 ? 'coincide' : 'coinciden'} con varias fotos (escribe más caracteres del nombre)`)
  const propias = fotosPropiasConDireccion(fotos)
  const cab = `Aviso de la oficina antes de pedir el video: ${partes.join('; ')}. Esas fotos no le llegarían al generador de video.`
  if (!propias.length) return `${cab}\nEl cliente no tiene fotos propias: rehaz el guion sin «Foto:» en los planos (el video sale desde el texto). Integra el guion completo otra vez.`
  return `${cab}\nRehaz el guion con las fotos que sí hay (en «Foto:» va su nombre) o deja esos planos sin foto. Integra el guion completo otra vez.\nFotos propias disponibles:\n${LISTA_DE_FOTOS(propias)}`
}

function chequeos(e: Estado, pl: Plantilla, enc?: Pick<Encargo, 'sala_ref'>): SalidaCodigoV {
  const b = baseV(e)
  const cv0 = datos(e, 'copy_video')
  if (!cv0) return { res: { costo_usd: 0, artefacto: { fichas: 0 } }, fallido: 'no hay pie ni etiquetas que chequear' }
  // 18-nov · GO Lenovo «lo exacto se autocorrige»: el teléfono o el @ ajeno del pie se reemplaza por el del cliente ANTES de chequear (sin modelo)
  const auto = corregirContactoDeLaPieza(cv0, b.F.fuentes as FuentesDelCliente)
  const cv = auto.pieza
  const fs = chequeosDePost({
    pieza: { pie_de_foto: txt(cv.pie_de_foto), hashtags: arr(cv.hashtags), llamado: typeof cv.llamado === 'string' ? cv.llamado : undefined },
    fuentes: b.F.fuentes as FuentesDelCliente,
    limites: { pie_de_foto_max: Number(pl.limites.pie_de_foto_max ?? 2200), hashtags_max: Number(pl.limites.hashtags_max ?? 30), limites_verificados: pl.limites.limites_verificados === true },
    prohibidas_del_brief: b.brief.prohibido,
    imagen: { generada: true, declarada_en_bandeja: true },
  })
  const prefijo = `chk${e.pasos_ejecutados}`
  const fichas: Ficha[] = fs.map((f, i) => ({ ...f, id: `${prefijo}-${i}` }))
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const pv = datos(e, 'pedido_video')
  const lim = (pl.limites.video ?? {}) as { tope_por_video_usd?: number }
  let k = 0
  const nueva = (gravedad: Ficha['gravedad'], que: string, contra: string, propuesta: string) => fichas.push(fichaNueva(`${prefijo}-video-${k++}`, 'chequeo', 'video', gravedad, que, contra, propuesta))
  if (!v || !v.video_url) nueva('bloquea', 'el brazo no entregó un video', 'respuesta del brazo de video', 'vuelve a su creador (el brazo); si sigue sin video, se declara')
  else {
    if (v.copia === 'solo_proveedor') nueva('sugerencia', `el video quedó solo en el proveedor (no se pudo copiar a nuestro bucket)${v.expires_at ? `; vence ${v.expires_at}` : ''}`, 'copia de la entrega', 'descargarlo al aprobar, antes de que venza')
    if (!v.simulado && v.costo_usd > 0 && v.costo_estimado_usd > 0 && v.costo_usd > v.costo_estimado_usd * 1.05) nueva('sugerencia', `el video cobró US$ ${v.costo_usd.toFixed(4)} y se habían reservado US$ ${v.costo_estimado_usd.toFixed(4)}`, 'reserva del paso', 'revisar el libro del brazo')
    if (typeof lim.tope_por_video_usd === 'number' && v.costo_usd > lim.tope_por_video_usd + 1e-9) nueva('sugerencia', `el video cobró US$ ${v.costo_usd.toFixed(4)}, más que el tope por video (US$ ${lim.tope_por_video_usd})`, TOPE_POR_VIDEO, 'alarma de gasto al cierre: el dinero ya se gastó, la pieza sigue (Lenovo · revisión 2, pregunta 4: no bloquea)')
  }
  for (const a of arr(pv?.avisos_del_guion)) nueva('sugerencia', `el traductor del guion avisó: ${a}`, 'guion de la mesa', 'mirar el video con eso en mente')
  // 21-dic · M6 (CC3) · P3 de Lenovo: a Riesgos SOLO lo que quedó fuera de rango (o no se pudo medir); lo demás vive en el artefacto del video
  for (const a of avisosDeLaMedida(v?.medida_del_sonido)) nueva('sugerencia', a, 'medida del sonido (efectos 6 dB bajo la voz; aceptable de 3 a 9)', 'escuchar ese efecto en la pieza; si tapa la voz o no se oye, cambiar su toma o su segundo')
  // 19-nov · G5b · la duración, a la vista del dueño solo cuando hay algo que decir: la idea pidió más que el techo de la cadena, o el guion la subió.
  //   Firma de Emilio (GO Lenovo 15:05 Zúrich): la de por omisión ya no se avisa (es una guarda callada; la idea sin duración la ve la jefatura)
  //   (un encargo abierto antes con el aviso de omisión guardado tampoco lo muestra: `por_omision` manda)
  const dur = enc?.sala_ref?.[CLAVE_DE_LA_DURACION] as { aviso?: unknown; por_omision?: unknown } | undefined
  if (typeof dur?.aviso === 'string' && dur.aviso && dur.por_omision !== true) nueva('sugerencia', dur.aviso, 'duración de la idea', 'mirar si la idea cabe en el techo de la cadena o se parte en piezas')
  if (typeof pv?.aviso_duracion === 'string' && pv.aviso_duracion) nueva('sugerencia', pv.aviso_duracion, 'duración del guion de la mesa', 'mirar que el largo del video lo justifique')
  // 29-nov · Sprint 3 · M9 · las frases que suenan a IA (lista del estudio, dato de la plantilla): solo se AVISAN; si suenan falsas para esta marca lo juzga la jefatura
  //   + las FORMAS que delatan texto generado (skill #6 · `coreyhaines31/marketingskills` `2bf95ed`, MIT · ver `frases-de-ia.ts`): contraste, lista de negaciones,
  //   pregunta que se contesta sola, revelación con dos puntos y raya en el texto corto (el pie y el texto en pantalla; en lo hablado no se mira la raya)
  const gq = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const lista = frasesDeIA(pl.limites as unknown as Record<string, unknown>)
  const dondeHay: Array<[string, string, boolean]> = [['el pie', txt(cv.pie_de_foto), true], ...(gq?.planos ?? []).map((p) => [`el texto en pantalla del plano ${p.n}`, txt(p.texto_en_pantalla), true] as [string, string, boolean]), ['el audio del guion', txt(gq?.audio), false]]
  for (const [donde, texto, corto] of dondeHay) {
    const halladas = texto ? frasesEncontradas(texto, lista) : []
    if (halladas.length) nueva('sugerencia', `${donde} trae frases que suenan a texto generado: ${halladas.map((x) => `«${x}»`).join(', ')}`, 'lista de frases que suenan a IA', 'decirlo con las palabras de la marca (lo concreto que se ve o se ofrece)')
    const formas = texto ? formasDeIA(texto, { corto }) : []
    if (formas.length) nueva('sugerencia', `${donde} ${formas.map((f) => f.que).join('; ')}`, 'formas de frase que suenan a IA', 'reescribirlo desde el dato concreto, no con sinónimos')
  }
  return { res: { costo_usd: 0, artefacto: { fichas: fichas.length, ...(auto.declarado.length ? { autocorregido: auto.declarado } : {}) }, fichas, reemplazar_fichas: { origen: 'chequeo', donde: ['texto', 'hashtags', 'video'] }, ...(auto.declarado.length ? { otros_artefactos: { copy_video: cv } } : {}) } }
}

/** un mp4 mínimo (solo la caja `ftyp`): lo que se entrega en dry_run para que la hoja, el manifiesto y los chequeos de entrega se ejerzan sin red */
export function mp4Simulado(): Buffer {
  const cuerpo = Buffer.from('isom\0\0\x02\0isomiso2avc1mp41', 'binary')
  const caja = Buffer.alloc(8)
  caja.writeUInt32BE(8 + cuerpo.length, 0)
  caja.write('ftyp', 4, 'ascii')
  return Buffer.concat([caja, cuerpo])
}

async function empaquetar(P: Puertos, enc: Encargo): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const b = baseV(e)
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const cv = datos(e, 'copy_video')
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const pv = datos(e, 'pedido_video')
  if (!v || !v.video_url) return { res: { costo_usd: 0 }, fallido: 'no hay video que empaquetar' }
  if (!cv) return { res: { costo_usd: 0 }, fallido: 'no hay pie ni etiquetas que empaquetar' }
  const red = b.brief.red.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim() || 'red'
  const formato = formatoDeEntrega(b.formato_video)
  const fila = await P.almacen.leerFormato(red, formato)
  const cuando = cuandoSePublica(enc.sala_ref, fechaLimiteDelBrief(b.brief.aprueba))
  const expires = cuando ? aUtc(cuando.fecha, cuando.hora, b.F.zona) : null
  const nombreBase = (ext: string) => nombreDeArchivo({ fecha: cuando?.de === 'fila' ? cuando.fecha : null, hora: cuando?.de === 'fila' ? cuando.hora : null, red, formato: b.formato_video, brief_id: b.brief.id, n: 1, de: 1, ext })
  const archivos: ArchivoDeEntrega[] = []
  const fichasExtra: Ficha[] = []
  // revisión 2 · pregunta 2 · la copia que falla vuelve a intentarse UNA vez; si sigue fallando, la pieza sigue con el enlace del brazo y lo declara (sin persona)
  const bytes = v.simulado || v.video_url.startsWith(PREFIJO_DRY) ? mp4Simulado() : ((await P.descargar(v.video_url)) ?? (await P.descargar(v.video_url)))
  if (bytes) archivos.push({ nombre: nombreBase('mp4'), bytes })
  else fichasExtra.push(fichaNueva('entrega-video-no-descargado', 'chequeo', 'entrega', 'bloquea', `no se pudo descargar el video del brazo para la entrega (dos intentos): la pieza sigue con el enlace del brazo${v.url_proveedor ? ` (${v.url_proveedor})` : ''}`, 'copia de la entrega', 'vuelve a intentar la copia; si sigue fallando, la pieza sigue con el enlace del brazo y lo declara'))
  const texto = textoParaCopiar({ pie_de_foto: txt(cv.pie_de_foto), hashtags: arr(cv.hashtags) })
  const base = nombreBase('txt').replace(/\.txt$/, '')
  const pedidoEnviado = (pv?.pedido as PedidoDeVideoDeLaOficina | undefined)
  const hoja = [
    `# Publicar a mano · ${b.brief.id}`,
    `Red: ${b.brief.red} · formato: ${b.brief.formato} (${b.formato_video}, ${b.proporcion}) · ${g?.segundos ?? pedidoEnviado?.segundos ?? '?'} s`,
    `Hora de publicación: ${cuando ? (cuando.de === 'fila' ? `${cuando.fecha}${cuando.hora ? ' ' + cuando.hora : ''}${b.F.zona ? ' (' + b.F.zona + ')' : ' (zona del cliente sin registrar)'}` : `(aprobar antes de ${cuando.fecha})`) : 'sin fecha: se decide al aprobar'}`,
    b.aviso_proporcion ? `⚠️ ${b.aviso_proporcion}.` : '',
    ROTULO_DEL_VIDEO_GENERADO,
    v.copia === 'solo_proveedor' ? `⚠️ El video quedó solo en el proveedor${v.expires_at ? ` y vence ${v.expires_at}` : ''}: descargarlo al aprobar.` : '',
    v.simulado ? '(ensayo: el video es simulado)' : '',
    '',
    '## Pasos',
    ...(fila?.pasos_publicacion?.map((x, i) => `${i + 1}. ${x}`) ?? ['(sin especificación de formato)']),
    '',
  ].filter((l) => l !== '').join('\n')
  const guionMd = [
    `# Guion · ${b.brief.id}`,
    g ? guionLegible(g) : '(sin guion traducido)',
    '',
    '## Pedido enviado al modelo',
    pedidoEnviado ? `Formato ${pedidoEnviado.formato} · ${pedidoEnviado.segundos} s · ${pedidoEnviado.resolucion} · ${pedidoEnviado.relacion} · fotos de referencia: ${pedidoEnviado.fotos.length}\n\n${pedidoEnviado.prompt}` : '(sin pedido)',
    '',
    g?.avisos?.length ? `## Avisos del traductor\n${g.avisos.map((a) => `- ${a}`).join('\n')}` : '',
    queQuedoImperfecto(e.fichas),
  ].filter((l) => l !== '').join('\n')
  const man = manifiesto(archivos, { encargo_id: enc.id, brief_id: b.brief.id, aprobada_version: e.artefactos['copy_video']?.version ?? 1, expires_at: expires, video_generado: true, request_id: v.request_id, video_url_proveedor: v.url_proveedor, video_expires_at: v.expires_at, simulado: v.simulado })
  // sin la copia, la entrega va por el enlace del brazo: la regla 6 no cuenta un archivo que no tenemos (sí mide todo lo demás)
  const filaDeLaEntrega = fila && !bytes ? { ...fila, n_min: 0 } : fila
  const fichas = [...chequeosDeEntrega(archivos, filaDeLaEntrega ?? null, { pie_de_foto: txt(cv.pie_de_foto), hashtags: arr(cv.hashtags) }, man), ...fichasExtra]
  const todos = [
    ...archivos.map((a) => ({ ...a, tipo: 'video/mp4' })),
    { nombre: `${base}_texto.txt`, bytes: Buffer.from(texto, 'utf8'), tipo: 'text/plain' },
    { nombre: `${base}_publicar.md`, bytes: Buffer.from(hoja, 'utf8'), tipo: 'text/markdown' },
    { nombre: `${base}_guion.md`, bytes: Buffer.from(guionMd, 'utf8'), tipo: 'text/markdown' },
    { nombre: 'manifest.json', bytes: Buffer.from(JSON.stringify(man, null, 2), 'utf8'), tipo: 'application/json' },
  ]
  let urls: Record<string, string> = {}
  if (!enc.dry_run) {
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}`, todos)
    if (!gu.ok) return { res: { costo_usd: 0 }, fallido: `no se pudieron guardar los archivos de la entrega: ${gu.error}` }
    urls = gu.urls
  }
  const mp4 = archivos[0]?.nombre
  const prefijo = `ent${e.pasos_ejecutados}`
  return {
    res: {
      costo_usd: 0,
      artefacto: { archivos: man.archivos, nombres: todos.map((x) => x.nombre), urls, texto_para_copiar: texto, expires_at: expires, video_url: (mp4 && urls[mp4]) || v.video_url, simulado: enc.dry_run },
      fichas: fichas.map((f, i) => ({ ...f, id: `${prefijo}-${i}` })),
      reemplazar_fichas: { origen: 'chequeo', donde: 'entrega' },
    },
  }
}

// ───────────────────────── S2-3 · una imagen clave por plano antes de filmar (ver `video/imagen-clave.ts`)
/**
 * una imagen vertical por plano de la hoja, con la calidad de la fase (DATO `limites.imagen_clave`):
 *  · PROPUESTAS (fase borrador, paso `imagenes_clave`): una tanda por propuesta, para que el dueño elija viendo cada video antes de fabricarlo;
 *  · FINAL (paso `imagenes_clave_final` con la propuesta aprobada, o `imagenes_clave` en el video sin propuestas): la del guion, en máxima calidad.
 * En el BORRADOR, los planos de más de 3 s llevan DOS cuadros (arranque y cierre, misma foto · decisión de Lenovo 16-nov 22:23); en final, uno (el clip de CC3 lee `url`).
 * En los planos de producto se edita sobre la foto real (la que nombra la hoja; si la mesa dejó candidatas, también la mejor apta); sin foto apta se genera desde la hoja.
 * Sin rejas: un plano cuya imagen falla queda sin imagen y con una ficha (su clip sale como hoy). El gasto nunca pasa el tope del paso ni lo que le queda al encargo:
 * primero el arranque de TODOS los planos de todas las propuestas y después los cierres, para que el tope no deje a una propuesta entera sin storyboard.
 */
async function imagenesClave(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const b = baseV(e)
  const fase = faseDeProduccion(e)
  const calidad = calidadDeLaFase(pl.limites as unknown as Record<string, unknown>, fase)
  const prefijo = `imagen-clave-${e.pasos_ejecutados}`
  const reemplazar = { origen: 'chequeo' as const, donde: 'imagen_clave' }
  // el paso final de un encargo SIN propuestas: `imagenes_clave` ya salió en final → copia sin gasto (nunca se paga dos veces la misma imagen)
  const previa = datos(e, PASO_IMAGENES_CLAVE) as unknown as ImagenesClave | undefined
  if (fase === 'final' && paso.salida_artefacto !== PASO_IMAGENES_CLAVE && previa?.fase === 'final') {
    return { res: { costo_usd: 0, artefacto: { ...previa, copiado_de: PASO_IMAGENES_CLAVE } as unknown as Record<string, unknown> } }
  }
  // qué hojas: en final, la del guion; en propuestas, la de cada propuesta (id «P1»…)
  const g = datos(e, 'guion') as unknown as (GuionDeLaMesa & { planos: PlanoDeLaHoja[] }) | undefined
  // 18-nov · cada hoja trae también sus personajes (sus fotos viajan como referencia de la imagen clave)
  // 29-nov · M1 · y lo que no cambia en la pieza (va igual en cada imagen)
  const noCambiaDe = (x: unknown): string | undefined => { const t = (x as { no_cambia?: unknown } | undefined)?.no_cambia; return typeof t === 'string' && t.trim() ? t : undefined }
  // 22-dic · S4-09 (a) · y su estilo (las referencias de estilo de la pieza van en cada lámina e imagen clave)
  const estiloDe = (x: unknown): EstiloDeLaHoja | undefined => { const t = (x as { estilo?: unknown } | undefined)?.estilo; return t && typeof t === 'object' ? (t as EstiloDeLaHoja) : undefined }
  // 22-dic · M10 (b) · y su serie por etapas (solo con el interruptor: apagado, una hoja que la traiga se pide como hoy)
  const conSerie = seriePorEtapasEncendida(pl.limites)
  const serieDe = (x: unknown): SerieDeEtapas | undefined => { const s = (x as { serie?: SerieDeEtapas } | undefined)?.serie; return conSerie && s && typeof s === 'object' ? s : undefined }
  const hojas: Array<{ id: string | null; planos: PlanoDeLaHoja[]; personajes: PersonajeDeLaHoja[]; no_cambia?: string; serie?: SerieDeEtapas; estilo?: EstiloDeLaHoja }> = fase === 'final'
    ? [{ id: null, planos: Array.isArray(g?.planos) ? g.planos : [], personajes: Array.isArray(g?.personajes) ? g.personajes : [], no_cambia: noCambiaDe(g), serie: serieDe(g), estilo: estiloDe(g) }]
    : (propuestasDe(e)?.propuestas ?? []).map((x) => ({ id: x.id, planos: (Array.isArray(x.guion?.planos) ? x.guion.planos : []) as PlanoDeLaHoja[], personajes: Array.isArray(x.guion?.personajes) ? x.guion.personajes : [], no_cambia: noCambiaDe(x.guion), serie: serieDe(x.guion), estilo: estiloDe(x.guion) }))
  const vacio = (): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { fase, calidad, planos: [], ...(fase === 'borrador' ? { propuestas: [] } : {}), hay_imagenes: false } as unknown as Record<string, unknown>, fichas: [fichaNueva(`${prefijo}-sin-planos`, 'chequeo', 'imagen_clave', 'sugerencia', fase === 'borrador' ? 'no hubo imágenes clave: las propuestas de la mesa no traen hojas de planos legibles' : 'no hubo imágenes clave: la hoja no trae planos', fase === 'borrador' ? 'propuestas de la mesa' : 'hoja de planos de la mesa', 'el video sale sin storyboard')], reemplazar_fichas: reemplazar } })
  if (!hojas.some((h) => h.planos.length)) return vacio()
  const propias = fotosPropiasConDireccion(b.F.fotos)
  // la hoja nombra las fotos por su nombre corto (regla del 11-nov): se resuelve al id completo; un nombre que no existe queda como está (no es apto y lo dice la ficha)
  const idCompleto = (x: string | undefined): string | undefined => {
    if (!x) return x
    const h = buscarFotoPropia(x, propias)
    return h && 'url' in h ? propias.find((f) => f.url === h.url)?.id ?? x : x
  }
  // con candidatas (las que muestran el protagonista) se rota sobre ellas; sin candidatas solo vale la foto que la hoja nombra
  const cands = datos(e, 'candidatas_foto')?.candidatas as Array<{ id: string; cercana?: boolean }> | undefined
  const fichas: Ficha[] = []
  const deLa = (id: string | null) => (id ? ` de la propuesta ${id}` : '')
  const clave = (id: string | null, resto: string) => `${prefijo}${id ? `-${id}` : ''}-${resto}`
  const tope = Math.max(0, Math.min(Number(paso.tope_usd) || 0, +(pl.limites.tope_encargo_usd - e.gasto_usd).toFixed(4)))
  const gastos: NonNullable<Cambios['gastos']> = []
  let costo = 0, masCara = 0, pedidas = 0
  // el siguiente cuadro no se pide si ya no cabe otro como el más caro que salió (el primero se pide para medir su costo, SALVO que no quede nada:
  //   CC7 🟡 17-nov · con el tope en 0, el encargo ya gastó lo suyo y ninguna imagen se pide · regla «nada gasta sin dale»)
  const cabe = (): boolean => enc.dry_run || (tope > 0 && (pedidas === 0 || costo + masCara <= tope + 1e-9))
  const pedir = async (prompt: string, foto: FotoDeReferencia | null, otras?: FotoDeReferencia[], size = calidad.size) => {
    pedidas++
    const r = await P.imagen({ prompt, client_id: enc.client_id, encargo_id: enc.id, dry_run: enc.dry_run, foto, ...(foto && otras?.length ? { otras_fotos: otras } : {}), size, quality: calidad.quality })
    if (r.ok) {
      costo += r.costo_usd; masCara = Math.max(masCara, r.costo_usd)
      gastos.push({ concepto: 'imagen', ref_tabla: 'agent_image_generations', ref_id: r.generation_id, cost_usd: r.costo_usd, base: 'usage' })
    }
    return r
  }
  const propiasRef = propias.map((f) => ({ id: f.id, url: f.url }))
  // 22-dic · S4-09 (a) · las referencias de estilo de cada hoja (apagado o sin referencias: ninguna) · sus avisos van como chequeo
  const refsEncendidas = referenciasDeEstiloEncendidas(pl.limites)
  const catalogoE = catalogoDeEstilos(pl.limites as unknown as Record<string, unknown>)
  const buscarRef = (id: string) => { const f = fotoPorId(propiasRef, id); return f ? { id: f.id, url: f.url } : null }
  const prep = hojas.map((h) => ({
    h,
    estiloRefs: referenciasDeLaPieza({ encendido: refsEncendidas, estilo: h.estilo, catalogo: catalogoE, buscar: buscarRef, deLa: deLa(h.id) }),
    planos: h.planos.map((x) => ({ ...x, foto_id: idCompleto(x.foto_id), ...(x.fotos_extra?.length ? { fotos_extra: x.fotos_extra.map((f) => idCompleto(f) ?? f) } : {}) })) as PlanoDeLaHoja[],
    personajes: h.personajes.map((c) => ({ ...c, fotos_ids: (c.fotos_ids ?? []).map((f) => idCompleto(f) ?? f) })),
  }))
  // 0 · 29-nov · M2 · la LÁMINA de cada elemento creado que vuelve en varios planos (personaje, producto o lugar sin foto real), ANTES de las imágenes clave:
  //   viaja de referencia en cada imagen clave y en cada clip donde sale. Gasta → solo con el DATO encendido (`limites.imagen_clave.kit.encendido`); dentro del tope del paso.
  //   En final se redibuja SOBRE la lámina que el dueño vio en el borrador de la propuesta aprobada (mismo elemento, mejor calidad)
  const kitCfg = configDelKit(pl.limites as unknown as Record<string, unknown>)
  const kits: KitDelElemento[] = []
  const aprobada = (datos(e, 'aprobacion_propuestas') as { propuesta_id?: string } | undefined)?.propuesta_id ?? null
  for (const x of prep) for (const [i, av] of x.estiloRefs.avisos.entries()) fichas.push(fichaNueva(clave(x.h.id, `referencias-de-estilo-${i}`), 'chequeo', 'imagen_clave', 'sugerencia', av, 'referencias de estilo de la hoja (S4-09)', 'las láminas e imágenes clave siguen el estilo escrito en la hoja'))
  if (kitCfg.encendido) {
    for (const x of prep) {
      for (const c of elementosConKit({ personajes: x.personajes, planos: x.planos, tieneFotoReal: (id) => !!fotoPorId(propiasRef, id), min_planos: kitCfg.min_planos, lugares_reales: kitCfg.cuatro_piezas })) {
        // 21-dic · IMPLEMENTAR M2 · con `cuatro_piezas` (APAGADO por omisión): cara en gris → cuerpo vestido → hoja de 6 ángulos; placa del lugar real desde su foto.
        //   En final con propuesta aprobada se sigue el camino de siempre (se redibuja la hoja que el dueño vio) y la cara aprobada viaja tal cual.
        const previoP = fase === 'final' && aprobada ? kitDe(previa?.kits, c.id, aprobada) : undefined
        if (kitCfg.cuatro_piezas && !previoP) {
          const estiloP = c.creacion_nueva ? c.fotos_ids.map((id) => fotoPorId(propiasRef, id)).find((f): f is FotoDeReferencia => !!f) ?? null : null
          const realP = c.fotos_ids.map((id) => fotoPorId(propiasRef, id)).find((f): f is FotoDeReferencia => !!f) ?? null
          const a = await armarKitEnPiezas(c, { pedir: (pr, f, ot, sz) => pedir(pr, f, ot, sz), cabe, estilo: estiloP, fotoReal: realP, size: kitCfg.size, simulado: !!enc.dry_run })
          if (!a.ok) {
            const que = { cara: 'la cara', cuerpo: 'el cuerpo vestido', angulos: 'la hoja de 6 ángulos', placa: 'la placa del lugar' }[a.pieza]
            const por = a.motivo === 'tope' ? `no cabía otra imagen en el tope del paso (US$ ${tope.toFixed(2)})` : a.motivo === 'sin_foto_real' ? `el generador no usó su foto real (${a.error}): una placa inventada no vale` : a.motivo === 'sin_referencia' ? `el generador no usó su referencia (${a.error}): saldría otra persona` : `el generador falló: ${a.error}`
            fichas.push(fichaNueva(clave(x.h.id, `kit-${a.pieza}-${c.id}`), 'chequeo', 'imagen_clave', 'sugerencia', `«${c.nombre}»${deLa(x.h.id)} quedó sin kit en ${que}: ${por}`, a.motivo === 'tope' ? 'tope del paso' : 'generador de imágenes', a.motivo === 'sin_foto_real' ? 'el lugar sale de su foto real, como hoy' : 'se dibuja desde su descripción en cada plano'))
            continue
          }
          kits.push({ id: c.id, nombre: c.nombre, tipo: tipoDe(c), url: a.url, propuesta: x.h.id, costo_usd: a.costo_usd, generation_id: a.generation_id, ...(a.piezas ? { piezas: a.piezas } : {}) })
          continue
        }
        if (!cabe()) { fichas.push(fichaNueva(clave(x.h.id, `tope-kit-${c.id}`), 'chequeo', 'imagen_clave', 'sugerencia', `«${c.nombre}»${deLa(x.h.id)} quedó sin lámina: no cabía otra imagen en el tope del paso (US$ ${tope.toFixed(2)})`, 'tope del paso', 'se dibuja desde su descripción en cada plano')); continue }
        const previo = fase === 'final' && aprobada ? kitDe(previa?.kits, c.id, aprobada) : undefined
        const estilo = !previo && c.creacion_nueva ? c.fotos_ids.map((id) => fotoPorId(propiasRef, id)).find((f): f is FotoDeReferencia => !!f) ?? null : null
        const foto: FotoDeReferencia | null = previo ? { id: `kit-${c.id}`, url: previo.url } : estilo
        const conE = conReferenciasDeEstilo(previo ? promptDelKitFinal(c) : promptDelKit(c, { con_base_de_estilo: !!estilo }), foto, undefined, x.estiloRefs.fotos)
        if (conE.fuera?.length) fichas.push(fichaNueva(clave(x.h.id, `estilo-sin-lugar-kit-${c.id}`), 'chequeo', 'imagen_clave', 'sugerencia', textoSinLugarParaElEstilo(`la lámina de «${c.nombre}»${deLa(x.h.id)}`, conE.fuera), 'referencias de estilo de la hoja (S4-09)', 'la lámina sigue el estilo por el texto y las referencias que sí entraron'))
        const r = await pedir(conE.prompt, conE.foto, conE.otras, kitCfg.size)
        if (!r.ok) { fichas.push(fichaNueva(clave(x.h.id, `falla-kit-${c.id}`), 'chequeo', 'imagen_clave', 'sugerencia', `el generador no devolvió la lámina de «${c.nombre}»${deLa(x.h.id)}: ${r.error}`, 'generador de imágenes', 'se dibuja desde su descripción en cada plano')); continue }
        kits.push({ id: c.id, nombre: c.nombre, tipo: tipoDe(c), url: r.url, propuesta: x.h.id, costo_usd: r.costo_usd, generation_id: r.generation_id, ...(previo?.piezas ? { piezas: previo.piezas } : {}) })
      }
    }
  }
  // 21-dic · M3 (ii) · en el final, el estilo que el dueño eligió en la prueba cambia solo la capa de estilo de cada imagen clave (la escena queda igual)
  const elegidoEst = fase === 'final' ? estiloElegidoDeLaPieza(pl, e) : null
  if (elegidoEst === 'no_esta') fichas.push(fichaNueva(`${prefijo}-estilo-elegido-no-esta`, 'chequeo', 'imagen_clave', 'sugerencia', `el estilo elegido al aprobar («${String(aprobacionDe(e)?.estilo)}») no está en el catálogo de esta pieza: las imágenes salen con el estilo de la propuesta`))
  const estiloFinal = elegidoEst && elegidoEst !== 'no_esta' ? { receta: elegidoEst.receta, ancla: elegidoEst.ancla } : undefined
  // 0b · 22-dic · M10 (b) · la IMAGEN GUÍA de cada serie, ANTES de las imágenes clave: una foto propia se usa tal cual; «generar» se dibuja una vez (dentro del tope
  //   del paso) y en final se reusa la de la propuesta aprobada (la misma que vio el dueño, sin gastar otra vez). Sin guía, la serie va solo con el texto
  const guias: GuiaDeLaSerieGenerada[] = []
  const guiaDe = new Map<string | null, FotoDeReferencia>()
  for (const x of prep) {
    const s = x.h.serie
    if (!s) continue
    if (s.guia.foto_id) {
      const f = fotoPorId(propiasRef, idCompleto(s.guia.foto_id) ?? s.guia.foto_id)
      if (f && f.url) guiaDe.set(x.h.id, { id: f.id, url: f.url })
      else fichas.push(fichaNueva(clave(x.h.id, 'guia-de-la-serie-sin-foto'), 'chequeo', 'imagen_clave', 'sugerencia', `la imagen guía de la serie${deLa(x.h.id)} es la foto «${s.guia.foto_id}», que no está entre las fotos propias con dirección`, 'hoja de planos de la mesa', 'la serie va solo con su encuadre y su luz'))
      continue
    }
    if (!s.guia.generar) continue
    const reusada = fase === 'final' && aprobada ? previa?.guias_de_serie?.find((q) => q.propuesta === aprobada) : undefined
    if (reusada) { guiaDe.set(x.h.id, { id: idDeLaGuia(x.h.id), url: reusada.url }); continue }
    if (!cabe()) { fichas.push(fichaNueva(clave(x.h.id, 'tope-guia-de-la-serie'), 'chequeo', 'imagen_clave', 'sugerencia', `la serie${deLa(x.h.id)} quedó sin imagen guía: no cabía otra imagen en el tope del paso (US$ ${tope.toFixed(2)})`, 'tope del paso', 'la serie va solo con su encuadre y su luz')); continue }
    const r = await pedir(promptDeLaGuia(s), null)
    if (!r.ok) { fichas.push(fichaNueva(clave(x.h.id, 'falla-guia-de-la-serie'), 'chequeo', 'imagen_clave', 'sugerencia', `el generador no devolvió la imagen guía de la serie${deLa(x.h.id)}: ${r.error}`, 'generador de imágenes', 'la serie va solo con su encuadre y su luz')); continue }
    guiaDe.set(x.h.id, { id: idDeLaGuia(x.h.id), url: r.url })
    guias.push({ propuesta: x.h.id, url: r.url, costo_usd: r.costo_usd, ...(r.generation_id ? { generation_id: r.generation_id } : {}) })
  }
  const tandas = prep.map(({ h, planos, personajes, estiloRefs }) => {
    const nombradas = planos.flatMap((x) => (x.foto_id ? [{ id: x.foto_id }] : []))
    const aptas: FotoDeReferencia[] = fotosDeReferencia(propias, Array.isArray(cands) ? [...nombradas.filter((n) => cands.some((c) => c.id === n.id && !c.cercana)), ...cands] : nombradas)
    const { pedidos, no_aptas } = pedidosDeImagenClave({ ...(estiloFinal ? { estilo: estiloFinal } : {}), ...(pedidoComoElVideoEncendido(pl) ? { pedido_como_el_video: true } : {}), planos, aptas, proporcion: b.proporcion, rotar: Array.isArray(cands), personajes, propias: propiasRef, no_cambia: h.no_cambia, ...kitsDeLaHoja(kits, h.id), ...(h.serie ? { serie: h.serie, guia_de_la_serie: guiaDe.get(h.id) ?? null } : {}) })
    for (const q of pedidos) if (q.personajes_sin_foto?.length) fichas.push(fichaNueva(clave(h.id, `personaje-sin-foto-${q.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `el plano ${q.n}${deLa(h.id)} muestra a ${q.personajes_sin_foto.map((x) => `«${x}»`).join(', ')} sin foto ni marca de creación nueva: se dibuja nuevo desde su descripción, no como uno que ya existe`, 'hoja de planos de la mesa', 'la mesa puede nombrar su foto o marcarlo «creación nueva»'))
    for (const x of no_aptas) {
      const otra = pedidos.find((q) => q.n === x.n)?.foto
      fichas.push(fichaNueva(clave(h.id, `foto-no-apta-${x.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `la hoja${deLa(h.id)} pide la foto «${x.id}» para el plano ${x.n}, pero no sirve de referencia (no es propia, no tiene dirección o no muestra el producto): ${otra ? `se usa «${otra.id}»` : 'se genera desde la hoja'}`, 'fotos propias del cliente', 'mirar que el producto sea el real'))
    }
    if (!planos.length) fichas.push(fichaNueva(clave(h.id, 'sin-planos'), 'chequeo', 'imagen_clave', 'sugerencia', `no hubo imágenes clave${deLa(h.id)}: su hoja no trae planos`, 'hoja de planos de la mesa', 'esa propuesta se presenta sin storyboard'))
    return { id: h.id, planos, pedidos, hechas: [] as ImagenClaveDelPlano[], estilo: estiloRefs.fotos }
  })
  // 1 · el arranque de cada plano, propuesta por propuesta
  for (const t of tandas) {
    for (const ped of t.pedidos) {
      if (!cabe()) { fichas.push(fichaNueva(clave(t.id, `tope-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `el plano ${ped.n}${deLa(t.id)} quedó sin imagen clave: no cabía otra imagen en el tope del paso (US$ ${tope.toFixed(2)}; van US$ ${costo.toFixed(4)})`, 'tope del paso', 'su clip sale desde su foto o su texto')); continue }
      // S4-09 (a) · las referencias de estilo van DETRÁS de las fotos del plano; lo que se anota de «foto real usada» sigue siendo solo la del plano
      const conE = conReferenciasDeEstilo(ped.prompt, ped.foto, ped.otras_fotos, t.estilo)
      if (conE.fuera?.length) fichas.push(fichaNueva(clave(t.id, `estilo-sin-lugar-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', textoSinLugarParaElEstilo(`la imagen clave del plano ${ped.n}${deLa(t.id)}`, conE.fuera), 'referencias de estilo de la hoja (S4-09)', 'la imagen sigue el estilo por el texto y las referencias que sí entraron'))
      const r = await pedir(conE.prompt, conE.foto, conE.otras)
      if (!r.ok) { fichas.push(fichaNueva(clave(t.id, `falla-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `el generador no devolvió la imagen clave del plano ${ped.n}${deLa(t.id)}: ${r.error}`, 'generador de imágenes', 'su clip sale desde su foto o su texto')); continue }
      const usada = !!ped.foto && r.referencia?.usada === true
      if (ped.foto && !usada) fichas.push(fichaNueva(clave(t.id, `sin-foto-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `la imagen clave del plano ${ped.n}${deLa(t.id)} se generó sin la foto real «${ped.foto.id}» (${r.referencia?.motivo ?? 'sin motivo'}): el producto puede no ser el del cliente`, 'fotos propias del cliente', 'mirar que el producto sea el real'))
      // 18-nov · las otras fotos del plano: cuáles viajaron (queda en la imagen) y cuáles no (con su motivo, como sugerencia: nunca frena)
      const otrasUsadas = usada ? (ped.otras_fotos ?? []).filter((f) => r.referencia?.otras_usadas?.includes(f.url)).map((f) => f.id) : []
      const omitidas = (ped.otras_fotos ?? []).filter((f) => !otrasUsadas.includes(f.id))
      if (omitidas.length && !enc.dry_run) fichas.push(fichaNueva(clave(t.id, `otras-fotos-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `la imagen clave del plano ${ped.n}${deLa(t.id)} salió sin ${omitidas.length} de sus fotos de referencia (${omitidas.map((f) => `«${f.id}»: ${r.referencia?.otras_omitidas?.find((o) => o.url === f.url)?.motivo ?? (usada ? 'la ruta no la usó' : 'no se usó la foto base')}`).join('; ')})`, 'fotos propias del cliente', 'el elemento puede no verse como el real'))
      t.hechas.push({ n: ped.n, url: r.url, imagenes: [r.url], prompt: ped.prompt, foto_referencia_id: usada ? ped.foto!.id : null, referencia_usada: usada, ...(otrasUsadas.length ? { otras_referencias_ids: otrasUsadas } : {}), costo_usd: r.costo_usd, generation_id: r.generation_id })
    }
  }
  // 2 · el cierre de los planos largos (misma foto que su arranque; solo si el arranque salió)
  for (const t of tandas) {
    for (const ped of t.pedidos) {
      const h = t.hechas.find((x) => x.n === ped.n)
      if (fase !== 'borrador' || !ped.prompt_cierre || !h) continue
      if (!cabe()) { fichas.push(fichaNueva(clave(t.id, `tope-cierre-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `el plano ${ped.n}${deLa(t.id)} dura más de ${SEGUNDOS_PARA_DOS_CUADROS} s y quedó con un solo cuadro: no cabía el de cierre en el tope del paso (US$ ${tope.toFixed(2)})`, 'tope del paso', 'el borrador muestra solo cómo arranca')); continue }
      const foto = h.referencia_usada ? ped.foto : null
      const conE = conReferenciasDeEstilo(ped.prompt_cierre, foto, foto ? ped.otras_fotos : undefined, t.estilo)
      if (conE.fuera?.length) fichas.push(fichaNueva(clave(t.id, `estilo-sin-lugar-cierre-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', textoSinLugarParaElEstilo(`el cuadro de cierre del plano ${ped.n}${deLa(t.id)}`, conE.fuera), 'referencias de estilo de la hoja (S4-09)', 'el cuadro sigue el estilo por el texto y las referencias que sí entraron'))
      const r = await pedir(conE.prompt, conE.foto, conE.otras)
      if (!r.ok) { fichas.push(fichaNueva(clave(t.id, `falla-cierre-${ped.n}`), 'chequeo', 'imagen_clave', 'sugerencia', `el generador no devolvió el cuadro de cierre del plano ${ped.n}${deLa(t.id)}: ${r.error}`, 'generador de imágenes', 'el borrador muestra solo cómo arranca')); continue }
      ;(h.imagenes ??= [h.url]).push(r.url)
      h.costo_usd = +(h.costo_usd + r.costo_usd).toFixed(6)
    }
  }
  // 3 · 21-dic · M3 · LA PRUEBA DE ESTILOS (Emilio 21:23Z: «mismo plano en 2–3 estilos, centavos, Emilio elige en las propuestas»; reel 24: «la descripción de la
  //   escena … queda igual y solo cambia la capa de estilo»). Apagada salvo `limites.imagen_clave.prueba_de_estilos.encendido`. Solo en el borrador y DESPUÉS
  //   del storyboard: nunca le quita tope a las propuestas. Las mismas fotos de referencia del plano en todas las versiones (la escena no cambia).
  let prueba: PruebaDeEstilos | null = null
  const peCfg = configDeLaPruebaDeEstilos(pl.limites as unknown as Record<string, unknown>)
  if (fase === 'borrador' && peCfg.encendido) {
    const estilos = estilosDeLaPrueba((propuestasDe(e)?.propuestas ?? []).map((x) => ({ id: x.id, estilo: x.guion?.estilo ?? null })), catalogoDeEstilos(pl.limites as unknown as Record<string, unknown>), peCfg.cuantos)
    const elegido = planoDeLaPrueba(tandas)
    if (!estilos.length || !elegido) {
      fichas.push(fichaNueva(`${prefijo}-prueba-de-estilos`, 'chequeo', 'imagen_clave', 'sugerencia', `no hubo prueba de estilos: ${!estilos.length ? 'no hay 2 estilos del catálogo para comparar' : 'ninguna propuesta trae un plano con escena («Se ve»)'}`, 'prueba de estilos', 'las propuestas se presentan sin la comparación de estilos'))
    } else {
      const ped = elegido.hoja.pedidos.find((q) => q.n === elegido.plano.n)
      const base = promptDeImagenClave(elegido.plano, { total: elegido.hoja.planos.length, proporcion: b.proporcion })
      // lo que sigue a la escena en el pedido del plano (lo que no cambia de la pieza y qué es cada foto): igual en todas las versiones
      const cola = ped && ped.prompt.startsWith(base) ? ped.prompt.slice(base.length) : ''
      const versiones: VersionDeLaPrueba[] = []
      let gastoPrueba = 0
      for (const es of estilos) {
        const sinImagen: VersionDeLaPrueba = { clave: es.clave, nombre: es.nombre, propuesta: es.propuesta, url: null, costo_usd: 0 }
        const pr = promptDeLaPrueba(elegido.plano, es, { proporcion: b.proporcion })
        if (!pr) { versiones.push(sinImagen); continue }
        if (!cabe()) { versiones.push(sinImagen); fichas.push(fichaNueva(`${prefijo}-prueba-de-estilos-tope-${es.clave}`, 'chequeo', 'imagen_clave', 'sugerencia', `la prueba de estilos quedó sin «${es.nombre}»: no cabía otra imagen en el tope del paso (US$ ${tope.toFixed(2)})`, 'tope del paso', 'la comparación muestra los estilos que sí salieron')); continue }
        const r = await pedir(pr + cola, ped?.foto ?? null, ped?.otras_fotos)
        if (!r.ok) { versiones.push(sinImagen); fichas.push(fichaNueva(`${prefijo}-prueba-de-estilos-falla-${es.clave}`, 'chequeo', 'imagen_clave', 'sugerencia', `el generador no devolvió «${es.nombre}» de la prueba de estilos: ${r.error}`, 'generador de imágenes', 'la comparación muestra los estilos que sí salieron')); continue }
        gastoPrueba += r.costo_usd
        versiones.push({ clave: es.clave, nombre: es.nombre, propuesta: es.propuesta, url: r.url, costo_usd: r.costo_usd, generation_id: r.generation_id, ...(ped?.foto ? { referencia_usada: r.referencia?.usada === true } : {}) })
      }
      prueba = { propuesta: elegido.hoja.id as string, plano: elegido.plano.n, versiones, costo_usd: +gastoPrueba.toFixed(6) }
    }
  }
  const sinDe = (t: (typeof tandas)[number]) => t.planos.filter((x) => !t.hechas.some((h) => h.n === x.n)).map((x) => x.n)
  const alguna = tandas.some((t) => t.hechas.length > 0)
  // en ensayo las imágenes son simuladas (no hay nada que mirar): quedan en el artefacto, pero la revisión con visión no se llama (como los cuadros del video).
  // En borrador tampoco: las de las propuestas las mira el DUEÑO en su tarjeta; la revisión es de las finales (`imagenesClaveVigentes`)
  let artefacto: ImagenesClave
  if (fase === 'final') {
    const sin = sinDe(tandas[0])
    artefacto = { fase, calidad, planos: tandas[0].hechas, hay_imagenes: alguna && !enc.dry_run, ...(enc.dry_run ? { simulado: true } : {}), ...(sin.length ? { planos_sin_imagen: sin } : {}), ...(kits.length ? { kits } : {}), ...(guias.length ? { guias_de_serie: guias } : {}) }
  } else {
    const propuestas = tandas.map((t) => { const sin = sinDe(t); return { id: t.id as string, planos: t.hechas, costo_usd: +t.hechas.reduce((m, h) => m + h.costo_usd, 0).toFixed(6), ...(sin.length ? { planos_sin_imagen: sin } : {}) } })
    artefacto = { fase, calidad, planos: [], propuestas, hay_imagenes: false, ...(enc.dry_run ? { simulado: true } : {}), ...(kits.length ? { kits } : {}), ...(prueba ? { prueba_de_estilos: prueba } : {}), ...(guias.length ? { guias_de_serie: guias } : {}) }
  }
  return { res: { costo_usd: +costo.toFixed(6), artefacto: artefacto as unknown as Record<string, unknown>, ...(fichas.length ? { fichas } : {}), reemplazar_fichas: reemplazar }, ...(gastos.length ? { gastos } : {}) }
}

// ───────────────────────── un agente mira el video antes de la bandeja (GO Lenovo 11-nov 16:43 · ver `video/mirada.ts`)
/** los cuadros de cada plano del guion (S2-7: inicio, medio y final) y las señales que midió ffmpeg, guardados en la carpeta del encargo. Sin cuadros (sin ffmpeg, mp4 ilegible…) no hay mirada: ficha QUE BLOQUEA, nunca pasa callado. En ensayo no corre */
/**
 * 29-dic · ORDEN de Emilio (CC3) · UN MODELO ESCUCHA LA PIEZA TERMINADA (`video/escucha.ts`). Lo que oye es DATO: nunca frena.
 * Si no escucha (apagado, ensayo, sin puerto, sin llave, sin tope, video grande, fallo), la pieza sigue igual que hoy: sin ficha si está apagada o en ensayo,
 * y con una ficha de SUGERENCIA con su causa en los demás casos. Si escucha, deja el artefacto (lo leen la mirada, la mesa o el editor, y la jefatura)
 * y una ficha de SUGERENCIA `escucha-<n>` con lo que oyó, para la jefatura y la bandeja cuando la pieza no vuelve (diseño v2 §1, 🟢 CC6).
 */
async function escucharElVideo(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const n = e.pasos_ejecutados
  const reemplazar = { origen: 'chequeo' as const, donde: 'escucha' }
  const sin = (causa: string, ficha = true): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { hay_escucha: false, causa }, reemplazar_fichas: reemplazar, ...(ficha ? { fichas: [fichaNueva(`escucha-${n}`, 'chequeo', 'escucha', 'sugerencia', `nadie escuchó la pieza terminada: ${causa}`, 'el sonido del video contra el guion', 'queda declarado; la pieza sigue')] } : {}) } })
  if (!escuchaEncendida(pl)) return sin('la escucha está apagada (limites.video.escucha)', false)
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  if (enc.dry_run || v?.simulado) return { res: { costo_usd: 0, artefacto: { hay_escucha: false, simulado: true } } }
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const cv = datos(e, 'cuadros_video')
  if (!v?.video_url) return sin('el brazo no entregó un video')
  if (!P.escuchar) return sin('el modelo que escucha no está conectado en este entorno')
  const segundos = Number(cv?.duracion_s) > 0 ? Number(cv?.duracion_s) : Number(g?.segundos) || 0
  const queda = Math.max(0, +((Number(pl.limites?.tope_encargo_usd) || 0) - (Number(e.gasto_usd) || 0)).toFixed(4))
  const tope = Math.min(Number(paso.tope_usd) || 0, queda)
  const estimado = costoEstimadoDeLaEscucha(segundos)
  if (!(tope > 0) || estimado > tope) return sin(`escuchar ${segundos} s cuesta hasta US$ ${estimado} y el paso admite US$ ${tope}`)
  const bytes = await P.descargar(v.video_url)
  if (!bytes) return sin('no se pudo descargar el video')
  const b = baseV(e)
  const tarea = tareaDeLaEscucha({ planos: g?.planos ?? [], segundos: g?.segundos ?? segundos, red: b.brief.red, formato: b.brief.formato, contrato: CONTRATO_DE_LA_ESCUCHA, locucion: locucionDelVideo(v, g), audio_de_la_hoja: g?.audio ?? null, medidas: ((cv?.senales ?? null) as SenalesDelVideo | null)?.medidas ?? null })
  const r = await P.escuchar({ video: bytes, tipo: 'video/mp4', tarea, tope_usd: tope })
  // lo cobrado entra al libro de la oficina: el real si el proveedor contó las fichas; si no, la cota (nunca 0 por no saber).
  // 29-dic · 🟡 CC7: también cuando respondió (y cobró) pero sin texto o sin JSON
  const cobro = (real: number): { costo: number; gastos: Cambios['gastos'] } => { const costo = real > 0 ? real : estimado; return { costo, gastos: [{ concepto: 'modelo', ref_tabla: null, ref_id: null, cost_usd: costo, base: real > 0 ? 'usage' : 'estimado' }] } }
  if (!r.ok) { if (!r.cobrado) return sin(r.motivo); const c = cobro(Number(r.costo_usd) || 0); const s = sin(r.motivo); return { ...s, res: { ...s.res, costo_usd: c.costo }, gastos: c.gastos } }
  const { costo, gastos } = cobro(r.costo_usd)
  const l = leerEscucha(r.respuesta)
  if (!l.ok) { const s = sin(l.motivo); return { ...s, res: { ...s.res, costo_usd: costo }, gastos } }
  const ficha = fichaNueva(`escucha-${n}`, 'chequeo', 'escucha', 'sugerencia', escuchaLegible(l.escucha), 'el sonido del video terminado, escuchado entero', 'lo decide el director; no frena')
  return { res: { costo_usd: costo, artefacto: { hay_escucha: true, escucha: l.escucha as unknown as Record<string, unknown>, modelo: r.modelo, costo_usd: costo, del_video: v.video_url }, fichas: [ficha], reemplazar_fichas: reemplazar }, gastos }
}

async function cuadrosDelVideo(P: Puertos, enc: Encargo, pl?: Plantilla): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const sin = (causa: string): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { cuadros: [], hay_cuadros: false, causa }, reemplazar_fichas: { origen: 'chequeo' as const, donde: ['mirada', 'medidas'] }, fichas: [fichaNueva(`video-sin-mirar-${e.pasos_ejecutados}`, 'chequeo', 'mirada', 'bloquea', `nadie miró el video antes de la bandeja: ${causa}`, 'el video contra el guion y la fila', 'su creador ya tuvo su reintento: queda declarado y la pieza sigue')] } })
  if (enc.dry_run || v?.simulado) return { res: { costo_usd: 0, artefacto: { cuadros: [], hay_cuadros: false, simulado: true } } }
  if (!v?.video_url) return sin('el brazo no entregó un video')
  if (!g || !Array.isArray(g.planos) || !g.planos.length) return sin('el guion no trae planos')
  if (!P.sacarCuadros) return sin('el sacador de cuadros no está conectado en este entorno')
  const bytes = await P.descargar(v.video_url)
  if (!bytes) return sin('no se pudo descargar el video')
  // 16-dic · CC4 · en el material grabado, si los tramos de la lista nombran su `plano`, los cuadros salen del tiempo REAL del corte; sin `plano`, del guion (como antes)
  const porCorte = planosParaLosCuadros(g.planos, datos(e, ARTEFACTO_LISTA))
  const c = await P.sacarCuadros(bytes, porCorte.planos)
  if (!c.cuadros.length) return sin(c.causa ?? 'no salió ningún cuadro')
  const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/cuadros-${e.pasos_ejecutados}`, c.cuadros.map((x) => ({ nombre: nombreDelCuadro(x), bytes: x.bytes, tipo: 'image/jpeg' })))
  if (!gu.ok) return sin(`no se pudieron guardar los cuadros: ${gu.error}`)
  const cuadros: CuadroDelVideo[] = c.cuadros.map((x) => ({ plano: x.plano, segundo: x.segundo, ...(x.parte ? { parte: x.parte } : {}), url: gu.urls[nombreDelCuadro(x)] })).filter((x) => !!x.url)
  if (!cuadros.length) return sin('el almacén no devolvió la dirección de ningún cuadro')
  const faltan = g.planos.filter((p) => !cuadros.some((x) => x.plano === p.n)).map((p) => p.n)
  const guion_grafico = await fotosDelGuionGrafico(P, enc, c.guion_grafico ?? [], cuadros)
  // 29-nov · Sprint 3 · M9 · lo exacto que midió el código (cuadro 0, saltos, audio, promesa de movimiento): fichas de SUGERENCIA, nunca frenan
  const medidas = fichasDeLasMedidas({ medidas: c.senales?.medidas ?? null, planos: porCorte.planos, audio_de_la_hoja: g.audio ?? '', congelado_por_plano: c.senales?.por_plano ?? [] })
  const fichas = medidas.map((x, i) => fichaNueva(`medida-${e.pasos_ejecutados}-${i}`, 'chequeo', 'medidas', 'sugerencia', x.que, x.contra, x.propuesta))
  // 21-dic · M8 (CC5) · con `bloques_en_la_revision` encendido, la «## Estructura» de la mesa viaja con los cuadros a la mirada (apagado o sin estructura: nada cambia)
  const estructura = pl && bloquesEnLaRevisionEncendido(pl) ? estructuraParaLaRevision(g.estructura) : null
  // cada pasada reemplaza las fichas de la mirada y de las medidas anteriores (la de una vuelta a la mesa no arrastra la ficha vieja)
  return { res: { costo_usd: 0, artefacto: { cuadros, hay_cuadros: true, duracion_s: c.duracion_s, senales: c.senales ?? null, ...(estructura ? { bloques_del_guion: estructura } : {}), ...(faltan.length ? { planos_sin_cuadro: faltan } : {}), ...(porCorte.movidos.length ? { planos_con_tiempo_del_corte: porCorte.movidos } : {}), ...(porCorte.fuera_del_guion.length ? { planos_fuera_del_guion: porCorte.fuera_del_guion } : {}), ...(guion_grafico.length ? { guion_grafico, fotos_por_escena: fotosPorEscena(c.duracion_s ?? g.segundos) } : {}) }, ...(fichas.length ? { fichas } : {}), reemplazar_fichas: { origen: 'chequeo' as const, donde: ['mirada', 'medidas'] } } }
}

/**
 * 28-nov · GO Lenovo 09:54Z · las fotos del guion gráfico de la pieza terminada (ver `video/guion-grafico.ts`), guardadas junto a los cuadros de la mirada.
 * La que es el mismo cuadro de la mirada usa su dirección (no se guarda dos veces). Si guardar falla, la pieza se ve como hoy: nunca frena ni deja ficha. US$ 0
 */
async function fotosDelGuionGrafico(P: Puertos, enc: Encargo, fotos: CuadroDelGuionSacado[], guardados: CuadroDelVideo[]): Promise<Array<{ plano: number; segundo: number; url: string }>> {
  if (!fotos.length) return []
  const deLaMirada = (f: CuadroDelGuionSacado) => (f.de_la_mirada ? guardados.find((x) => x.plano === f.plano && x.segundo === f.segundo)?.url ?? null : null)
  const nuevas = fotos.filter((f) => !deLaMirada(f))
  let urls: Record<string, string> = {}
  if (nuevas.length) {
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/guion-grafico-${enc.estado_del_motor.pasos_ejecutados}`, nuevas.map((f) => ({ nombre: nombreDeLaFotoDelGuion(f), bytes: f.bytes, tipo: 'image/jpeg' })))
    if (!gu.ok) return []
    urls = gu.urls
  }
  return fotos.map((f) => ({ plano: f.plano, segundo: f.segundo, url: deLaMirada(f) ?? urls[nombreDeLaFotoDelGuion(f)] })).filter((x): x is { plano: number; segundo: number; url: string } => !!x.url)
}

/** el pedido del agente que mira (solo el paso `mirar_video`; null = no es un paso de video con pedido propio) */
export function armarPedidoV(paso: Paso, e: Estado, errorDeFormato?: string, /** 21-dic · M17 · la plantilla (interruptor del director que revisa las fichas) */ pl?: Plantilla): { task: string; images: string[]; esquema: string } | null {
  // 29-dic · M6 A · el lote de ESTE paso (`colocar_efectos_k`), de las tiras de ESTA pasada
  const i = loteDelPaso(paso.clave)
  if (i !== null) {
    const t = tirasDeLaPasada(e)
    const lote = t?.lotes[i]
    if (!t || !lote) return null
    const b = baseV(e)
    const task = tareaDeLaColocacion({ lote, n_lote: i + 1, de_lotes: t.lotes.length, efectos: t.efectos, red: b.brief.red, formato: b.brief.formato, contrato: CONTRATO_DE_LA_COLOCACION, segundos: t.duracion_s, ...(errorDeFormato ? { errorDeFormato } : {}) })
    return { task, images: lote.imagenes.map((im) => im.url), esquema: paso.salida?.esquema ?? ESQUEMA_COLOCACION }
  }
  if (paso.clave === PASO_REVISAR_IMAGENES_CLAVE) {
    const bv = baseV(e)
    const gv = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
    const ic = imagenesClaveVigentes(e)
    const esq = paso.salida?.esquema ?? 'revision_imagenes_clave.v1'
    const fotos = fotosPropiasConDireccion(bv.F.fotos).map((f) => ({ id: f.id, url: f.url }))
    const t = tareaDeLaRevisionDeImagenesClave({ imagenes: ic?.planos ?? [], planos: (gv?.planos ?? []) as PlanoDeLaHoja[], fotos, brief_texto: bv.brief.texto, red: bv.brief.red, contrato: CONTRATOS_EN_TEXTO[esq] ?? '', ...(errorDeFormato ? { errorDeFormato } : {}), ...(criticaDuraEncendida(pl?.limites as Record<string, unknown> | undefined) ? { critica_dura: true } : {}) })
    return { ...t, esquema: esq }
  }
  // 21-dic · CC5 · la revisión de cada clip (la mirada): todos los clips del lote en la primera ronda; en la segunda, solo los que se volvieron a generar
  if (paso.clave === PASO_REVISAR_CADA_CLIP || paso.clave === PASO_REVISAR_LOS_REPETIDOS) {
    const b = baseV(e)
    const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
    const esquema = paso.salida?.esquema ?? ESQUEMA_REVISION_DE_CLIPS
    const segunda = paso.clave === PASO_REVISAR_LOS_REPETIDOS
    const clips = arr<ClipParaRevisar>(datos(e, segunda ? PASO_CUADROS_DE_LOS_REPETIDOS : PASO_CUADROS_DE_LOS_CLIPS)?.clips)
    const t = tareaDeLaRevisionDeClips({ planos: g?.planos ?? [], clips, red: b.brief.red, formato: b.brief.formato, contrato: CONTRATOS_EN_TEXTO[esquema] ?? '', intento: segunda ? 1 : 0, ...(errorDeFormato ? { errorDeFormato } : {}) })
    return { ...t, esquema }
  }
  // 21-dic · M11 (CC5) · el editor lee el pedido del dueño tal cual y la línea (o la lista) vigente; en su vuelta, los errores de `aplicar_cambio`
  if (paso.clave === PASO_INTERPRETAR_CAMBIO) {
    const s = datos(e, ARTEFACTO_CAMBIO_PEDIDO) as unknown as CambioPedido | undefined
    if (!s?.hay) return null
    const b = baseV(e)
    const esquema = paso.salida?.esquema ?? ESQUEMA_CAMBIO
    const previo = datos(e, ARTEFACTO_CAMBIO) as { aplicado?: unknown; devolucion?: unknown } | undefined
    const task = tareaDelCambio({
      pedido: s.pedido, red: b?.brief?.red ?? '', formato: b?.brief?.formato ?? 'reel', contrato: CONTRATOS_EN_TEXTO[esquema] ?? '',
      ...(s.tipo === 'grabado' ? { lista: s.lista_vigente, material: materialDelEncargo(e) } : { linea: s.linea_vigente }),
      // 23-dic · conexión (c)+(f) · M12 también dentro del cambio grabado
      ...(s.tipo === 'grabado' && reglasDelEditorEncendidas(pl) ? { reglas: { marcas: marcasLegibles, seccion: SECCION_DE_LAS_REGLAS } } : {}),
      ...(previo?.aplicado === false && typeof previo.devolucion === 'string' ? { devolucion: previo.devolucion } : {}),
      ...(errorDeFormato ? { errorDeFormato } : {}),
    })
    return { task, images: [], esquema }
  }
  // M14 · el director mira cada clip suelto contra su plano y su lámina, en el orden del guion
  if (paso.clave === PASO_DIRIGIR_PLANOS) {
    const b = baseV(e)
    const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
    const esquema = paso.salida?.esquema ?? ESQUEMA_DIRECTOR
    // 01-dic · LENOVO 08:33Z (opción A) · los efectos que pidió la mesa, con su ficha entera y los frenos que no necesitan los hechos del cliente
    const ef = efectosDeLosPlanos(g?.planos ?? [])
    // 21-dic · M17 · Emilio 21:38Z: con el interruptor, también las demás fichas que eligió la mesa (las que cita en el texto de la propuesta aprobada)
    // 23-dic · V1 (cruce de Lenovo 12:03Z) · la biblioteca de ESTA plantilla (sus estilos), la misma que ve la mesa: un estilo propio citado también llega
    const bib = directorRevisaLasFichas(pl) && pl ? bibliotecaDelEstudio([], parametrosDelVideo(pl).estilos) : []
    const fe = bib.length ? fichasElegidasDeLaPieza(String(g?.texto ?? ''), ef.propuestos.map((x) => x.id), { citadas: (t) => fichasCitadas(t, bib), fichaPorId: (id) => fichaLegiblePorId(id, bib) }) : []
    const t = tareaDelDirector({ planos: g?.planos ?? [], clips: arr<ClipParaElDirector>(datos(e, PASO_CUADROS_DE_LOS_CLIPS)?.clips), red: b.brief.red, formato: b.brief.formato, contrato: CONTRATOS_EN_TEXTO[esquema] ?? '', vuelta: 0, ...(ef.propuestos.length ? { efectos: ef.propuestos, fichas_de_efectos: ef.fichas } : {}), ...(fe.length ? { fichas_elegidas: fe } : {}), ...(errorDeFormato ? { errorDeFormato } : {}) })
    return { ...t, esquema }
  }
  // 13-dic · S4 · el montajista: el brief, el rango y TODO el material en texto (sin imágenes); en su vuelta, la devolución de `verificar_cortes`
  if (paso.clave === PASO_MONTAR) {
    const b = baseV(e)
    const esquema = paso.salida?.esquema ?? ESQUEMA_MONTAJE
    const previa = datos(e, ARTEFACTO_LISTA) as { verificada?: boolean; devolucion?: string } | undefined
    // 16-dic · DECISIÓN de Emilio 18:06Z · el editor monta SEGÚN el guion de la mesa (si la plantilla tiene mesa antes de montar); sin guion, como antes
    const guion = (datos(e, 'guion') as { texto?: unknown } | undefined)?.texto
    // 23-dic · SPRINT DE CONEXIÓN (a) · S4-14 (2) · la medida de la limpieza de voz de cada toma (CC3); sin medida, la tarea queda como siempre
    const limpieza = tomasDeLaLimpieza(datos(e, ARTEFACTO_LIMPIEZA_DE_VOZ))
    const task = tareaDelMontajista({ brief_texto: b?.brief?.texto ?? '', red: b?.brief?.red ?? '', formato: b?.brief?.formato ?? 'reel', segundos: rangoGuardado(e), material: materialDelEncargo(e), contrato: CONTRATOS_EN_TEXTO[esquema] ?? '', ...(typeof guion === 'string' && guion.trim() ? { guion_texto: guion } : {}), ...(pl && guiaDeCorteEncendida(pl) ? { guia_de_corte: true } : {}), ...(reglasDelEditorEncendidas(pl) ? { reglas: { marcas: marcasLegibles, seccion: SECCION_DE_LAS_REGLAS } } : {}),...(previa?.verificada === false && previa.devolucion ? { devolucion: previa.devolucion } : {}), ...(limpieza.medidas.length ? { limpieza } : {}), ...(errorDeFormato ? { errorDeFormato } : {}) })
    return { task, images: [], esquema }
  }
  // 10-dic · E2 · el agente corrige los subtítulos: el borrador del oído, la Locución del guion y las palabras de la marca
  if (paso.clave === PASO_SUBTITULAR) {
    const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
    const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
    const esquema = paso.salida?.esquema ?? ESQUEMA_SUBTITULADO
    const t = tareaDelSubtitulado({ oido: v?.oido ?? { palabras: [], texto_oido: null, inicio_de_voz: null }, locucion: locucionDelVideo(v, g), vocabulario: vocabularioDeLaMarca(baseV(e)?.F), contrato: CONTRATOS_EN_TEXTO[esquema] ?? '', ...(errorDeFormato ? { errorDeFormato } : {}) })
    return { ...t, esquema }
  }
  // 1-ene · fila 29 (CC1) · los dos turnos del director en el documento maestro (solo corren con el documento abierto)
  if (paso.clave === PASO_DIRECTOR_VISION || paso.clave === PASO_DIRECTOR_PLANOS) return pedidoDelDocumento(paso, e, errorDeFormato)
  if (paso.clave !== PASO_MIRAR_VIDEO) return null
  const b = baseV(e)
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const cv = datos(e, 'cuadros_video')
  const cuadros = arr<CuadroDelVideo>(cv?.cuadros)
  // S2-7 · el agente juzga cada clip contra su imagen clave (S2-3) y con lo que midió ffmpeg
  const imagenes_clave = arr<{ n: number; url: string }>(imagenesClaveVigentes(e)?.planos)
  const senales = (cv?.senales ?? null) as SenalesDelVideo | null
  const esquema = paso.salida?.esquema ?? 'mirada_video.v1'
  // 21-dic · M8 (CC5) · los bloques solo si `cuadros_video` los trajo (la llave se leyó allí, con la plantilla)
  const estructura = typeof cv?.bloques_del_guion === 'string' ? cv.bloques_del_guion : null
  const t = tareaDeLaMirada({ cuadros, planos: g?.planos ?? [], segundos: g?.segundos ?? 0, brief_texto: b.brief.texto, red: b.brief.red, formato: b.brief.formato, contrato: CONTRATOS_EN_TEXTO[esquema] ?? '', imagenes_clave, senales, manual_texto: b.F.manual_texto, plan_texto: b.F.plan_texto, escucha_texto: escuchaLegible(escuchaVigente(e)), ...(estructura ? { estructura } : {}), ...(errorDeFormato ? { errorDeFormato } : {}) })
  return { ...t, esquema }
}

/** lo que el agente vio → el artefacto; si NO coincide queda una ficha que bloquea con lo que faltó (la vuelta a la mesa, si la plantilla la tiene, lee `coincide`) */
export function procesarValorV(paso: Paso, v: Record<string, unknown>, e: Estado, pl: Plantilla): { res: ResultadoDePaso } | null {
  // 29-dic · M6 A · la respuesta se guarda TAL CUAL, con la pasada y el lote; la lee (y verifica) `juntar_colocacion`
  const lote = loteDelPaso(paso.clave)
  if (lote !== null) return { res: { costo_usd: 0, artefacto: { respuesta: v, de_tiras: tirasDeLaPasada(e)?.pasada ?? -1, del_video: tirasDeLaPasada(e)?.del_video ?? null, lote } } }
  if (paso.clave === PASO_REVISAR_IMAGENES_CLAVE) return procesarRevisionDeImagenesClave(paso, v, e, pl)
  // 21-dic · M11 (CC5) · lo que respondió el editor, leído (lo exacto lo hace `aplicar_cambio`, que lee `leido`)
  if (paso.clave === PASO_INTERPRETAR_CAMBIO) {
    const s = datos(e, ARTEFACTO_CAMBIO_PEDIDO) as unknown as CambioPedido | undefined
    return { res: { costo_usd: 0, artefacto: { leido: leerCambio(v, s?.tipo ?? 'generado') } } }
  }
  // 21-dic · CC5 · la ronda, solo sobre los clips que se revisaron; lo que queda para una persona BLOQUEA en la bandeja (sin parada nueva, Lenovo 22:05Z resp. 4)
  if (paso.clave === PASO_REVISAR_CADA_CLIP || paso.clave === PASO_REVISAR_LOS_REPETIDOS) {
    const segunda = paso.clave === PASO_REVISAR_LOS_REPETIDOS
    const cc = datos(e, segunda ? PASO_CUADROS_DE_LOS_REPETIDOS : PASO_CUADROS_DE_LOS_CLIPS)
    const r = leerRevisionDeClips(v, arr<ClipParaRevisar>(cc?.clips).map((c) => c.n), segunda ? 1 : 0)
    const fichas = fichasDeLaRevisionDeClips(r).map((x, i) => fichaNueva(`clip-${e.pasos_ejecutados}-${i}`, 'chequeo', 'revision_de_clips', x.gravedad, x.que, x.contra, x.propuesta))
    return { res: { costo_usd: 0, artefacto: { ...r, hay_repetidos: r.volver_a_generar.length > 0, legible: revisionLegible(r), del_video: String(cc?.del_video ?? '') } as unknown as Record<string, unknown>, fichas } }
  }
  // M14 · el dictamen, solo sobre los clips que el director vio; lo lee `unir_dirigido` (si es de estos clips)
  if (paso.clave === PASO_DIRIGIR_PLANOS) {
    const cc = datos(e, PASO_CUADROS_DE_LOS_CLIPS)
    const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
    const ef = efectosDeLosPlanos(g?.planos ?? [])
    const d = leerDirector(v, arr<ClipParaElDirector>(cc?.clips).map((c) => c.n), efectosParaElDirector(ef.propuestos, ef.fichas))
    // los efectos que quedan para componer (menos los que frenó el código y los que el director quitó con motivo); sin efectos, el artefacto de siempre
    const efectos = ef.propuestos.length ? { efectos: efectosQueQuedan(ef.propuestos, ef.fichas, d) } : {}
    return { res: { costo_usd: 0, artefacto: { ...d, ...efectos, legible: dictamenLegible(d, 0), del_video: String(cc?.del_video ?? '') } as unknown as Record<string, unknown> } }
  }
  // 13-dic · S4 · la lista del montajista, leída sin corregir nada; la verifica el paso siguiente (`verificar_cortes`)
  // 23-dic · SPRINT DE CONEXIÓN (a) · con la lista va la elección de la limpieza de voz, leída y verificada (la usa `cortar_y_componer` con `audiosParaElCorte`)
  if (paso.clave === PASO_MONTAR) {
    const limpieza = limpiezaDeLaLista(v.limpieza, tomasDeLaLimpieza(datos(e, ARTEFACTO_LIMPIEZA_DE_VOZ)))
    return { res: { costo_usd: 0, artefacto: { ...leerListaDeCortes(v), ...(limpieza ? { limpieza } : {}), verificada: false } as unknown as Record<string, unknown> } }
  }
  // 10-dic · E2 · la respuesta del agente se guarda TAL CUAL con el video que corrigió; la valida `componer_subtitulos` contra el oído de ESE video
  if (paso.clave === PASO_SUBTITULAR) {
    const vid = datos(e, 'video') as unknown as VideoDelEncargo | undefined
    const s: SubtituladoGuardado = { respuesta: v, del_video: String(vid?.video_url ?? '') }
    return { res: { costo_usd: 0, artefacto: s as unknown as Record<string, unknown> } }
  }
  if (paso.clave !== PASO_MIRAR_VIDEO) return null
  const m = leerMirada(v)
  // 21-dic · M8 (CC5) · los bloques mandan: cada bloque que el agente marcó «no se cumple» bloquea; pedidos y sin respuesta, una sugerencia (nunca en silencio)
  const sePidieronBloques = typeof datos(e, 'cuadros_video')?.bloques_del_guion === 'string'
  const deLosBloques = fichasDeLosBloques(m.por_bloque ?? [], sePidieronBloques).map((x, i) => fichaNueva(`bloque-${e.pasos_ejecutados}-${i}`, 'chequeo', 'mirada', x.gravedad, x.que, x.contra, x.propuesta))
  const detalle = m.faltantes.map((f) => lineaDeLaDevolucion(f).slice(2)).join(' · ') || m.para_la_mesa || 'sin detalle'
  // 11-nov · ADENDA Emilio 16:43 «no se trata de yo mandarlo a corregir»: si no coincide y al paso le queda su vuelta (`vuelve_a` de la plantilla), el video vuelve SOLO
  //   a la mesa con lo que faltó (mecanismo de #1047); sin vuelta, la ficha que bloquea. Nunca un lazo: la vuelta se cuenta al cerrar la mesa y a la segunda sigue de largo
  // 11-nov · CC7 🟡: volver SOLO si además CABE lo que cuesta volver (filmar otro video, mirarlo…); si no, el encargo se cerraría por tope ANTES de la jefatura y el video
  //   ya pagado se perdería: peor que no mirar. Sin espacio sigue a la jefatura con la ficha que bloquea, que dice que no se rehízo por tope
  // 21-dic · M8 (CC5) · un bloque que no se cumple cuenta como «no coincide»: el video vuelve solo a la mesa (si cabe) con el bloque en el aviso; si no cabe, su ficha bloquea
  const bloqueRoto = sePidieronBloques && (m.por_bloque ?? []).some((x) => !x.cumple)
  const queda = (!m.coincide || bloqueRoto) && quedaVueltaDelPaso(paso, e)
  const costo = queda ? costoDeVolver(pl, paso) : 0
  const cabe = queda && cabeLaVuelta(pl, e, costo)
  if (cabe) return { res: { costo_usd: 0, artefacto: { ...m, vuelve_a_la_mesa: true, aviso_a_la_mesa: avisoDeLaMiradaALaMesa(m, escuchaLegible(escuchaVigente(e))) } as unknown as Record<string, unknown>, reemplazar_fichas: { origen: 'chequeo' as const, donde: 'mirada' } } }
  const sinTope = queda ? ` · no se rehízo solo: volver a la mesa y filmar otro video (reserva US$ ${costo.toFixed(2)}) pasa el tope del encargo (US$ ${pl.limites.tope_encargo_usd}; van US$ ${e.gasto_usd.toFixed(2)})` : ''
  const fichas: Ficha[] = m.coincide ? [] : [fichaNueva(`video-no-coincide-${e.pasos_ejecutados}`, 'chequeo', 'mirada', 'bloquea', `el agente que miró el video dice que no cuenta lo que pide el guion: ${detalle}`.slice(0, 700) + sinTope, 'los cuadros del video contra el guion y la fila', m.para_la_mesa || 'rehacer el video con lo que faltó')]
  return { res: { costo_usd: 0, artefacto: { ...m, vuelve_a_la_mesa: false } as unknown as Record<string, unknown>, fichas: [...fichas, ...deLosBloques], reemplazar_fichas: { origen: 'chequeo' as const, donde: 'mirada' } } }
}

/**
 * S2-3 · la revisión de las imágenes clave (decisión de Emilio 16-nov 20:53): AVISA y devuelve a la mesa UNA vez si algo no coincide (y si cabe volver);
 * a la segunda, o sin espacio, sigue de largo con una ficha de SUGERENCIA (no bloquea: el storyboard lo cuida la mesa, no es puerta de nadie).
 */
function procesarRevisionDeImagenesClave(paso: Paso, v: Record<string, unknown>, e: Estado, pl: Plantilla): { res: ResultadoDePaso } {
  // 29-dic · M9 antes · la crítica dura solo cuenta con la plantilla que la pide: apagada, lo que el agente diga de más se descarta y el camino es el de hoy
  const leida = leerRevisionDeImagenesClave(v)
  const conCritica = criticaDuraEncendida(pl.limites as unknown as Record<string, unknown>)
  const rv = conCritica ? leida : { coincide: leida.coincide, por_plano: leida.por_plano, para_la_mesa: leida.para_la_mesa }
  const reemplazar = { origen: 'chequeo' as const, donde: 'revision_imagen_clave' }
  // Lenovo 29-dic 07:15Z (D9): TODA crítica llega al director, como un plano que no coincide: la MISMA vuelta (max 1) y el MISMO tope; el director decide qué toma
  const queda = (!rv.coincide || hayCritica(rv)) && quedaVueltaDelPaso(paso, e)
  const costo = queda ? costoDeVolver(pl, paso) : 0
  if (queda && cabeLaVuelta(pl, e, costo)) return { res: { costo_usd: 0, artefacto: { ...rv, vuelve_a_la_mesa: true, aviso_a_la_mesa: avisoDeLaRevisionALaMesa(rv) } as unknown as Record<string, unknown>, reemplazar_fichas: reemplazar } }
  const detalle = rv.por_plano.filter((p) => !p.coincide).map((p) => `plano ${p.plano}: ${p.correccion || 'no coincide'}`).join(' · ') || rv.para_la_mesa || 'sin detalle'
  const porque = queda ? ' · no volvió a la mesa: rehacer la hoja y sus imágenes no cabe en el tope del encargo' : (e.vueltas?.[paso.clave] ?? 0) > 0 ? ' · ya volvió una vez a la mesa' : ''
  const fichas: Ficha[] = rv.coincide ? [] : [fichaNueva(`imagen-clave-no-coincide-${e.pasos_ejecutados}`, 'chequeo', 'revision_imagen_clave', 'sugerencia', `el agente que revisó las imágenes clave dice que no todas cuentan lo que pide la hoja: ${detalle}`.slice(0, 700) + porque, 'las imágenes clave contra la hoja de planos', rv.para_la_mesa || 'mirar esos planos en el video')]
  // la crítica que no pudo volver a la mesa (ya volvió o no cabe en el tope) viaja como SUGERENCIA a la jefatura: nunca bloquea
  if (rv.critica?.length) {
    const puntos = rv.critica.map((p) => lineaDeLaCritica(p).slice(2)).join(' · ')
    // sin recorte: la jefatura lee la crítica entera; el largo ya lo acota el esquema (12 puntos, 600 caracteres por campo)
    fichas.push(fichaNueva(`imagen-clave-critica-${e.pasos_ejecutados}`, 'chequeo', 'revision_imagen_clave', 'sugerencia', `la crítica dura antes de pagar los clips: ${puntos}` + porque, 'la secuencia de imágenes clave antes de filmar', 'mirar esos puntos en el video'))
  }
  return { res: { costo_usd: 0, artefacto: { ...rv, vuelve_a_la_mesa: false } as unknown as Record<string, unknown>, fichas, reemplazar_fichas: reemplazar } }
}

/** la revisión de las imágenes clave no se pudo LEER: el video sigue (la revisión avisa, no frena) con una ficha de sugerencia */
export function sinLecturaDeRevisarImagenesClaveV(e: Estado, errores: string[]): ResultadoDePaso {
  return {
    costo_usd: 0,
    artefacto: { coincide: true, sin_lectura: true, por_plano: [], para_la_mesa: '', vuelve_a_la_mesa: false },
    reemplazar_fichas: { origen: 'chequeo' as const, donde: 'revision_imagen_clave' },
    fichas: [fichaNueva(`imagen-clave-sin-lectura-${e.pasos_ejecutados}`, 'chequeo', 'revision_imagen_clave', 'sugerencia', `nadie pudo confirmar que las imágenes clave cuentan lo que pide la hoja: la respuesta del agente no se pudo leer (${errores.slice(0, 2).join(' · ')})`, 'formato de la revisión', 'mirar el storyboard antes de aprobar')],
  }
}

/** 17-nov · T7b · `costoDeVolver` vive en `topes-por-duracion` (la misma cuenta para la guarda de las vueltas y para lo requerido al abrir); se re-exporta aquí */
export { costoDeVolver }

export function cabeLaVuelta(pl: Plantilla, e: Estado, costo: number): boolean {
  if (e.gasto_usd + costo > pl.limites.tope_encargo_usd + 1e-9) return false
  const pr = pl.limites.prueba
  if (pr && costo > pr.limite_usd - pr.base_usd - Math.max(0, e.gasto_usd - pr.encargo_base_usd) + 1e-9) return false
  return true
}

/** ¿a este paso le queda vuelta? (su `vuelve_a.max` contra las vueltas ya contadas; sin `vuelve_a`, nunca) */
export function quedaVueltaDelPaso(paso: Paso, e: Estado): boolean {
  const max = Number(paso.vuelve_a?.max ?? 0)
  return max > 0 && (e.vueltas?.[paso.clave] ?? 0) < max
}

/** M14 · el dictamen no se pudo LEER: no se rehace nada a ciegas; los clips se unen como salieron y la mirada de siempre juzga el video unido */
/** 10-dic · E2 · la respuesta del agente que subtitula no se pudo leer (con su reintento): el video se compone con las palabras del oído, con el aviso */
export function sinLecturaDelSubtituladoV(e: Estado, errores: string[]): ResultadoDePaso {
  const vid = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const s: SubtituladoGuardado = { respuesta: null, del_video: String(vid?.video_url ?? ''), sin_lectura: true, motivo: `la respuesta del agente no se pudo leer (${[errores[0], errores[1]].filter(Boolean).join(' · ')})` }
  return { costo_usd: 0, artefacto: s as unknown as Record<string, unknown> }
}

/** 10-dic · 🟡 de CC6 21:01Z · el agente que subtitula volvió sin respuesta (su tope de gasto lo cortó, o el turno dio error): lo mismo que ilegible,
 *  con el motivo real; `componer_subtitulos` rinde con las palabras del oído y el aviso lo dice */
export function sinRespuestaDelSubtituladoV(e: Estado, error: string): ResultadoDePaso {
  const vid = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const porTope = error.startsWith('error_max_budget_usd')
  const motivo = porTope ? 'el agente llegó a su tope de gasto antes de terminar' : `el agente no respondió (${error})`
  const s: SubtituladoGuardado = { respuesta: null, del_video: String(vid?.video_url ?? ''), sin_lectura: true, motivo }
  return { costo_usd: 0, artefacto: s as unknown as Record<string, unknown> }
}

export function sinLecturaDelDirectorV(errores: string[]): ResultadoDePaso {
  return { costo_usd: 0, artefacto: { por_plano: [], rehacer: [], quitar_efecto: [], sin_veredicto: [], para_la_ficha: '', observaciones: '', sin_lectura: true, legible: `El dictamen del director no se pudo leer (${[errores[0], errores[1]].filter(Boolean).join(' · ')}): se unieron los clips como salieron.` } }
}

/** el agente contestó (con su reintento) pero no se pudo LEER: el video sigue SIN juzgar y una ficha que bloquea pide que una persona lo mire */
/** 29-dic · M6 A · el agente que coloca no respondió, o su respuesta no se pudo leer tras el reintento: ese lote queda en la hoja (nunca se cae el encargo por esto) */
export function sinColocacionV(e: Estado, clave: string, motivo: string): ResultadoDePaso {
  return { costo_usd: 0, artefacto: { respuesta: null, sin_respuesta: motivo, de_tiras: tirasDeLaPasada(e)?.pasada ?? -1, del_video: tirasDeLaPasada(e)?.del_video ?? null, lote: loteDelPaso(clave) ?? -1 } }
}

export function sinLecturaDeMirarV(e: Estado, errores: string[]): ResultadoDePaso {
  return {
    costo_usd: 0,
    artefacto: { coincide: true, sin_lectura: true, faltantes: [], por_plano: [], para_la_mesa: '', orden_respetado: null },
    reemplazar_fichas: { origen: 'chequeo' as const, donde: 'mirada' },
    fichas: [fichaNueva(`video-sin-lectura-${e.pasos_ejecutados}`, 'chequeo', 'mirada', 'bloquea', `nadie pudo confirmar que el video cuenta lo que pide el guion: la respuesta del agente que lo miró no se pudo leer (${errores.slice(0, 2).join(' · ')})`, 'formato de la mirada', 'su creador ya tuvo su reintento: queda declarado y la pieza sigue')],
  }
}

// ───────────────────────── el paso `video`: enviar al brazo y esperar
const conEnvio = (e: Estado, envio: EnvioGuardado, art = 'pedido_video'): Estado => {
  const antes = e.artefactos[art]
  if (!antes) return e
  return { ...e, artefactos: { ...e.artefactos, [art]: { ...antes, version: antes.version + 1, datos: { ...antes.datos, envio } } } }
}
export const envioDe = (e: Estado): EnvioGuardado | null => {
  // 17-nov · S2-4 tramo 4 · el borrador de las propuestas guarda su envío aparte; manda el del turno más reciente
  const deVideo = (datos(e, 'pedido_video')?.envio as EnvioGuardado | undefined) ?? null
  const deBorrador = (datos(e, ARTEFACTO_PEDIDO_BORRADOR)?.envio as EnvioGuardado | undefined) ?? null
  if (deBorrador && (!deVideo || deBorrador.n > deVideo.n)) return deBorrador
  return deVideo
}

/**
 * el paso `video` del motor: manda el pedido al brazo. En dry_run el puerto no sale a la red y el paso se registra en el acto con un video simulado; en real se abre un turno `brazo`
 * (sin agente) y el encargo espera: el vigía sondea el estado y `recibirVideo` registra el paso cuando el brazo termina. El tope del paso nunca pasa de lo que le queda al encargo.
 */
export async function enviarVideo(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  if (paso.funcion === FUNCION_BORRADOR_VIDEO) return enviarBorradores(P, enc, pl, paso)
  // M14 · el paso del director que rehace lo marcado y une
  if (paso.clave === PASO_UNIR_DIRIGIDO) return enviarUnirDirigido(P, enc, pl, paso)
  // 10-dic · E2 · el paso que rinde con las palabras que corrigió el agente
  if (paso.clave === PASO_COMPONER_SUBTITULOS) return enviarComponerSubtitulos(P, enc, paso)
  const e = enc.estado_del_motor
  // M11a · la versión rearmada: los clips ya pagados, en el orden del dueño · no se llama al proveedor
  const rea = lineaRearmada(e)
  if (rea) return enviarRearmado(P, enc, paso, e, rea)
  const pv = datos(e, 'pedido_video')
  const ped = pv?.pedido as PedidoDeVideoDeLaOficina | undefined
  if (!ped) return { fallido: 'no hay pedido de video que enviar' }
  if (!P.video) return { fallido: 'el puerto del brazo de video no está configurado' }
  const lim = (pl.limites.video ?? {}) as { tope_por_video_usd?: number }
  const tope = Math.max(0, Math.min(paso.tope_usd, lim.tope_por_video_usd ?? paso.tope_usd, +(pl.limites.tope_encargo_usd - e.gasto_usd).toFixed(4)))
  const n = turnoDe(e)
  const planos = pv?.planos as PedidoDePlano[] | undefined
  // M14 · con el director encendido, el paso `video` deja los clips sueltos (no une): los mira el director y los une `unir_dirigido`
  if (Array.isArray(planos) && planos.length) return enviarPlanos(P, enc, paso, e, planos, tope, n, 'pedido_video', directorEncendido(pl) && paso.clave === 'video' ? { soloClips: true } : {})
  const envio = await P.video.enviar({ pedido: ped, client_id: enc.client_id, encargo_id: enc.id, dry_run: enc.dry_run, tope_usd: tope, workflow_id: `oficina:${enc.familia}`, workflow_execution_id: `${enc.id}:${n}` })
  if (!envio.ok) return { fallido: `el brazo de video no aceptó el pedido: ${envio.error}${envio.descripcion ? ` · lo que dijo el proveedor sobre sus precios: «${envio.descripcion.replace(/\s+/g, ' ').slice(0, 800)}»` : ''}` }
  const ahora = P.ahora().toISOString()
  if (envio.simulado) {
    const v: VideoDelEncargo = { request_id: envio.request_id, status: 'simulado', simulado: true, video_url: `${PREFIJO_DRY}video-${encodeURIComponent(ped.clave)}.mp4`, url_proveedor: null, copia: 'simulada', costo_usd: 0, costo_estimado_usd: envio.costo_estimado_usd, expires_at: null, enviado_en: ahora, terminado_en: ahora }
    return { res: { costo_usd: 0, artefacto: v as unknown as Record<string, unknown> } }
  }
  const e2 = conEnvio(e, { request_id: envio.request_id, status: envio.status, costo_estimado_usd: envio.costo_estimado_usd, costo_lista_usd: envio.costo_lista_usd, descuento_pct: envio.descuento_pct, enviado_en: ahora, n })
  const dispatch_key = `${enc.id}:${n}`
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, estado: 'en_paso',
    turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, estado: 'corriendo', dispatch_key, cost_usd: 0 },
    artefacto: { tipo: 'pedido_video', version: e2.artefactos['pedido_video'].version, contenido: e2.artefactos['pedido_video'].datos, sha256: sha(e2.artefactos['pedido_video'].datos), autor: 'sala' },
  })
  return { esperar: { accion: 'esperar_brazo', turno: { n, paso: paso.clave, tipo: 'brazo', dispatch_key, request_id: envio.request_id }, video: { costo_estimado_usd: envio.costo_estimado_usd, costo_lista_usd: envio.costo_lista_usd ?? null, descuento_pct: envio.descuento_pct ?? 0, plazo_min: MINUTOS_PARA_ESPERAR_AL_BRAZO } } }
}

/**
 * 17-nov · S2-4 tramo 4 · el BORRADOR EN VIDEO de cada propuesta (ver `video/borradores.ts`): el mismo camino B a calidad de borrador, todas las propuestas en UN lote.
 * Fuera de la fase de propuestas (aprobada, o sin propuestas) pasa de largo SIN GASTAR. Una propuesta sin pedido válido no frena a las demás.
 */
async function enviarBorradores(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  const e = enc.estado_del_motor
  const resolucion = resolucionDelBorrador(pl.limites)
  const pasa = (motivo: string) => ({ res: { costo_usd: 0, artefacto: borradoresOmitidos(resolucion, motivo) as unknown as Record<string, unknown> } })
  // 18-nov · R3 · el interruptor va PRIMERO: apagado no filma nada (`borradorActivo`).
  // Sprint 3 · M7 · lo único que hace apagado es COTIZAR GRATIS el final de cada propuesta (dry_run: no envía ni anota el libro) para la tarjeta del dueño
  if (!borradorActivo(pl.limites)) {
    const cot = await cotizacionDelFinal(P, enc, pl)
    return { res: { costo_usd: 0, artefacto: { ...borradoresOmitidos(resolucion, OMITIDO_APAGADO), ...(cot ? { cotizacion_final: cot } : {}) } satisfies BorradoresDeVideo as unknown as Record<string, unknown> } }
  }
  if (!propuestasDe(e)?.propuestas?.length) return pasa('sin_propuestas')
  if (faseDeProduccion(e) !== 'borrador') return pasa('propuesta_aprobada')
  const b = baseV(e)
  const arm = pedidosDeLosBorradores({ e, enc, brief: b.brief, fotos: b.F.fotos, relacion: b.proporcion, resolucion, catalogo: catalogoDelEncargo(b), ...(audioSoloDeLaEscena(pl) ? { musica_propia: true } : {}), ...(pedidoComoElVideoEncendido(pl) ? { pedido_como_el_video: true } : {}), ...(seriePorEtapasEncendida(pl.limites) ? { serie_por_etapas: true } : {}) })
  if (!arm.pedidos.length) return { res: { costo_usd: 0, artefacto: { fase: 'borrador', resolucion, costo_usd: 0, propuestas: arm.ids.map((id) => ({ id, url: null, costo_usd: 0, planos: 0, error: arm.errores.find((x) => x.id === id)?.error ?? 'sin planos' })) } satisfies BorradoresDeVideo as unknown as Record<string, unknown> } }
  if (!P.video) return { fallido: 'el puerto del brazo de video no está configurado' }
  const tope = Math.max(0, Math.min(paso.tope_usd, +(pl.limites.tope_encargo_usd - e.gasto_usd).toFixed(4)))
  const n = turnoDe(e)
  const antes = e.artefactos[ARTEFACTO_PEDIDO_BORRADOR]
  const conPedido: Estado = { ...e, artefactos: { ...e.artefactos, [ARTEFACTO_PEDIDO_BORRADOR]: { version: (antes?.version ?? 0) + 1, version_consumida: antes?.version_consumida ?? 0, datos: { planos: arm.pedidos, resolucion, errores: arm.errores, ids: arm.ids } } } }
  return enviarPlanos(P, enc, paso, conPedido, arm.pedidos, tope, n, ARTEFACTO_PEDIDO_BORRADOR)
}

/**
 * Sprint 3 · M7 · el final de cada propuesta, cotizado gratis a la resolución del video final. null = no hay qué cotizar (encargo en seco, sin propuestas o con la
 * propuesta ya aprobada). Nunca lanza ni frena el encargo (ver `video/cotizacion-final.ts`).
 */
async function cotizacionDelFinal(P: Puertos, enc: Encargo, pl: Plantilla): Promise<CotizacionFinal | null> {
  const e = enc.estado_del_motor
  if (enc.dry_run || !propuestasDe(e)?.propuestas?.length || faseDeProduccion(e) !== 'borrador') return null
  try {
    const b = baseV(e)
    const resolucion = ((pl.limites.video ?? {}) as { resolucion?: string }).resolucion ?? RESOLUCION_APROBADA
    const arm = pedidosDeLosBorradores({ e, enc, brief: b.brief, fotos: b.F.fotos, relacion: b.proporcion, resolucion, catalogo: catalogoDelEncargo(b), fase: 'final' })
    return await cotizarElFinal(P, enc, { ids: arm.ids, pedidos: arm.pedidos, errores: arm.errores, resolucion, tope_usd: topeDeLaCotizacion(pl) })
  } catch {
    return null
  }
}

/** el artefacto del borrador a partir de lo que volvió: una entrada por propuesta, en el orden de la mesa */
function borradoresDe(ids: string[], resolucion: string, hechos: BorradorDeLaPropuesta[], errores: Array<{ id: string; error: string }>, simulado = false): BorradoresDeVideo {
  const propuestas = ids.map((id) => hechos.find((h) => h.id === id) ?? { id, url: null, costo_usd: 0, planos: 0, error: errores.find((x) => x.id === id)?.error ?? 'sin planos' })
  return { fase: 'borrador', resolucion, propuestas, costo_usd: +propuestas.reduce((s, x) => s + x.costo_usd, 0).toFixed(4), ...(simulado ? { simulado: true } : {}) }
}

/** M11a · la línea de la versión rearmada (null = es un encargo de siempre) */
export function lineaRearmada(e: Estado): LineaDeLaPieza | null {
  const l = (datos(e, ARTEFACTO_REARMADO) as { linea?: LineaDeLaPieza } | undefined)?.linea
  return l && Array.isArray(l.clips) && l.clips.length ? l : null
}

/**
 * M11a · «Rearmar»: cada clip va como REUTILIZADO (su copia en nuestro almacén, US$ 0), en el orden y con el corte de la línea; no se encuadra, no se cotiza, no se envía.
 * El turno `brazo` queda corriendo como siempre y el vigía lo une y lo compone en la vuelta siguiente (`sondearPlanos`).
 */
async function enviarRearmado(P: Puertos, enc: Encargo, paso: Paso, e: Estado, linea: LineaDeLaPieza): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  if (linea.clips.some((c) => !c.url)) return { fallido: 'la línea rearmada trae un clip sin dirección guardada: no se puede volver a unir' }
  if (!e.artefactos['pedido_video']) return { fallido: 'la versión rearmada no heredó el pedido de video' }
  const n = turnoDe(e)
  const iso = P.ahora().toISOString()
  const planos: PlanoEnviado[] = linea.clips.map((c) => ({ n: c.n, request_id: `rearmado-p${c.n}`, costo_estimado_usd: 0, segundos: c.cortar_a_s, cortar_a_s: c.cortar_a_s, reutilizado: { video_url: c.url!, costo_pagado_usd: 0 } }))
  const e2 = conEnvio(e, { request_id: planos[0].request_id, status: 'queued', costo_estimado_usd: 0, enviado_en: iso, n, planos })
  const dispatch_key = `${enc.id}:${n}`
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, estado: 'en_paso',
    turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, estado: 'corriendo', dispatch_key, cost_usd: 0 },
    artefacto: { tipo: 'pedido_video', version: e2.artefactos['pedido_video'].version, contenido: e2.artefactos['pedido_video'].datos, sha256: sha(e2.artefactos['pedido_video'].datos), autor: 'sala' },
  })
  return { esperar: { accion: 'esperar_brazo', turno: { n, paso: paso.clave, tipo: 'brazo', dispatch_key, request_id: planos[0].request_id }, video: { costo_estimado_usd: 0, planos: planos.length, rearmado: true, plazo_min: MINUTOS_PARA_ESPERAR_AL_BRAZO } } }
}

/**
 * 10-dic · E2 · `componer_subtitulos`: el paso que unió dejó el borrador del oído (`por_subtitular`) y el agente lo corrigió (`subtitulado`). Aquí se validan sus palabras
 * contra ESE oído (si no cumplen, las del oído con el aviso de por qué) y la composición sigue a rendir: un turno `brazo` sin proveedor (cada clip reutilizado,
 * US$ 0), que el vigía retoma como cualquier composición. Los clips ya se pagaron en el paso que unió: aquí no se cuentan otra vez.
 */
async function enviarComponerSubtitulos(P: Puertos, enc: Encargo, paso: Paso): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  const e = enc.estado_del_motor
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const pend = v?.subtitulado_pendiente
  if (!v?.por_subtitular || !v.oido || !pend) return { fallido: 'no hay video esperando sus subtítulos' }
  // 13-dic · Sprint 4 · el material grabado no tiene pedido de video: su relación viene en el propio `video`
  if (!e.artefactos['pedido_video'] && !v.relacion) return { fallido: 'el encargo no tiene el pedido de video' }
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const ped = datos(e, 'pedido_video')?.pedido as PedidoDeVideoDeLaOficina | undefined
  const s = (datos(e, ARTEFACTO_SUBTITULADO) as unknown as SubtituladoGuardado | undefined) ?? null
  const r = palabrasParaComponer(v.oido, s, String(v.video_url ?? ''), { locucion: locucionDelVideo(v, g), vocabulario: vocabularioDeLaMarca(baseV(e)?.F) })
  const ahora = P.ahora()
  const c0 = componerConPalabras(pend, r.palabras, r.avisos, { energia: g?.subtitulos?.energia ?? null, relacion: ped?.relacion ?? v.relacion ?? '9:16' }, ahora)
  // 13-dic · Sprint 4 · subtítulos que no tapen caras: solo si el video trae dónde se ven (el grabado, por la descripción de cada clip)
  // 16-dic · y que no tapen el gancho: el texto en pantalla ocupa `abajo` mientras se ve
  const c = v.caras?.length && c0.subtitulos ? { ...c0, subtitulos: ponerZonas(c0.subtitulos, v.caras, pend.editado?.textos ?? []) } : c0
  const porPlano = new Map((pend.unido.planos ?? []).map((x) => [x.n, x.video_url]))
  const planos: PlanoEnviado[] = c.clips.map((x) => ({ n: x.n, request_id: `componer-p${x.n}`, costo_estimado_usd: 0, segundos: x.cortar_a_s, cortar_a_s: x.cortar_a_s, reutilizado: { video_url: porPlano.get(x.n) ?? pend.unido.video_url, costo_pagado_usd: 0 } }))
  if (!planos.length) return { fallido: 'el video esperando sus subtítulos no trae sus clips' }
  const n = turnoDe(e)
  // 13-dic · Sprint 4 · el material grabado no tiene pedido de video: el envío (lo que sondea el vigía) va en uno mínimo, sin `pedido`
  const e1: Estado = e.artefactos['pedido_video'] ? e : { ...e, artefactos: { ...e.artefactos, pedido_video: { version: 0, version_consumida: 0, datos: { grabado: true } } } }
  const e2 = conEnvio(e1, { request_id: planos[0].request_id, status: 'componiendo', costo_estimado_usd: 0, enviado_en: ahora.toISOString(), n, planos, composicion: c })
  const dispatch_key = `${enc.id}:${n}`
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, estado: 'en_paso',
    turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, estado: 'corriendo', dispatch_key, cost_usd: 0 },
    artefacto: { tipo: 'pedido_video', version: e2.artefactos['pedido_video'].version, contenido: e2.artefactos['pedido_video'].datos, sha256: sha(e2.artefactos['pedido_video'].datos), autor: 'sala' },
  })
  return { esperar: { accion: 'esperar_brazo', turno: { n, paso: paso.clave, tipo: 'brazo', dispatch_key, request_id: planos[0].request_id }, video: { costo_estimado_usd: 0, planos: planos.length, subtitulos: r.ok ? 'del_agente' : 'del_oido', plazo_min: MINUTOS_PARA_ESPERAR_AL_BRAZO } } }
}

/** 13-dic · Sprint 4 · la Locución con que E2 corrige: la del grabado (lo que dice cada corte, en el `video`) o, si no, la del guion */
export function locucionDelVideo(v: Pick<VideoDelEncargo, 'locucion'> | undefined, g: Pick<GuionDeLaMesa, 'planos'> | undefined): string | null {
  return v && v.locucion !== undefined ? v.locucion : locucionDeLaPieza(g?.planos)
}

/** 29-dic · (CC3) la escucha, solo si es de ESTE video (la de una pasada anterior, después de volver, no vale) */
export function escuchaVigente(e: Estado): EscuchaDelVideo | null {
  const a = datos(e, ARTEFACTO_DE_LA_ESCUCHA)
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  return a && v?.video_url && a.del_video === v.video_url ? escuchaDelArtefacto(a) : null
}

/** M14 · el dictamen del director, solo si es de ESTOS clips (el de una pasada anterior, después de volver a la mesa, no vale) */
/** 21-dic · CC5 · la primera ronda de la revisión de cada clip, si es de ESTOS clips sueltos (como el dictamen del director) */
export function revisionVigente(e: Estado): RondaDeRevision | null {
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const r = datos(e, ARTEFACTO_REVISION_DE_CLIPS) as unknown as (RondaDeRevision & { del_video?: string }) | undefined
  return v?.request_id && r && r.del_video === v.request_id && Array.isArray(r.por_clip) ? r : null
}

export function dictamenVigente(e: Estado): DictamenDelDirector | null {
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const d = datos(e, ARTEFACTO_DEL_DIRECTOR) as unknown as (DictamenDelDirector & { del_video?: string }) | undefined
  return v?.request_id && d && d.del_video === v.request_id && Array.isArray(d.por_plano) ? d : null
}

/**
 * M14 · `unir_dirigido`: los clips que el director aprobó entran como YA HECHOS (su dirección, US$ 0); solo los marcados «rehacer» (con motivo, 1 vez) se vuelven a
 * pedir, con la nota del director al final de su texto. Luego el vigía une todo como siempre. Si rehacer no cabe en el tope o el proveedor no lo acepta, se une lo que
 * hay (US$ 0) y queda anotado por qué: nunca se pierde lo ya pagado ni se corta a medias.
 */
async function enviarUnirDirigido(P: Puertos, enc: Encargo, pl: Plantilla, paso: Paso): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  const e = enc.estado_del_motor
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const planos = arr<PedidoDePlano>(datos(e, 'pedido_video')?.planos)
  if (!v?.por_unir || !Array.isArray(v.planos) || !v.planos.length) return { fallido: 'no hay clips sueltos que unir' }
  if (!P.video) return { fallido: 'el puerto del brazo de video no está configurado' }
  // 21-dic · CC5 · con la revisión de cada clip, QUÉ clip se repite lo decide la revisión (con su motivo); los efectos siguen siendo del director
  const d = revisionDeCadaClipEncendida(pl) ? dictamenConLaRevision(dictamenVigente(e), revisionVigente(e)) : dictamenVigente(e)
  const tope = Math.max(0, Math.min(paso.tope_usd, +(pl.limites.tope_encargo_usd - e.gasto_usd).toFixed(4)))
  const dir = planosDirigidos(planos, d, 0, tope > 0)
  const hecho = (c: NonNullable<VideoDelEncargo['planos']>[number]): PlanoEnviado => {
    const p = planos.find((x) => x.n === c.n)
    return { n: c.n, request_id: c.request_id, costo_estimado_usd: 0, segundos: p?.segundos ?? 0, cortar_a_s: p?.cortar_a_s ?? 0, reutilizado: { video_url: c.video_url, costo_pagado_usd: 0 } }
  }
  const legible = d ? dictamenLegible(d, 0) : 'El director no dejó dictamen para estos clips: se unieron como salieron.'
  const n = turnoDe(e)
  // 31-dic · fila 4 (Lenovo 05:34Z) · los avisos de continuidad de la primera vuelta (el respaldo del último cuadro) pasan al envío de la unión
  const avisosPrevios = envioDe(e)?.avisos_de_continuidad ?? []
  const r = await enviarPlanos(P, enc, paso, e, dir.planos.filter((p) => dir.rehechos.includes(p.n)), tope, n, 'pedido_video', { yaHechos: v.planos.filter((c) => !dir.rehechos.includes(c.n)).map(hecho), director: { rehechos: dir.rehechos, sin_rehacer: dir.sin_rehacer, legible }, avisosPrevios })
  if (!r.fallido || !dir.rehechos.length) return r
  const sin_rehacer = [...dir.sin_rehacer, ...dir.rehechos.map((x) => ({ n: x, porque: `no se pudo pedir de nuevo: ${r.fallido}` }))]
  return enviarPlanos(P, enc, paso, e, [], tope, n, 'pedido_video', { yaHechos: v.planos.map(hecho), director: { rehechos: [], sin_rehacer, legible }, avisosPrevios })
}

/**
 * M14 · los cuadros de CADA clip suelto (inicio, medio y final de 0 a lo que dura), para el director. Sin cuadros no hay director: se une igual (el paso `unir_dirigido`
 * no depende de él) y la mirada de siempre juzga el video unido. En ensayo no corre. US$ 0
 */
async function cuadrosDeLosClips(P: Puertos, enc: Encargo, pl?: Plantilla, /** 21-dic · CC5 · solo estos clips (la segunda ronda de la revisión) */ solo?: number[]): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const planos = arr<PedidoDePlano>(datos(e, 'pedido_video')?.planos)
  const sinNada = (causa: string): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { clips: [], hay_cuadros: false, causa } } })
  // 21-dic · CC5 · en la segunda ronda, que no haya cuadros de un clip repetido no pasa en silencio: ese clip queda sin la segunda mirada, con su aviso
  const sin = (causa: string): SalidaCodigoV => (solo?.length ? { res: { ...sinNada(causa).res, fichas: [fichaNueva(`repetidos-sin-cuadros-${e.pasos_ejecutados}`, 'chequeo', 'revision_de_clips', 'sugerencia', `no se pudo revisar otra vez ${solo.length > 1 ? 'los clips' : 'el clip'} ${solo.join(', ')} después de volver a generar${solo.length > 1 ? 'los' : 'lo'}: ${causa}`, 'el clip vuelto a generar', 'mirar ese clip en el video antes de aprobar')] } } : sinNada(causa))
  if (enc.dry_run || v?.simulado) return { res: { costo_usd: 0, artefacto: { clips: [], hay_cuadros: false, simulado: true } } }
  if (solo && (!Array.isArray(v?.planos) || !solo.length)) return sin('no se volvió a generar ningún clip')
  if (!solo && (!v?.por_unir || !Array.isArray(v.planos) || !v.planos.length)) return sin('no hay clips sueltos')
  if (!v || !Array.isArray(v.planos)) return sin('no hay clips')
  if (!P.sacarCuadros) return sin('el sacador de cuadros no está conectado en este entorno')
  const laminas = arr<{ n: number; url: string }>(imagenesClaveVigentes(e)?.planos)
  // 21-dic · CC5 · revisión de cada clip (parte 1) · con la llave encendida, las medidas de M9 de cada clip se guardan (antes se tiraban); apagada, nada cambia
  const conMedidas = revisionDeCadaClipEncendida(pl)
  const clips: ClipParaElDirector[] = []
  for (const c of v.planos) {
    if (solo && !solo.includes(c.n)) continue
    const dura = planos.find((p) => p.n === c.n)?.segundos ?? 0
    const bytes = dura > 0 ? await P.descargar(c.video_url) : null
    if (!bytes) continue
    const s = await P.sacarCuadros(bytes, [{ n: c.n, desde: 0, hasta: dura } as unknown as Plano])
    if (!s.cuadros.length) continue
    const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/clip-${c.n}-${e.pasos_ejecutados}`, s.cuadros.map((x) => ({ nombre: nombreDelCuadro(x), bytes: x.bytes, tipo: 'image/jpeg' })))
    if (!gu.ok) continue
    const inst = instantesDelClip(c.n, dura)
    const cuadros = s.cuadros.map((x, i) => ({ parte: x.parte ?? inst[i]?.parte ?? 'medio', segundo: x.segundo, url: gu.urls[nombreDelCuadro(x)] })).filter((x) => !!x.url)
    if (cuadros.length) clips.push({ n: c.n, cuadros, lamina: laminas.find((l) => l.n === c.n)?.url ?? null, ...(conMedidas ? { medidas: s.senales?.medidas ?? null } : {}) })
  }
  if (!clips.length) return sin('no salió ningún cuadro de ningún clip')
  return { res: { costo_usd: 0, artefacto: { clips, hay_cuadros: true, del_video: v.request_id, ...(clips.length < v.planos.length ? { clips_sin_cuadros: v.planos.filter((c) => !clips.some((x) => x.n === c.n)).map((c) => c.n) } : {}) } } }
}

/** 11-nov · camino B · encuadra, cotiza la suma, envía cada plano y deja el turno `brazo` esperando a TODOS (en seco: todo simulado, sin red) */
async function enviarPlanos(P: Puertos, enc: Encargo, paso: Paso, e: Estado, planos: PedidoDePlano[], tope: number, n: number, art = 'pedido_video', /** M14 */ o: { soloClips?: boolean; yaHechos?: PlanoEnviado[]; director?: LoQueHizoElDirector; /** 31-dic · fila 4 (Lenovo 05:34Z) · los avisos de continuidad del envío anterior (la unión dirigida arma un envío nuevo y los perdía) */ avisosPrevios?: string[] } = {}): Promise<{ fallido?: string; esperar?: Record<string, unknown>; res?: ResultadoDePaso }> {
  const ahora = P.ahora()
  // 17-nov · S2-4 tramo 3 · lo pagado se reutiliza: solo lo que falta se encuadra, se cotiza (la SUMA de lo que falta contra el tope) y se envía
  // 22-dic · M10 (c) · el plano que continúa NO se busca entre los pagados: su clip sale del último cuadro real del anterior, que todavía no existe
  const siguen = planos.filter((p) => p.continua_de !== undefined)
  const sp = await separarPagados(P, enc, siguen.length ? planos.filter((p) => p.continua_de === undefined) : planos)
  const reutilizados = sp.reutilizados
  const faltan = siguen.length ? [...sp.faltan, ...siguen].sort((a, b) => a.n - b.n) : sp.faltan
  // en seco no hay cadena (nada real que esperar): todo sale junto, como hoy
  const retener = siguen.length && !enc.dry_run ? esperaEnLaCadena : undefined
  const avisosDeLaCadena = retener ? siguen.filter((p) => !esperaEnLaCadena(p)).map(avisoDeNoEspera) : []
  // 31-dic · fila 4 · el envío nuevo conserva los avisos del anterior (p. ej. «el 3 salió con su cuadro de siempre») y suma los suyos, sin repetir: el video final los lee de aquí
  const avisos = [...new Set([...(o.avisosPrevios ?? []), ...avisosDeLaCadena])]
  let conEncuadre: PedidoDePlano[] = []
  // M14 · los clips que el director aprobó entran como ya hechos (su dirección, US$ 0): no dependen de hallarlos por su huella
  const juntos = (xs: PlanoEnviado[]) => [...(o.yaHechos ?? []), ...reutilizados, ...xs].sort((a, b) => a.n - b.n)
  const marcas = { ...(o.soloClips ? { solo_clips: true as const } : {}), ...(o.director ? { director: o.director } : {}) }
  let env: Awaited<ReturnType<typeof cotizarYEnviar>>
  if (!faltan.length && o.yaHechos?.length) env = { ok: true, enviados: [], simulado: enc.dry_run, costo_estimado_usd: 0 }
  else {
    const en = await encuadrarFotos(P, enc, faltan, ahora.getTime())
    if (!en.ok) return { fallido: en.motivo }
    conEncuadre = en.planos
    env = await cotizarYEnviar(P, enc, en.planos, tope, n, retener)
  }
  if (!env.ok && !env.enviados?.length) return { fallido: env.motivo }
  const iso = ahora.toISOString()
  if (!env.ok) {
    const enviados = juntos(env.enviados!)
    const e2 = conEnvio(e, { request_id: enviados[0].request_id, status: 'queued', costo_estimado_usd: +enviados.reduce((s, x) => s + x.costo_estimado_usd, 0).toFixed(4), enviado_en: iso, n, planos: enviados, lote_incompleto: env.motivo, ...marcas, ...(avisos.length ? { avisos_de_continuidad: avisos } : {}) }, art)
    const dispatch_key = `${enc.id}:${n}`
    await P.almacen.guardar({
      encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, estado: 'en_paso',
      turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, estado: 'corriendo', dispatch_key, cost_usd: 0 },
      artefacto: { tipo: art, version: e2.artefactos[art].version, contenido: e2.artefactos[art].datos, sha256: sha(e2.artefactos[art].datos), autor: 'sala' },
    })
    return { esperar: { accion: 'esperar_brazo', lote_incompleto: true, turno: { n, paso: paso.clave, tipo: 'brazo', dispatch_key, request_id: enviados[0].request_id }, video: { planos: enviados.length, plazo_min: MINUTOS_PARA_ESPERAR_AL_BRAZO } } }
  }
  if (env.simulado && art === ARTEFACTO_PEDIDO_BORRADOR) {
    const d = e.artefactos[art].datos as { ids: string[]; resolucion: string; errores: Array<{ id: string; error: string }> }
    const hechos = d.ids.filter((id) => env.enviados.some((x) => x.propuesta === id)).map((id) => ({ id, url: `${PREFIJO_DRY}borrador-${id}.mp4`, costo_usd: 0, planos: env.enviados.filter((x) => x.propuesta === id).length }))
    return { res: { costo_usd: 0, artefacto: borradoresDe(d.ids, d.resolucion, hechos, d.errores, true) as unknown as Record<string, unknown> } }
  }
  if (env.simulado) {
    const clips = o.yaHechos?.length ? juntos(env.enviados) : env.enviados
    const v: VideoDelEncargo = { request_id: clips[0].request_id, status: 'simulado', simulado: true, video_url: `${PREFIJO_DRY}video-unido.mp4`, url_proveedor: null, copia: 'simulada', costo_usd: 0, costo_estimado_usd: 0, expires_at: null, enviado_en: iso, terminado_en: iso, planos: clips.map((x) => ({ n: x.n, request_id: x.request_id, costo_usd: 0, video_url: x.reutilizado?.video_url ?? `${PREFIJO_DRY}plano-${x.n}.mp4` })), ...(o.soloClips ? { video_url: null, por_unir: true as const } : {}), ...(o.director ? { director: o.director } : {}) }
    return { res: { costo_usd: 0, artefacto: v as unknown as Record<string, unknown> } }
  }
  const todos = juntos(env.enviados)
  // 22-dic · M10 (c) · lo que espera en la cadena queda en el envío con su cotización, el tope y cuántos eslabones tiene la cadena más larga
  const cadena = env.retenidos?.length ? { en_cadena: env.retenidos, tope_usd: tope, eslabones: eslabonesDeLaCadena(conEncuadre.filter((p) => env.retenidos!.some((x) => x.pedido.n === p.n))) } : {}
  const e2 = conEnvio(e, { request_id: todos[0].request_id, status: 'queued', costo_estimado_usd: env.costo_estimado_usd, enviado_en: iso, n, planos: todos, ...marcas, ...cadena, ...(avisos.length ? { avisos_de_continuidad: avisos } : {}) }, art)
  const dispatch_key = `${enc.id}:${n}`
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, estado: 'en_paso',
    turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, estado: 'corriendo', dispatch_key, cost_usd: 0 },
    artefacto: { tipo: art, version: e2.artefactos[art].version, contenido: e2.artefactos[art].datos, sha256: sha(e2.artefactos[art].datos), autor: 'sala' },
  })
  return { esperar: { accion: 'esperar_brazo', turno: { n, paso: paso.clave, tipo: 'brazo', dispatch_key, request_id: todos[0].request_id }, video: { costo_estimado_usd: env.costo_estimado_usd, planos: todos.length, ...(reutilizados.length ? { reutilizados: reutilizados.map((x) => x.n) } : {}), ...(env.retenidos?.length ? { esperan_al_anterior: env.retenidos.map((x) => x.pedido.n) } : {}), plazo_min: plazoDeLaCadena(MINUTOS_PARA_ESPERAR_AL_BRAZO, 'eslabones' in cadena ? (cadena.eslabones ?? 0) : 0) } } }
}

/** lo que el video gasta en el libro de la oficina · camino B: un gasto por clip (cada uno tiene su fila en el libro central); camino A: uno solo. Puro */
export function gastosDelVideo(res: Extract<ResultadoDelBrazo, { ok: true }>, request_id: string): NonNullable<Cambios['gastos']> {
  if (res.planos) return res.planos.filter((p) => p.costo_usd > 0).map((p) => ({ concepto: 'video' as const, ref_tabla: 'agent_invocations', ref_id: sessionIdDeVideo(p.request_id), cost_usd: p.costo_usd, base: 'usage' as const }))
  const costo = Math.max(0, Number(res.costo_usd) || 0)
  return costo > 0 ? [{ concepto: 'video', ref_tabla: 'agent_invocations', ref_id: request_id ? sessionIdDeVideo(request_id) : null, cost_usd: costo, base: 'usage' }] : []
}

/** lo que el brazo entregó (o no): lo trae el vigía tras sondear, o una prueba */
export type ResultadoDelBrazo =
  | { ok: true; status: 'completed'; video_url: string; url_proveedor: string | null; costo_usd: number; expires_at: string | null; copia: 'bucket' | 'solo_proveedor'; aviso: string | null; /** camino B · los clips unidos (cada uno es un gasto en el libro) */ planos?: Array<{ n: number; request_id: string; costo_usd: number; video_url: string }>; /** 18-nov · T5 tramo 3 */ compuesto?: InfoDelCompuesto; /** 21-dic · M6 */ medida_del_sonido?: MedidaDelSonido; /** M14 · los clips sueltos, sin unir (el director los mira antes) */ por_unir?: true; /** 10-dic · E2 · el borrador del oído para el agente */ por_subtitular?: true; oido?: OidoDeLaPieza; subtitulado_pendiente?: ComposicionGuardada }
  | { ok: false; status: string; error: string; /** 17-nov · §2 de CC7 · camino B: lo que el proveedor YA cobró aunque el video falle */ cobrado?: ClipCobrado[] }

/** 17-nov · S2-4 tramo 4 · lo que vuelve del lote de borradores: uno por propuesta + los clips que se cobraron (un gasto por clip) */
export interface ResultadoDeLosBorradores { ok: true; status: 'borradores'; borradores: BorradorDeLaPropuesta[]; planos: Array<{ n: number; request_id: string; costo_usd: number; video_url: string }>; costo_usd: number }

/** el brazo terminó: se registra el paso `video` (artefacto + gasto en el libro de la oficina) y el encargo sigue; si falló, cierra FALLIDO visible. IDEMPOTENTE: una entrega repetida solo avanza */
export async function recibirVideo(P: Puertos, encargoId: string, n: number, res: ResultadoDelBrazo | ResultadoDeLosBorradores): Promise<Respuesta> {
  const enc = await P.almacen.leerEncargo(encargoId)
  if (!enc) return r(404, { error: 'encargo_inexistente' })
  const pl = await plantillaDe(P, enc)
  const abierto = await P.almacen.turnoAbierto(enc.id)
  if (!abierto || abierto.n !== n || abierto.tipo !== 'brazo') {
    if (n < turnoDe(enc.estado_del_motor)) return avanzar(P, enc.id)
    return r(409, { error: 'turno_no_esperado', esperado: abierto?.n ?? null, recibido: n })
  }
  const e = enc.estado_del_motor
  const sig = siguientePaso(e, pl)
  if (sig.accion !== 'ejecutar' || (sig.paso.funcion !== 'video' && sig.paso.funcion !== FUNCION_BORRADOR_VIDEO)) return r(409, { error: 'sin_paso_pendiente' })
  if (res.ok && res.status === 'borradores') return recibirBorradores(P, enc, pl, sig.indice, sig.paso, sig.vuelta, n, abierto, res)
  if (sig.paso.funcion === FUNCION_BORRADOR_VIDEO && res.ok) return r(409, { error: 'resultado_no_es_de_borradores' })
  const envio = envioDe(e)
  const request_id = envio?.request_id ?? ''
  const turnoBase = { n, paso: sig.paso.clave, tipo: 'brazo', agente: null, dispatch_key: abierto.dispatch_key, workflow_execution_id: abierto.workflow_execution_id ?? null }
  const ahora = P.ahora().toISOString()
  if (!res.ok) {
    // 17-nov · §2 de CC7 · lo que el proveedor YA cobró no se pierde: va al gasto del encargo (tope de campaña, fallidos «que gastaron») y al libro, un gasto por clip
    const cobrado = (res.cobrado ?? []).filter((c) => c.costo_usd > 0)
    const suma = +cobrado.reduce((s, c) => s + c.costo_usd, 0).toFixed(4)
    const e2: Estado = suma ? { ...e, gasto_usd: +(e.gasto_usd + suma).toFixed(4) } : e
    const gastos = cobrado.map((c) => ({ concepto: 'video' as const, ref_tabla: 'agent_invocations', ref_id: sessionIdDeVideo(c.request_id), cost_usd: c.costo_usd, base: 'usage' as const }))
    await P.almacen.guardar({ encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd, turno: { ...turnoBase, estado: 'fallo', cost_usd: suma, error: `${res.status}: ${res.error}`.slice(0, 300) }, ...(gastos.length ? { gastos } : {}) })
    return fallar(P, { ...enc, estado_del_motor: e2, gasto_usd: e2.gasto_usd }, `el brazo de video no entregó (${res.status}): ${res.error}${textoDeLoCobrado(cobrado)}`)
  }
  const costo = Math.max(0, Number(res.costo_usd) || 0)
  const v: VideoDelEncargo = { request_id, status: 'completed', simulado: false, video_url: res.por_unir ? null : res.video_url, url_proveedor: res.url_proveedor, copia: res.copia, costo_usd: costo, costo_estimado_usd: envio?.costo_estimado_usd ?? 0, expires_at: res.expires_at, enviado_en: envio?.enviado_en ?? ahora, terminado_en: ahora, aviso: res.aviso, ...(res.planos ? { planos: res.planos } : {}), ...(res.compuesto ? { compuesto: res.compuesto } : {}), ...(res.medida_del_sonido ? { medida_del_sonido: res.medida_del_sonido } : {}), ...(res.por_unir ? { por_unir: true as const } : {}), ...(res.por_subtitular ? { por_subtitular: true as const, oido: res.oido, subtitulado_pendiente: res.subtitulado_pendiente } : {}), ...(envio?.director ? { director: envio.director } : {}) }
  const nuevo = registrarPaso(e, pl, sig.indice, { costo_usd: costo, artefacto: v as unknown as Record<string, unknown>, ...(sig.vuelta ? { vuelta: sig.vuelta } : {}) })
  const gastos = gastosDelVideo(res, request_id)
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: nuevo, gasto_usd: nuevo.gasto_usd, estado: 'en_paso', fichas: nuevo.fichas,
    turno: { ...turnoBase, estado: 'hecho', cost_usd: costo },
    artefacto: { tipo: sig.paso.salida_artefacto, version: nuevo.artefactos[sig.paso.salida_artefacto].version, contenido: v as unknown as Record<string, unknown>, sha256: sha(v), autor: 'brazo-video' },
    ...(gastos.length ? { gastos } : {}),
  })
  return avanzar(P, enc.id)
}

/** la lectura del brazo → lo que `recibirVideo` entiende; null = todavía no terminó */
export function leerEstadoDelBrazo(st: EstadoDelBrazo, inicio: string, ahora: Date, plazoMin = MINUTOS_PARA_ESPERAR_AL_BRAZO): ResultadoDelBrazo | null {
  const vencido = new Date(inicio).getTime() < ahora.getTime() - plazoMin * 60_000
  if (!st.ok) return vencido ? { ok: false, status: 'sin_estado', error: `el brazo no contestó el estado en ${plazoMin} min (${st.error})` } : null
  if (st.simulado) return { ok: true, status: 'completed', video_url: `${PREFIJO_DRY}video-simulado.mp4`, url_proveedor: null, costo_usd: 0, expires_at: null, copia: 'bucket', aviso: 'simulado' }
  if (!st.terminal) return vencido ? { ok: false, status: 'sin_vuelta', error: `el brazo no terminó en ${plazoMin} min (último estado: ${st.status})` } : null
  if ('video_url' in st) return { ok: true, status: 'completed', video_url: st.video_url, url_proveedor: st.url_proveedor, costo_usd: st.costo_usd, expires_at: st.expires_at, copia: st.copia, aviso: st.aviso }
  return { ok: false, status: st.status, error: ('error' in st ? st.error : null) ?? 'el proveedor no entregó el video' }
}

/** EL VIGÍA sondea los turnos `brazo` abiertos (`oficina_turnos` corriendo): los que terminaron se registran y el encargo sigue; los que pasaron el plazo cierran fallidos */
/** 11-nov · #21 · `techoMin` = el plazo medido del brazo (nunca menos que los 45 min de hoy; `Infinity` = no se pudo medir: esta vuelta nada vence) */
export async function sondearVideos(P: Puertos, turnos: Array<{ encargo_id: string; n: number; paso: string; inicio: string }>, ahora: Date, techoMin: number = MINUTOS_PARA_ESPERAR_AL_BRAZO): Promise<{ reanudar: string[]; fallidos: string[]; cierres: Array<{ encargo_id: string; resultado_para_la_sala: string; sala_ref: Record<string, unknown> | null; client_id: string; brief_id: string }> }> {
  const reanudar: string[] = [], fallidos: string[] = []
  const cierres: Array<{ encargo_id: string; resultado_para_la_sala: string; sala_ref: Record<string, unknown> | null; client_id: string; brief_id: string }> = []
  for (const t of turnos) {
    const enc = await P.almacen.leerEncargo(t.encargo_id)
    if (!enc || ['cerrado', 'cerrado_por_tope', 'fallido', 'aprobada', 'cotizado'].includes(enc.estado)) continue
    const envio = envioDe(enc.estado_del_motor)
    let res: ResultadoDelBrazo | ResultadoDeLosBorradores | null
    if (!envio?.request_id) res = { ok: false, status: 'sin_request_id', error: 'el turno del brazo no tiene pedido registrado' }
    else if (!P.video) res = { ok: false, status: 'sin_puerto', error: 'el puerto del brazo de video no está configurado' }
    else if (envio.planos?.length) res = await sondearPlanos(P, enc, envio.planos, t.inicio, ahora)
    else res = leerEstadoDelBrazo(await P.video.estado(envio.request_id), t.inicio, ahora, Math.max(techoMin, MINUTOS_PARA_ESPERAR_AL_BRAZO))
    if (!res) continue
    const out = await recibirVideo(P, enc.id, t.n, res)
    if (res.ok) { reanudar.push(enc.id); continue }
    fallidos.push(enc.id)
    cierres.push({ encargo_id: enc.id, resultado_para_la_sala: txt(out.cuerpo.resultado_para_la_sala) || 'fallido', sala_ref: enc.sala_ref, client_id: enc.client_id, brief_id: enc.brief_id })
  }
  return { reanudar, fallidos, cierres }
}

/**
 * 10-dic · M6d · el aviso del sonido para el unido: la mezcla que no se pudo hacer (o que falló al unir), más los efectos sueltos que no entraron · null = nada que decir
 */
export function avisoDelSonido(son: { aviso?: string; avisos: string[] }, falloAlUnir?: string): string | null {
  const partes = [falloAlUnir ?? son.aviso]
  if (son.avisos.length) partes.push(`${son.avisos.length} efecto(s) de la hoja no entraron: ${son.avisos.join(' · ')}`)
  const t = partes.filter(Boolean).join(' · ')
  return t || null
}

/**
 * 22-dic · Sprint 3 · M10 (c) · UNA vuelta de la cadena: cada plano que espera mira el clip de su plano anterior. Si ya volvió, se le saca su último cuadro real,
 * se guarda y abre el clip del plano (o el respaldo, con su aviso) y el clip SE ENVÍA con la parte del tope que tenía reservada. Si el anterior falló, el plano
 * no se envía (nada se cobra por él) y se avisa. Lo que cambió se guarda en el envío; `cambio` = esta vuelta envió o soltó algo (el sondeo vuelve en la próxima).
 */
async function seguirLaCadena(P: Puertos, enc: Encargo, envio: EnvioGuardado, enviados: PlanoEnviado[], estados: EstadoDelBrazo[], ahora: Date): Promise<{ cambio: boolean; quedan: number[] }> {
  const v = P.video!
  const nuevos: PlanoEnviado[] = [...enviados]
  let cadena = [...(envio.en_cadena ?? [])].sort((a, b) => a.pedido.n - b.pedido.n)
  const avisos = [...(envio.avisos_de_continuidad ?? [])]
  const abandonados: number[] = []
  let lote_incompleto: string | undefined
  let cambio = false
  for (const it of [...cadena]) {
    const de = it.pedido.continua_de!
    const i = nuevos.findIndex((x) => x.n === de)
    const anterior = clipAnteriorDe(i >= 0 ? nuevos[i] : undefined, i >= 0 && i < estados.length ? estados[i] : undefined, cadena.some((x) => x.pedido.n === de))
    const que = queHacerConElEslabon(anterior)
    if (que === 'esperar') continue
    cadena = cadena.filter((x) => x !== it)
    cambio = true
    if (que === 'abandonar' || anterior?.estado !== 'listo') { abandonados.push(it.pedido.n); continue }
    const primero = await primerCuadroDelEslabon(P, enc, it.pedido, anterior.video_url, anterior.hasta_s, ahora)
    if ('aviso' in primero) avisos.push(primero.aviso)
    const pedido = primero.fuente === 'el_de_siempre' ? it.pedido : conPrimerCuadro(it.pedido, primero.url, primero.fuente === 'ultimo_cuadro_real' ? 'ultimo_cuadro_del_anterior' : 'imagen_clave')
    // su parte del tope: lo que queda sin lo ya enviado ni lo que sigue reservado para los demás eslabones
    const queda = +((envio.tope_usd ?? 0) - nuevos.reduce((s, x) => s + x.costo_estimado_usd, 0) - cadena.reduce((s, x) => s + x.costo_estimado_usd, 0)).toFixed(4)
    const e = await v.enviar({ pedido: comoPedidoDelBrazo(pedido), client_id: enc.client_id, encargo_id: enc.id, dry_run: false, tope_usd: queda, workflow_id: 'oficina:video_mesa', workflow_execution_id: `${enc.id}:${envio.n}` })
    if (!e.ok) {
      // como el envío cortado a mitad (§3 de CC7): lo enviado se cobra si termina, el lote no se une, y lo que esperaba ya no sale
      lote_incompleto = `el brazo de video no aceptó el plano ${pedido.n} (continuaba del plano ${de}): ${e.error} · ya se habían enviado los planos ${nuevos.filter((x) => !x.reutilizado).map((x) => x.n).join(', ')}: se cobran si terminan, el encargo espera a que terminen para anotar lo cobrado y el lote incompleto no se une`
      abandonados.push(...cadena.map((x) => x.pedido.n))
      cadena = []
      break
    }
    nuevos.push({ n: pedido.n, request_id: e.request_id, costo_estimado_usd: e.costo_estimado_usd || it.costo_estimado_usd, segundos: pedido.segundos, cortar_a_s: pedido.cortar_a_s })
  }
  if (!cambio) return { cambio: false, quedan: cadena.map((x) => x.pedido.n) }
  if (abandonados.length && !lote_incompleto) avisos.push(`${abandonados.length === 1 ? 'el plano' : 'los planos'} ${abandonados.join(', ')} no se ${abandonados.length === 1 ? 'envió' : 'enviaron'}: continuaba${abandonados.length === 1 ? '' : 'n'} de un plano que no se generó (no se cobró nada por ${abandonados.length === 1 ? 'él' : 'ellos'})`)
  const { en_cadena: _sinCadena, ...resto } = envio
  void _sinCadena
  const e2 = conEnvio(enc.estado_del_motor, { ...resto, planos: nuevos.sort((a, b) => a.n - b.n), ...(cadena.length ? { en_cadena: cadena } : {}), ...(avisos.length ? { avisos_de_continuidad: avisos } : {}), ...(lote_incompleto ? { lote_incompleto } : {}) })
  await P.almacen.guardar({ encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd })
  return { cambio: true, quedan: cadena.map((x) => x.pedido.n) }
}

/** 22-dic · M10 (c) · el primer cuadro del plano que continúa: el último cuadro REAL del clip anterior (A) o el respaldo (B: la imagen de cierre del anterior, encuadrada; si no, el de siempre) */
export async function primerCuadroDelEslabon(P: Puertos, enc: Encargo, p: PedidoDePlano, url: string, hasta_s: number | null, ahora: Date): Promise<PrimerCuadroDeLaCadena> {
  const de = p.continua_de!
  let causa: string
  if (!P.ultimoCuadro) causa = 'el sacador del último cuadro no está conectado en este entorno'
  else {
    const bytes = await P.descargar(url).catch(() => null)
    if (!bytes) causa = 'no se pudo descargar el clip del plano anterior'
    else {
      const u = await P.ultimoCuadro(bytes, hasta_s)
      if (!u.ok) causa = u.causa
      else {
        const nombre = `p${p.n}-desde-p${de}-${ahora.getTime()}.jpg`
        const g = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/continuidad`, [{ nombre, bytes: u.bytes, tipo: 'image/jpeg' }])
        if (g.ok && g.urls[nombre]) return { fuente: 'ultimo_cuadro_real', url: g.urls[nombre] }
        causa = g.ok ? 'el almacén no devolvió la dirección del cuadro' : `no se pudo guardar el cuadro: ${g.error}`
      }
    }
  }
  const r = respaldoDelEslabon(p.n, de, causa, p.respaldo_de_cierre)
  if (r.fuente !== 'cierre_del_anterior') return r
  // la imagen de cierre se encuadra como cualquier primer cuadro (imagen a video no admite proporción); si no se puede, el de siempre
  const en = await encuadrarFotos(P, enc, [{ ...p, fotos: [r.url] }], ahora.getTime())
  if (en.ok && en.planos[0]?.fotos[0]) return { ...r, url: en.planos[0].fotos[0] }
  return { fuente: 'el_de_siempre', aviso: `${r.aviso}, pero no se pudo encuadrar (${en.ok ? 'sin dirección' : en.motivo}); arrancó de su primer cuadro de siempre` }
}

/** 22-dic · M10 (c) · los avisos de la cadena se suman al aviso del video (nunca en silencio) */
export const conAvisosDeContinuidad = (aviso: string | null, avisos: string[] | undefined): string | null => [aviso, ...(avisos ?? [])].filter(Boolean).join(' · ') || null

/** 11-nov · camino B · lee el estado de cada plano; cuando volvieron TODOS, los une (Railway) y devuelve el video unido; null = todavía no */
export async function sondearPlanos(P: Puertos, enc: Encargo, enviados: PlanoEnviado[], inicio: string, ahora: Date): Promise<ResultadoDelBrazo | ResultadoDeLosBorradores | null> {
  if (enviados.some((p) => p.propuesta)) return sondearBorradores(P, enc, enviados, inicio, ahora)
  // 18-nov · T5 tramo 3 · ya unido y componiéndose: se retoma la fase guardada (los clips no se vuelven a preguntar ni a unir)
  const enCurso = envioDe(enc.estado_del_motor)?.composicion
  if (enCurso) return seguirComponiendo(P, enc, enCurso, ahora)
  const estados: EstadoDelBrazo[] = []
  // el reutilizado no se pregunta al proveedor (ya está en nuestro almacén y ya se pagó en su día)
  for (const p of enviados) estados.push(p.reutilizado ? ({ ok: true, terminal: true, status: 'reutilizado' } as EstadoDelBrazo) : await P.video!.estado(p.request_id))
  // 22-dic · M10 (c) · con cadena, el plazo crece una tanda por eslabón (el plano que continúa solo sale cuando volvió el anterior); sin cadena, el de siempre
  const envio0 = envioDe(enc.estado_del_motor)
  const plazo = plazoDeLaCadena(MINUTOS_PARA_ESPERAR_AL_BRAZO, envio0?.eslabones ?? 0)
  const vencido = new Date(inicio).getTime() < ahora.getTime() - plazo * 60_000
  if (envio0?.en_cadena?.length && !envio0.lote_incompleto) {
    const c = await seguirLaCadena(P, enc, envio0, enviados, estados, ahora)
    if (c.cambio || !vencido) return null
    // venció con planos que nunca salieron: falla visible, con lo que ya se cobró
    const l0 = leerPlanos(enviados, estados, true, plazo)
    const cobrado = l0.listo ? (l0.ok ? l0.clips.filter((x) => x.costo_usd > 0).map((x) => ({ n: x.n, request_id: x.request_id, costo_usd: x.costo_usd })) : l0.cobrados) : []
    return { ok: false, status: 'sin_vuelta', error: `${c.quedan.length === 1 ? 'el plano' : 'los planos'} ${c.quedan.join(', ')} esperaba${c.quedan.length === 1 ? '' : 'n'} a su plano anterior y no ${c.quedan.length === 1 ? 'salió' : 'salieron'} en ${plazo} min`, cobrado }
  }
  const l = leerPlanos(enviados, estados, vencido, plazo)
  if (!l.listo) return null
  const cobradosDe = (cs: Array<{ n: number; request_id: string; costo_usd: number }>): ClipCobrado[] => cs.filter((c) => c.costo_usd > 0).map((c) => ({ n: c.n, request_id: c.request_id, costo_usd: c.costo_usd }))
  // 17-nov · §2 de CC7 · el envío se cortó a mitad: lote completo o nada · nunca se une, y se anota lo que los enviados cobraron
  const incompleto = envioDe(enc.estado_del_motor)?.lote_incompleto
  if (incompleto) return { ok: false, status: 'lote_incompleto', error: incompleto, cobrado: l.ok ? cobradosDe(l.clips) : l.cobrados }
  if (!l.ok) return { ok: false, status: l.status, error: l.error, cobrado: l.cobrados }
  const ped = datos(enc.estado_del_motor, 'pedido_video')?.pedido as PedidoDeVideoDeLaOficina | undefined
  // M11a · rearmado: el orden es el de la línea del dueño (`leerPlanos` los devuelve por número de plano)
  const rea = lineaRearmada(enc.estado_del_motor)
  if (rea) l.clips = rea.clips.map((c) => l.clips.find((x) => x.n === c.n)!).filter(Boolean)
  // M14 · con el director encendido, el primer envío NO se une: los clips sueltos (ya cobrados) van al director; los une `unir_dirigido`
  if (envioDe(enc.estado_del_motor)?.solo_clips) {
    const vence0 = l.clips.map((c) => c.expires_at).filter((x): x is string => !!x).sort()[0] ?? null
    return { ok: true, status: 'completed', video_url: '', url_proveedor: null, costo_usd: +l.clips.reduce((s, c) => s + c.costo_usd, 0).toFixed(4), expires_at: vence0, copia: 'bucket', aviso: conAvisosDeContinuidad(null, envioDe(enc.estado_del_motor)?.avisos_de_continuidad), planos: l.clips.map((c) => ({ n: c.n, request_id: c.request_id, costo_usd: c.costo_usd, video_url: c.video_url })), por_unir: true }
  }
  // 10-dic · M6d · la plantilla se lee ANTES de unir: los efectos del kit sonoro van en la unión (si no se puede leer, se une como hoy y el unido sale igual)
  const enSeco = l.clips.every((c) => c.video_url.startsWith(PREFIJO_DRY))
  const pl = enSeco ? null : await plantillaDe(P, enc).catch(() => null)
  const g = datos(enc.estado_del_motor, 'guion') as unknown as GuionDeLaMesa | undefined
  // 22-dic · M10 (a) · el clip de una corrida se reparte en sus planos para los textos y los efectos (el archivo sigue siendo uno); en el rearmado la composición sale de la línea del dueño, la mezcla sí se reparte
  const porPlano = tramosDeLosClips(l.clips, (datos(enc.estado_del_motor, 'pedido_video')?.planos as Array<{ n: number; corrida?: number[] }> | undefined) ?? [], g?.planos ?? [])
  const video = P.video
  // 21-dic · M5 · con la locución encendida, la voz de la pieza entra como pista propia (apagada = como hoy: la voz que trae cada clip)
  // 🟡 de CC6 (nada en silencio): encendida y la pieza no trajo el artefacto de la locución → se dice (los clips se pidieron sin voz)
  const locu = datos(enc.estado_del_motor, 'locucion')
  // (en seco `pl` es null: la plantilla no se lee y la locución cuenta como apagada; sin aviso)
  const vz: { voz: Array<{ url: string; en_s: number }>; aviso?: string; avisos: string[] } = !locucionEncendida(pl) ? { voz: [], avisos: [] }
    : locu === undefined ? { voz: [], aviso: AVISO_LOCUCION_SIN_ARTEFACTO, avisos: [] }
    // 29-dic · M10 (a) · pedido de CC7 · por plano (`porPlano`): en una corrida, la voz de cada plano de adentro cae en el inicio de SU plano dentro del clip
    : vozDeLaPieza(locu, porPlano)
  // 30-dic · ORDEN (C) · el sonido de los cortes que eligió la propuesta: el papel en el segundo 0 del plano que entra en cada corte (apagado = como hoy)
  const golpe = golpeDeLaPieza(g, l.clips, pl)
  const sonEfectos0 = enSeco ? { avisos: [] as string[] } : await mezclaDeLaPieza({ encendido: sonidoEncendido(pl), musicaPropia: !!pl && musicaPropiaEncendida(pl), refuerzo: refuerzoDeLosEfectos(pl), medidos: efectosMedidosEncendido(pl), efectos_despues: efectosVanDespues(pl, sonidoEncendido(pl)), planos: golpe.planos, clips: porPlano, voz: vz.voz, ...(video?.kitSonoro ? { kit: () => video.kitSonoro!(enc.client_id) } : {}) })
  // lo de la voz va en el aviso de la pieza (la lista `avisos` es de los efectos de la hoja)
  // lo que el golpe no puso va en el aviso de la pieza (no son efectos de la hoja que faltaron)
  const sonEfectos: { mezcla?: MezclaDelUnidor; aviso?: string; avisos: string[] } = golpe.avisos.length ? { ...sonEfectos0, aviso: [sonEfectos0.aviso, ...golpe.avisos].filter(Boolean).join(' · ') } : sonEfectos0
  const avisoDeVoz = [vz.aviso, ...vz.avisos].filter(Boolean).join(' · ')
  const son = avisoDeVoz ? { ...sonEfectos, aviso: [sonEfectos.aviso, avisoDeVoz].filter(Boolean).join(' · ') } : sonEfectos
  const u = await unirClips(P, enc, l.clips, rea?.relacion ?? ped?.relacion ?? '9:16', resolucionDeLaVersion(enc.estado_del_motor, rea?.resolucion ?? ped?.resolucion ?? '720p'), ahora.getTime(), 'video-unido', son.mezcla, cuadroExactoEncendido(pl))
  if (!u.ok) return { ok: false, status: 'no_se_unio', error: u.error, cobrado: cobradosDe(l.clips) }
  const avisoDeSonido = avisoDelSonido(son, u.aviso_de_sonido)
  const costo = +l.clips.reduce((s, c) => s + c.costo_usd, 0).toFixed(4)
  const vence = l.clips.map((c) => c.expires_at).filter((x): x is string => !!x).sort()[0] ?? null
  const unido: VideoUnido = { ok: true, status: 'completed', video_url: u.video_url, url_proveedor: null, costo_usd: costo, expires_at: vence, copia: 'bucket', aviso: conAvisosDeContinuidad(avisoDeSonido, envioDe(enc.estado_del_motor)?.avisos_de_continuidad), planos: l.clips.map((c) => ({ n: c.n, request_id: c.request_id, costo_usd: c.costo_usd, video_url: c.video_url })), ...(u.medida_del_sonido ? { medida_del_sonido: u.medida_del_sonido } : {}) }
  // 18-nov · T5 tramo 3 · con `componer` encendido el unido pasa por el servicio de render (en seco, nunca: no hay video real)
  if (unido.video_url.startsWith(PREFIJO_DRY)) return unido
  // 21-dic · M4 (2) · 🟡 de CC6/CC7 en #1388 · si la pieza no se compone, los efectos pedidos no salen: se avisa (nada en silencio)
  const sinEfectos = (u0: VideoUnido, motivo: string): VideoUnido => {
    const a = avisoDeEfectosQueNoSalen(planosParaComponer(g, datos(enc.estado_del_motor, ARTEFACTO_DEL_DIRECTOR)), motivo)
    return a ? { ...u0, aviso: [u0.aviso, a].filter(Boolean).join(' · ') } : u0
  }
  // la plantilla ya se leyó al abrir; si ahora no se puede leer, el unido sale como hoy (nunca se pierde el video por esto)
  if (!pl) return sinEfectos(unido, 'no se pudo leer la plantilla: la pieza no se compone')
  // 10-dic · botón «Subtítulos» · se compone si el dueño eligió texto animado o subtítulos; solo subtítulos = sin textos ni cierre
  const conTexto = componerLaPieza(pl, enc.estado_del_motor)
  const conSub = subtitulosDeLaPieza(enc.estado_del_motor, g, conTexto)
  if (!conTexto && !conSub) return sinEfectos(unido, 'la pieza no se compone: no lleva texto animado ni subtítulos')
  // M6d · el aviso del sonido no se pierde si además no se compone
  if (!P.componerVideo) {
    const u1 = sinEfectos(unido, 'el servicio de render no está configurado')
    return { ...u1, aviso: [u1.aviso, 'el video sale sin textos ni cierre de marca: el servicio de render no está configurado'].filter(Boolean).join(' · '), compuesto: { compuesto: false, motivo: 'el servicio de render no está configurado', pedidos_de_render: 0, avisos: [] } }
  }
  const c = rea ? empezarRearmado(unido, rea, conSub, ahora) : empezarComposicion(unido, porPlano, conSub, ahora)
  const c1 = conTexto ? c : { ...c, solo_subtitulos: true as const }
  // 10-dic · E2 · subtitulado encendido: el borrador del oído va al agente (`subtitular`) y se rinde en `componer_subtitulos`. El rearmado no (sigue sin agentes: decisión de Emilio 29-nov)
  return seguirComponiendo(P, enc, !rea && c1.fase === 'analizando' && subtituladoEncendido(pl) ? { ...c1, para_el_agente: true } : c1, ahora)
}

/**
 * M4a · los planos que la composición dibuja, desde el guion GUARDADO: el texto con sus segundos en la pieza (`desde`/`hasta`) y en el plano (`texto_entra_s`/`texto_sale_s`).
 * Sin estos tiempos, «entra en s2» se dibujaría todo el plano (🟡 c4 de CC6): este es el camino real guion → composición
 */
export function planosParaComponer(g: Pick<GuionDeLaMesa, 'planos'> | undefined, director?: unknown): PlanoParaComponer[] {
  // «súmale todo» 2a + M14 (CC1) · lo que el director (o la regla exacta del código) quitó de un plano no se dibuja; sin director, todo lo del guion
  const quitado = quitadosPorElDirector(director)
  return (g?.planos ?? []).map((p) => {
    const efectos = (p.efectos ?? []).filter((x) => !quitado.has(`${p.n} ${x.id}`))
    return { n: p.n, texto_en_pantalla: p.texto_en_pantalla, rol: p.rol, desde: p.desde, hasta: p.hasta, texto_entra_s: p.texto_entra_s, texto_sale_s: p.texto_sale_s, ...(efectos.length ? { efectos } : {}), ...(p.sujeto ? { sujeto: p.sujeto } : {}) }
  })
}

/** los efectos que quitó el dictamen del director (`efectos.quitados`: por el código o por el director, siempre con motivo), como «plano id» */
export function quitadosPorElDirector(director: unknown): Set<string> {
  const ef = director && typeof director === 'object' ? (director as { efectos?: { quitados?: unknown } }).efectos : undefined
  const q = Array.isArray(ef?.quitados) ? ef.quitados : []
  return new Set(q.flatMap((x) => (x && typeof x === 'object' && Number.isInteger((x as { plano?: unknown }).plano) && typeof (x as { id?: unknown }).id === 'string' ? [`${(x as { plano: number }).plano} ${(x as { id: string }).id}`] : [])))
}

/** 18-nov · T5 tramo 3 · UNA vuelta de la composición: si sigue, se guarda en el envío (el turno del brazo sigue `corriendo`) y null; si terminó, el video (compuesto o el unido con su aviso) */
async function seguirComponiendo(P: Puertos, enc: Encargo, c: ComposicionGuardada, ahora: Date): Promise<ResultadoDelBrazo | null> {
  const e = enc.estado_del_motor
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const ped = datos(e, 'pedido_video')?.pedido as PedidoDeVideoDeLaOficina | undefined
  const vid = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const b = baseV(e)
  const ctx: ContextoDeComposicion = {
    planos: planosParaComponer(g, datos(e, ARTEFACTO_DEL_DIRECTOR)),
    // 13-dic · Sprint 4 · el material grabado no tiene pedido de video: su relación y resolución vienen en el `video`
    relacion: ped?.relacion ?? vid?.relacion ?? '9:16', resolucion: resolucionDeLaVersion(e, ped?.resolucion ?? vid?.resolucion ?? '720p'),
    subtitulos: g?.subtitulos?.energia ?? null,
    // la plataforma es agnóstica: el idioma de la voz lo escribe la mesa en «## Subtítulos»; si no lo dijo, español y se avisa
    idioma: g?.subtitulos?.idioma ?? 'es',
    // (el aviso solo se usa si se transcribe: también cuando el dueño pidió subtítulos y el guion no trae «## Subtítulos»)
    // 10-dic · E2 · las palabras de la marca van al oído como `--prompt`
    vocabulario: vocabularioDeLaMarca(b?.F),
    ...(!g?.subtitulos?.idioma ? { aviso_idioma: 'el guion no dijo el idioma de la voz: la transcripción se hizo en español' } : {}),
    async marca() {
      const marca = b?.F?.marca ?? null
      if (!marca) return { logo: null, firma: null, diseno: null, avisos: [] }
      const avisos: string[] = []
      let logo: string | null = null
      if (marca.logo_url) {
        logo = comoDataUri(await P.descargar(marca.logo_url).catch(() => null))
        if (!logo) avisos.push('no se pudo leer el logo del manual: en el cierre va el nombre de la marca')
      }
      return { logo, firma: marca.brand_handle || b.F.cliente_nombre || null, diseno: disenoDeAnuncio(marca, b.brief?.id || enc.id), avisos }
    },
    // 16-dic · el interruptor de la entrada del texto vive en la plantilla; se lee solo al pedir el render (apagado si no se puede leer)
    async entradaDelTexto() {
      const leida = await P.almacen.leerPlantilla(enc.familia)
      const pl = leida?.plantilla
      return !!pl && entradaDelTextoEncendida(pl)
    },
    // 21-dic · M4 (1) · el interruptor de los efectos encima vive en la plantilla; se lee solo al pedir el render (apagado si no se puede leer)
    async efectosEncima() {
      const leida = await P.almacen.leerPlantilla(enc.familia)
      const pl = leida?.plantilla
      return !!pl && efectosEncimaEncendidos(pl)
    },
    // 31-dic · S4-03 (g) · el subtítulo «en caja»: lo pidió la mesa en «## Subtítulos» Y la plantilla lo enciende (se lee solo al pedir el render; apagado si no se puede leer)
    async subtituloEnCaja() {
      if (g?.subtitulos?.estilo !== 'en_caja') return false
      const leida = await P.almacen.leerPlantilla(enc.familia)
      const pl = leida?.plantilla
      return !!pl && formatoExplicadorEncendido(pl)
    },
  }
  const p = await pasoDeComposicion(P, enc, c, ctx, ahora)
  if ('fin' in p) {
    if (p.alarma) await P.avisar({ canal: 'alertas', encargo_id: enc.id, texto: `⚠️ Video sin componer · ${enc.brief_id}: ${p.alarma}`, dry_run: enc.dry_run })
    return p.fin
  }
  const envio = envioDe(e)
  if (!envio) return { ...c.unido, aviso: 'el video sale sin textos ni cierre de marca: se perdió el envío del encargo' }
  const e2 = conEnvio(e, { ...envio, composicion: p.sigue })
  await P.almacen.guardar({ encargo_id: enc.id, estado_del_motor: e2, gasto_usd: e2.gasto_usd })
  return null
}

/**
 * 17-nov · S2-4 tramo 4 · el lote de borradores: se espera a TODOS los clips de todas las propuestas; cada propuesta completa se une con su nombre; una que falló
 * (o un lote cortado a mitad: lote completo o nada) queda sin video y con su error. Todo lo cobrado vuelve para el gasto y el libro. Nunca devuelve fallo: no frena el encargo.
 */
async function sondearBorradores(P: Puertos, enc: Encargo, enviados: PlanoEnviado[], inicio: string, ahora: Date): Promise<ResultadoDeLosBorradores | null> {
  const estados: EstadoDelBrazo[] = []
  for (const p of enviados) estados.push(p.reutilizado ? ({ ok: true, terminal: true, status: 'reutilizado' } as EstadoDelBrazo) : await P.video!.estado(p.request_id))
  const vencido = new Date(inicio).getTime() < ahora.getTime() - MINUTOS_PARA_ESPERAR_AL_BRAZO * 60_000
  const ids = [...new Set(enviados.map((p) => p.propuesta ?? ''))]
  const lecturas = ids.map((id) => { const idx = enviados.flatMap((p, i) => (p.propuesta === id ? [i] : [])); return { id, l: leerPlanos(idx.map((i) => enviados[i]), idx.map((i) => estados[i]), vencido, MINUTOS_PARA_ESPERAR_AL_BRAZO) } })
  if (lecturas.some((x) => !x.l.listo)) return null
  const d = datos(enc.estado_del_motor, ARTEFACTO_PEDIDO_BORRADOR) as { resolucion?: string; envio?: EnvioGuardado; planos?: PedidoDePlano[] } | undefined
  const incompleto = d?.envio?.lote_incompleto
  const relacion = d?.planos?.[0]?.relacion ?? '9:16'
  const resolucion = d?.resolucion ?? RESOLUCION_DEL_BORRADOR_POR_OMISION
  let cx: boolean | null = null
  const hechos: BorradorDeLaPropuesta[] = []
  const planos: ResultadoDeLosBorradores['planos'] = []
  for (const { id, l } of lecturas) {
    if (!l.listo) continue
    if (!l.ok) {
      for (const c of l.cobrados) planos.push({ n: c.n, request_id: c.request_id, costo_usd: c.costo_usd, video_url: '' })
      hechos.push({ id, url: null, costo_usd: +l.cobrados.reduce((s, c) => s + c.costo_usd, 0).toFixed(4), planos: enviados.filter((p) => p.propuesta === id).length, error: `${l.status}: ${l.error}` })
      continue
    }
    for (const c of l.clips) if (c.costo_usd > 0) planos.push({ n: c.n, request_id: c.request_id, costo_usd: c.costo_usd, video_url: c.video_url })
    const costo = +l.clips.reduce((s, c) => s + c.costo_usd, 0).toFixed(4)
    if (incompleto) { hechos.push({ id, url: null, costo_usd: costo, planos: l.clips.length, error: `lote_incompleto: ${incompleto}` }); continue }
    // 22-dic · cuadro exacto: la plantilla se lee una sola vez y solo si hay algo real que unir (en seco, nada cambia)
    if (cx === null) cx = l.clips.some((c) => !c.video_url.startsWith(PREFIJO_DRY)) && cuadroExactoEncendido(await plantillaDe(P, enc).catch(() => null))
    const u = await unirClips(P, enc, l.clips, relacion, resolucion, ahora.getTime(), `borrador-${id}`, undefined, cx)
    hechos.push(u.ok ? { id, url: u.video_url, costo_usd: costo, planos: l.clips.length } : { id, url: null, costo_usd: costo, planos: l.clips.length, error: `no_se_unio: ${u.error}` })
  }
  return { ok: true, status: 'borradores', borradores: hechos, planos, costo_usd: +planos.reduce((s, c) => s + c.costo_usd, 0).toFixed(4) }
}

/** 17-nov · S2-4 tramo 4 · el lote de borradores volvió: el artefacto `borrador_video` (lo lee la tarjeta), su costo al encargo y un gasto por clip cobrado; el encargo sigue */
async function recibirBorradores(P: Puertos, enc: Encargo, pl: Plantilla, indice: number, paso: Paso, vuelta: string | undefined, n: number, abierto: { dispatch_key: string | null; workflow_execution_id?: string | null }, res: ResultadoDeLosBorradores): Promise<Respuesta> {
  const e = enc.estado_del_motor
  const d = datos(e, ARTEFACTO_PEDIDO_BORRADOR) as { ids?: string[]; resolucion?: string; errores?: Array<{ id: string; error: string }> } | undefined
  const art = borradoresDe(d?.ids ?? res.borradores.map((x) => x.id), d?.resolucion ?? RESOLUCION_DEL_BORRADOR_POR_OMISION, res.borradores, d?.errores ?? [])
  const costo = res.costo_usd
  const nuevo = registrarPaso(e, pl, indice, { costo_usd: costo, artefacto: art as unknown as Record<string, unknown>, ...(vuelta ? { vuelta } : {}) })
  const gastos = res.planos.filter((c) => c.costo_usd > 0).map((c) => ({ concepto: 'video' as const, ref_tabla: 'agent_invocations', ref_id: sessionIdDeVideo(c.request_id), cost_usd: c.costo_usd, base: 'usage' as const }))
  await P.almacen.guardar({
    encargo_id: enc.id, estado_del_motor: nuevo, gasto_usd: nuevo.gasto_usd, estado: 'en_paso', fichas: nuevo.fichas,
    turno: { n, paso: paso.clave, tipo: 'brazo', agente: null, dispatch_key: abierto.dispatch_key, workflow_execution_id: abierto.workflow_execution_id ?? null, estado: 'hecho', cost_usd: costo },
    artefacto: { tipo: paso.salida_artefacto, version: nuevo.artefactos[paso.salida_artefacto].version, contenido: art as unknown as Record<string, unknown>, sha256: sha(art), autor: 'brazo-video' },
    ...(gastos.length ? { gastos } : {}),
  })
  // 17-nov · arreglo (e) de CC6: un lote con propuestas sin video avisa UNA vez en #alertas antes de que el encargo pare en «Propuestas» (lo que falta y por qué, tal cual)
  const aviso = avisoDeBorradorIncompleto(enc.brief_id, art)
  if (aviso) await P.avisar({ canal: 'alertas', encargo_id: enc.id, texto: aviso, dry_run: enc.dry_run })
  return avanzar(P, enc.id)
}

// ───────────────────────── la jefatura y el cierre
/** lo que la jefatura revisa de un video: el guion legible, el pie y las etiquetas, el pedido que se mandó al modelo y el enlace del video; las fotos de referencia como imágenes; el cerebro que leyó la mesa como contexto */
export function contextoDeRevisorV(pl: Plantilla, e: Estado): { pieza: string; imagenes: string[]; contexto: ContextoDelRevisor[] } {
  void pl
  const b = baseV(e)
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const cv = datos(e, 'copy_video') ?? {}
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  const pv = datos(e, 'pedido_video')
  const ped = pv?.pedido as PedidoDeVideoDeLaOficina | undefined
  const pieza = [
    '## Guion del video',
    g ? guionLegible(g) : '(sin guion traducido)',
    '',
    '## Pie de foto',
    txt(cv.pie_de_foto) || '(vacío)',
    '',
    `## Etiquetas\n${arr(cv.hashtags).join(' ') || '(ninguna)'}`,
    '',
    '## Pedido enviado al modelo de video',
    ped ? `${ped.formato} · ${ped.segundos} s · ${ped.resolucion} · ${ped.relacion} · ${ped.fotos.length} foto(s) propia(s) de referencia\n${ped.prompt}` : '(sin pedido)',
    '',
    '## El video',
    v?.video_url ? `${v.video_url}${v.simulado ? ' (simulado)' : ''}${v.copia === 'solo_proveedor' ? ' (solo en el proveedor)' : ''} · costo US$ ${v.costo_usd.toFixed(4)}` : '(el brazo no entregó video)',
  ].join('\n')
  // 11-nov · la jefatura ve también lo que salió (los cuadros de cada plano), no solo las fotos de referencia · S2-7: solo el del MEDIO de cada plano, como antes (los 3 son para quien mira)
  const cuadros = arr<CuadroDelVideo>(datos(e, 'cuadros_video')?.cuadros).filter((c) => !c.parte || c.parte === 'medio').map((c) => c.url).filter(Boolean)
  const imagenes = [...(ped?.fotos ?? []), ...cuadros]
  const mirada = datos(e, 'mirada_video') as unknown as (MiradaDelVideo & { sin_lectura?: boolean }) | undefined
  const m = materialDe(e)
  const hechos = m?.resultado?.hechos ?? []
  const tablero = txt(datos(e, 'mesa')?.tablero_para_la_jefatura)
  const contexto: ContextoDelRevisor[] = [
    { titulo: 'Manual de marca', funcion: FUNCION_DEL_MANUAL, texto: b.F.manual_texto },
    ...(b.F.plan_texto ? [{ titulo: 'Plan de trabajo', funcion: FUNCION_DEL_PLAN, texto: b.F.plan_texto }] : []),
    { titulo: 'Brief', funcion: FUNCION_DEL_BRIEF, texto: b.brief.texto },
    ...(hechos.length ? [{ titulo: 'Material del portero', funcion: FUNCION_DEL_PORTERO, texto: hechos.map((h) => `- ${h.texto}${h.fuente ? ` (fuente: ${h.fuente})` : ''}`).join('\n') }] : []),
    ...(tablero ? [{ titulo: 'Tablero de la mesa', funcion: FUNCION_DEL_TABLERO, texto: tablero }] : []),
    ...(mirada && !mirada.sin_lectura ? [{ titulo: 'Lo que vio el agente que miró el video', funcion: FUNCION_DE_LA_MIRADA, texto: miradaLegible(mirada) }] : []),
    ...(escuchaVigente(e) ? [{ titulo: 'Lo que oyó el modelo que escuchó el video', funcion: FUNCION_DE_LA_ESCUCHA, texto: escuchaLegible(escuchaVigente(e)) }] : []),
    ...(efectosColocadosLegible(e) ? [{ titulo: 'Dónde quedó cada efecto de sonido', funcion: FUNCION_DE_LA_COLOCACION, texto: efectosColocadosLegible(e) }] : []),
  ]
  return { pieza, imagenes, contexto }
}

export function resumenDeCierreV(enc: Encargo, e: Estado, pl: Plantilla): { titulo: string; tituloBandeja: string; contenido: Record<string, unknown>; vista_previa: string; expires_at: string | null; generada: boolean; red: string; version: number } | null {
  if (!familiaDeVideo(pl)) return null
  const b = baseV(e)
  if (!b) return null
  const cv = datos(e, 'copy_video')
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  if (!cv || !v) return null
  const ent = datos(e, 'entrega')
  const version = e.artefactos['copy_video']?.version ?? 1
  return {
    titulo: `Video ${enc.brief_id} · ${b.brief.red}`,
    tituloBandeja: `Aprobación · Video ${enc.brief_id} · ${b.brief.red} · ${g?.segundos ?? '?'} s · versión ${version} · ${b.F.cliente_nombre}`,
    contenido: {
      pie_de_foto: cv.pie_de_foto, hashtags: cv.hashtags, llamado: cv.llamado ?? null,
      guion: g ? guionLegible(g) : null, planos: g?.planos ?? [], segundos: g?.segundos ?? null,
      video: { url: txt(ent?.video_url) || v.video_url, url_proveedor: v.url_proveedor, copia: v.copia, costo_usd: v.costo_usd, expires_at: v.expires_at, request_id: v.request_id, simulado: v.simulado },
      entrega: ent ? { urls: ent.urls, expires_at: ent.expires_at } : null,
    },
    vista_previa: txt(cv.pie_de_foto).slice(0, 280), expires_at: (ent?.expires_at as string | null | undefined) ?? null, generada: true, red: b.brief.red, version,
  }
}

/**
 * 29-nov · Sprint 3 · M9 · el informe de la entrega dice «qué quedó imperfecto»: las fichas que siguen abiertas, una por línea, con su gravedad.
 * Vacío si no queda ninguna (no se rellena). Puro.
 */
export function queQuedoImperfecto(fichas: Ficha[] | undefined): string {
  const abiertas = (fichas ?? []).filter((f) => f.estado === 'abierta' && typeof f.que === 'string' && f.que.trim() !== '')
  if (!abiertas.length) return ''
  const lineas = [...abiertas].sort((a, b) => Number(a.gravedad === 'sugerencia') - Number(b.gravedad === 'sugerencia')).map((f) => `- [${f.gravedad}] ${f.donde}: ${f.que!.trim()}`)
  return ['## Qué quedó imperfecto', ...lineas].join('\n')
}

// ───────────────────────── 29-dic · M6 A (CC3) · CADA EFECTO EN SU CUADRO, MIRANDO EL VIDEO TERMINADO (ver `video/efectos-mirando.ts`)
/** las tiras de ESTA pasada (`pasada` = el número de paso en que se sacaron) */
interface TirasDeLaPasada { hay_tiras: true; pasada: number; del_video: string; duracion_s: number; efectos: EfectoAColocar[]; lotes: Array<Omit<LoteDeLaTira, 'imagenes'> & { imagenes: Array<ImagenDeLaTira & { url: string }> }>; avisos: string[] }
export function tirasDeLaPasada(e: Estado): TirasDeLaPasada | null {
  const t = datos(e, PASO_TIRAS_DE_EFECTOS) as unknown as TirasDeLaPasada | undefined
  return t && t.hay_tiras === true && Array.isArray(t.lotes) ? t : null
}
/**
 * lo juntado de los lotes de ESTA pasada: la respuesta de cada `colocar_efectos_k`, verificada por `leerColocacion`. La de otra pasada no vale (sus tiras
 * eran de otro video): ese lote cuenta como sin respuesta y sus efectos quedan en la hoja.
 */
export function juntarLaColocacion(e: Estado, t: TirasDeLaPasada): ColocacionJunta {
  const j: ColocacionJunta = { decisiones: [], rechazados: [], fallidos: [] }
  t.lotes.forEach((lote, k) => {
    const c = datos(e, artefactoDeColocar(k)) as { respuesta?: unknown; sin_respuesta?: unknown; de_tiras?: unknown; del_video?: unknown; lote?: unknown } | undefined
    // la llave: la pasada Y el video (el número de pasada solo podría repetirse en otro encargo; el video, no)
    if (!c || c.de_tiras !== t.pasada || c.del_video !== t.del_video || c.lote !== k) { j.fallidos.push({ lote: k + 1, motivo: 'el agente no respondió este pedido' }); return }
    if (typeof c.sin_respuesta === 'string') { j.fallidos.push({ lote: k + 1, motivo: c.sin_respuesta }); return }
    const l = leerColocacion(c.respuesta, lote, t.efectos, t.duracion_s)
    j.decisiones.push(...l.decisiones)
    j.rechazados.push(...l.rechazados)
  })
  return j
}
/** dónde quedó cada efecto, si el video vigente los tiene puestos por esta mejora */
export function efectosColocadosLegible(e: Estado): string {
  const v = datos(e, 'video') as { efectos_colocados?: { legible?: unknown; en_video?: unknown }; video_url?: unknown } | undefined
  return v?.efectos_colocados && v.efectos_colocados.en_video === v.video_url && typeof v.efectos_colocados.legible === 'string' ? v.efectos_colocados.legible : ''
}
/** los planos con su sonido y los clips en el orden de la pieza: la MISMA entrada que la mezcla de hoy (el grabado, de su lista; la mesa, del guion y de lo enviado) */
export function entradaDeLosEfectos(e: Estado, pl?: Pick<Plantilla, 'limites'> | null): { planos: PlanoConSonido[]; clips: ClipEnOrden[] } {
  const crudo = datos(e, ARTEFACTO_LISTA)
  if (crudo && crudo.verificada === true) {
    const l = leerLaListaDeCortes({ version: VERSION_DE_LA_LISTA_DE_CORTES, ...crudo })
    if (l.ok) { const s = sonidoDeLaLista(l.lista); return { planos: s.planos, clips: s.clips } }
  }
  const g = datos(e, 'guion') as unknown as GuionDeLaMesa | undefined
  const rea = lineaRearmada(e)
  const clips = rea ? rea.clips.map((c) => ({ n: c.n, cortar_a_s: c.cortar_a_s })) : [...(envioDe(e)?.planos ?? [])].sort((a, b) => a.n - b.n).map((p) => ({ n: p.n, cortar_a_s: p.cortar_a_s }))
  // 30-dic · ORDEN (C) · el sonido de los cortes de la propuesta, también cuando los efectos se ponen al final (los avisos los dice la colocación)
  return { planos: golpeDeLaPieza(g, clips, pl).planos as PlanoConSonido[], clips }
}
const fichaDeLosEfectos = (n: number, que: string) => fichaNueva(`efectos-${n}`, 'chequeo', 'efectos', 'sugerencia', que, 'dónde suena cada efecto de sonido', 'lo decide el director; no frena')

/** 1 · las tiras del video terminado, por lotes · sin tiras, los efectos van en el segundo de la hoja (lo pone `poner_efectos` igual) */
async function tirasDeEfectos(P: Puertos, enc: Encargo, pl: Plantilla): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const n = e.pasos_ejecutados
  const reemplazar = { origen: 'chequeo' as const, donde: 'efectos' }
  const sin = (causa: string, ficha = true): SalidaCodigoV => ({ res: { costo_usd: 0, artefacto: { hay_tiras: false, causa }, reemplazar_fichas: reemplazar, ...(ficha ? { fichas: [fichaDeLosEfectos(n, `los efectos van en el segundo de la hoja: ${causa}`)] } : {}) } })
  if (!efectosVanDespues(pl, sonidoEncendido(pl))) return sin('la colocación está apagada (limites.video.efectos_mirando)', false)
  const v = datos(e, 'video') as unknown as VideoDelEncargo | undefined
  if (enc.dry_run || v?.simulado) return { res: { costo_usd: 0, artefacto: { hay_tiras: false, simulado: true } } }
  if (!v?.video_url) return sin('el brazo no entregó un video')
  const ent = entradaDeLosEfectos(e, pl)
  const total0 = +ent.clips.reduce((s, c) => s + c.cortar_a_s, 0).toFixed(3)
  const a = efectosAColocar(ent.planos, ent.clips, total0)
  if (!a.efectos.length) return sin('la hoja no trae efectos que colocar', false)
  const lt = lotesDeLasTiras(a.ventanas)
  if (!lt.lotes.length) return sin(lt.avisos.join(' · ') || 'ningún plano cabe en un pedido')
  if (!P.sacarTiras) return sin('el sacador de tiras no está conectado en este entorno')
  const bytes = await P.descargar(v.video_url)
  if (!bytes) return sin('no se pudo descargar el video')
  const pedidas = lt.lotes.flatMap((l) => l.imagenes)
  const s = await P.sacarTiras(bytes, pedidas.map((im) => ({ plano: im.plano, k: im.k, desde: im.desde, hasta: im.hasta, cuadros: im.cuadros.length })))
  if (!s.tiras.length) return sin(s.causa ?? 'no salió ninguna tira')
  const nombre = (x: { plano: number; k: number }) => `tira-p${x.plano}-i${x.k}.jpg`
  const gu = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}/tiras-${n}`, s.tiras.map((x) => ({ nombre: nombre(x), bytes: x.bytes, tipo: 'image/jpeg' })))
  if (!gu.ok) return sin(`no se pudieron guardar las tiras: ${gu.error}`)
  // un plano entra solo con TODAS sus imágenes (el agente no coloca a medias); el que pierde alguna queda en la hoja, con su aviso
  const avisos = [...lt.avisos]
  const lotes = lt.lotes.map((l) => {
    const completos = l.planos.filter((p) => l.imagenes.filter((im) => im.plano === p).every((im) => !!gu.urls[nombre(im)]))
    for (const p of l.planos.filter((x) => !completos.includes(x))) avisos.push(`plano ${p}: no salió su tira completa; sus efectos quedan en el segundo de la hoja`)
    return { planos: completos, imagenes: l.imagenes.filter((im) => completos.includes(im.plano)).map((im) => ({ ...im, url: gu.urls[nombre(im)] })) }
  }).filter((l) => l.planos.length)
  if (!lotes.length) return sin(avisos.join(' · ') || 'no salió ninguna tira completa')
  const duracion_s = Number(s.duracion_s) > 0 ? Number(s.duracion_s) : total0
  const t: TirasDeLaPasada = { hay_tiras: true, pasada: n, del_video: v.video_url, duracion_s, efectos: a.efectos.filter((x) => lotes.some((l) => l.planos.includes(x.plano))), lotes, avisos }
  // la condición de cada `colocar_efectos_k`
  const marcas = Object.fromEntries(lotes.map((_, k) => [`lote_${k + 1}`, true]))
  return { res: { costo_usd: 0, artefacto: { ...t, ...marcas } as unknown as Record<string, unknown>, reemplazar_fichas: reemplazar } }
}

/**
 * 3 · junta lo de los lotes y pone los efectos UNA vez sobre el video terminado (modo «solo sonido»: la imagen se copia). Corre SIEMPRE que los efectos van al final, haya
 * o no tiras: lo que no se colocó suena en el segundo de la hoja (nunca menos efectos que hoy). Si el unidor falla, queda el video sin efectos y la ficha
 * lo dice (lo mismo que hoy cuando falla la mezcla). En ensayo, nada.
 */
async function ponerEfectos(P: Puertos, enc: Encargo, pl: Plantilla): Promise<SalidaCodigoV> {
  const e = enc.estado_del_motor
  const n = e.pasos_ejecutados
  const reemplazar = { origen: 'chequeo' as const, donde: 'efectos' }
  const nada: SalidaCodigoV = { res: { costo_usd: 0 } }
  if (!efectosVanDespues(pl, sonidoEncendido(pl))) return nada
  const v = datos(e, 'video') as unknown as (VideoDelEncargo & Record<string, unknown>) | undefined
  if (enc.dry_run || v?.simulado || !v?.video_url) return nada
  const con = (que: string): SalidaCodigoV => ({ res: { costo_usd: 0, fichas: [fichaDeLosEfectos(n, que)], reemplazar_fichas: reemplazar } })
  const t = tirasDeLaPasada(e)
  const vigentes = t && t.del_video === v.video_url ? t : null
  const ent = entradaDeLosEfectos(e, pl)
  const total = vigentes?.duracion_s ?? +ent.clips.reduce((s, c) => s + c.cortar_a_s, 0).toFixed(3)
  const a = efectosAColocar(ent.planos, ent.clips, total)
  if (!a.efectos.length) return nada
  const j = vigentes ? juntarLaColocacion(e, vigentes) : null
  const fallidos = j?.fallidos ?? []
  const kit = P.video?.kitSonoro ? await P.video.kitSonoro(enc.client_id).catch((x: unknown) => ({ ok: false as const, error: x instanceof Error ? x.message : String(x) })) : null
  if (!kit) return con('el video sale sin los efectos: la biblioteca de efectos sonoros no está conectada')
  if (!kit.ok) return con(`el video sale sin los efectos: no hay biblioteca de efectos sonoros (${kit.error})`)
  const q = efectosQueSuenan(a.efectos, j?.decisiones ?? [], kit.lock, total)
  const mz = mezclaDeLosColocados(q.colocados, kit.lock, (archivo) => kit.urls[archivo])
  const avisos = [...(vigentes?.avisos ?? []), ...q.avisos, ...mz.avisos]
  if (!mz.efectos.length) return con(`el video sale sin los efectos: ninguno entró en la mezcla${avisos.length ? ` (${avisos.join(' · ')})` : ''}`)
  if (!P.video?.unir) return con('el video sale sin los efectos: el unidor de video no está conectado')
  const refuerzo = refuerzoDeLosEfectos(pl)
  const mezcla: MezclaDelUnidor = { voz: [], musica: null, efectos: mz.efectos, ...(typeof refuerzo === 'number' ? { efectos_sin_bajar: { refuerzo_db: refuerzo } } : {}) }
  const ped = datos(e, 'pedido_video')?.pedido as PedidoDeVideoDeLaOficina | undefined
  const rea = lineaRearmada(e)
  const u = await P.video.unir({ clips: [{ url: v.video_url, segundos: total }], relacion: rea?.relacion ?? ped?.relacion ?? '9:16', resolucion: resolucionDeLaVersion(e, rea?.resolucion ?? ped?.resolucion ?? '720p'), mezcla, solo_sonido: true })
  if (!u.ok) return con(`el video sale sin los efectos: no se pudieron poner sobre el video terminado (${u.error})`)
  const nombre = `con-efectos-${P.ahora().getTime()}.mp4`
  const g = await P.guardarArchivos(`oficina/${enc.client_id}/${enc.id}`, [{ nombre, bytes: u.bytes, tipo: 'video/mp4' }])
  if (!g.ok || !g.urls[nombre]) return con(`el video sale sin los efectos: no se pudo guardar el video con efectos (${g.ok ? 'sin dirección' : g.error})`)
  const legible = colocacionLegible({ colocados: q.colocados, quitados: q.quitados, avisos, rechazados: j?.rechazados ?? [], fallidos, llave: typeof refuerzo === 'number' ? 'sin_bajar' : 'video' })
  const efectos_colocados = { en_video: g.urls[nombre], de_video: v.video_url, colocados: q.colocados, quitados: q.quitados, avisos, legible }
  return { res: { costo_usd: 0, artefacto: { ...v, video_url: g.urls[nombre], efectos_colocados }, fichas: [fichaDeLosEfectos(n, legible)], reemplazar_fichas: reemplazar } }
}
