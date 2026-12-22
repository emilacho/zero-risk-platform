"""LA LÓGICA del servicio `voz-fija` (Sprint 3 · voz a pedido · CC3 · DALE de Emilio 01-dic 11:11Z): validar el pedido, la llave y el wav.
Solo biblioteca estándar, para probarla sin instalar el motor (torch).

Chatterbox multilingüe (MIT) lee cada locución con una de las 4 voces FIJAS de la biblioteca: voces INVENTADAS por Parler-TTS a partir de una
descripción (no se clonó a ninguna persona real) y guardadas como muestra en la imagen. Así la misma voz suena igual en cada pieza.
Estudio y medidas: zr-vault `raw/evidencia/2026-11-30-voces-gratis/LEEME.md` y `raw/evidencia/2026-12-01-costo-voz-a-pedido/LEEME.md`.

22-dic · S4-16 (b) (CC3 · Lenovo 16:55Z: «ritmo, expresión e idioma al leer»): el pedido puede traer `idioma` (uno de los 23 de Chatterbox)
y `expresion` (sobria · media · viva → exaggeration 0,3 · 0,5 · 0,7). Sin ellos, español y 0,5: lo de siempre. Lo que no se entiende se rechaza.
"""
from __future__ import annotations

import hmac
import io
import json
import re
import struct
from dataclasses import dataclass
from typing import Any

#: las voces de la biblioteca: id → la muestra horneada en la imagen (`muestras/`). La prueba del 30-nov las midió con Whisper (0–3 % mal oído).
VOCES: dict[str, str] = {
    'cb_locutor_grave': 'parler-locutor-grave.wav',
    'cb_mujer_alegre': 'parler-mujer-alegre.wav',
    'cb_mujer_calma': 'parler-mujer-calma.wav',
    'cb_hombre_energico': 'parler-hombre-energico.wav',
}
IDIOMA = 'es'
#: los idiomas de Chatterbox multilingüe 0.1.4 (`SUPPORTED_LANGUAGES` del paquete fijado en requirements.txt)
IDIOMAS = ('ar', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'he', 'hi', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt', 'ru', 'sv', 'sw', 'tr', 'zh')
#: la expresión → `exaggeration` de Chatterbox; «media» es la de siempre (el estudio del 30-nov)
EXPRESIONES: dict[str, float] = {'sobria': 0.3, 'media': 0.5, 'viva': 0.7}
EXPRESION = 'media'
#: 22-dic · el ritmo (Lenovo 18:55Z): × la velocidad de lo generado, aplicado DESPUÉS con ffmpeg `atempo` (cambia la velocidad, no el tono).
#: Solo en este rango acotado; 1,0 = sin tocar (lo de siempre). Fuera de rango, el pedido se rechaza.
RITMO = 1.0
RITMO_MIN = 0.9
RITMO_MAX = 1.1
LIMITES = {
    # una locución de plano: ~600 caracteres son ~40 s de voz (en CPU, ~10 min de trabajo); lo más largo se pide por plano
    'texto_max_caracteres': 600,
    'cuerpo_max_bytes': 16_384,
    # cuántos pedidos esperan a la vez (uno se genera; el resto espera su turno) y cuántos terminados se guardan para que los recojan
    'cola_max': 20,
    'guardados_max': 40,
}
#: la clave del pedido la pone la plataforma (idempotente): el mismo pedido con la misma clave no se genera dos veces
CLAVE = re.compile(r'^[A-Za-z0-9:._-]{1,200}$')
#: Chatterbox devuelve audio a 24 kHz
FRECUENCIA = 24_000


@dataclass(frozen=True)
class PedidoDeVoz:
    clave: str
    texto: str
    voz: str
    idioma: str = IDIOMA
    expresion: str = EXPRESION
    ritmo: float = RITMO


def autorizado(recibida: str | None, esperada: str | None) -> bool:
    """sin llave configurada nadie pasa; la comparación no filtra por tiempo"""
    if not esperada or not recibida:
        return False
    return hmac.compare_digest(recibida.encode('utf-8'), esperada.encode('utf-8'))


def validar_pedido(cuerpo: Any) -> tuple[PedidoDeVoz | None, str | None]:
    """(pedido, None) si sirve; (None, motivo) si no. Nunca lanza."""
    if not isinstance(cuerpo, dict):
        return None, 'el pedido debe ser un objeto JSON'
    clave = cuerpo.get('clave')
    if not isinstance(clave, str) or not CLAVE.match(clave):
        return None, '`clave` es un texto de 1 a 200 letras, números o : . _ -'
    texto = cuerpo.get('texto')
    if not isinstance(texto, str) or not texto.strip():
        return None, 'falta `texto`'
    texto = ' '.join(texto.split())
    if len(texto) > LIMITES['texto_max_caracteres']:
        return None, f"el texto pasa de {LIMITES['texto_max_caracteres']} caracteres: pide la locución por plano"
    voz = cuerpo.get('voz')
    if not isinstance(voz, str) or voz not in VOCES:
        return None, f"voz desconocida: usa una de {', '.join(VOCES)}"
    idioma = cuerpo.get('idioma', IDIOMA)
    if idioma not in IDIOMAS:
        return None, f"idioma desconocido: usa uno de {', '.join(IDIOMAS)}"
    expresion = cuerpo.get('expresion', EXPRESION)
    if expresion not in EXPRESIONES:
        return None, f"expresión desconocida: usa una de {', '.join(EXPRESIONES)}"
    ritmo = cuerpo.get('ritmo', RITMO)
    if isinstance(ritmo, bool) or not isinstance(ritmo, (int, float)) or not (RITMO_MIN <= ritmo <= RITMO_MAX):
        return None, f'el ritmo va de {RITMO_MIN} a {RITMO_MAX}'
    return PedidoDeVoz(clave=clave, texto=texto, voz=voz, idioma=idioma, expresion=expresion, ritmo=float(ritmo)), None


def leer_json(bruto: bytes) -> tuple[Any, str | None]:
    if len(bruto) > LIMITES['cuerpo_max_bytes']:
        return None, 'cuerpo demasiado grande'
    try:
        return json.loads(bruto.decode('utf-8')), None
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, 'el cuerpo no es JSON'


def a_pcm(muestras: list[float]) -> bytes:
    """muestras en [-1, 1] → PCM 16 bits (lo que se pase de rango queda en el borde)"""
    datos = io.BytesIO()
    for m in muestras:
        v = max(-1.0, min(1.0, float(m)))
        datos.write(struct.pack('<h', int(round(v * 32767))))
    return datos.getvalue()


def a_wav(muestras: list[float], frecuencia: int = FRECUENCIA) -> bytes:
    """muestras en [-1, 1] → wav PCM 16 bits mono"""
    return wav_de_pcm(a_pcm(muestras), frecuencia)


def wav_de_pcm(pcm: bytes, frecuencia: int = FRECUENCIA) -> bytes:
    """PCM 16 bits mono → wav, con la cabecera de su tamaño"""
    cab = b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVE'
    cab += b'fmt ' + struct.pack('<IHHIIHH', 16, 1, 1, frecuencia, frecuencia * 2, 2, 16)
    cab += b'data' + struct.pack('<I', len(pcm))
    return cab + pcm


def duracion_s(n_muestras: int, frecuencia: int = FRECUENCIA) -> float:
    return round(n_muestras / frecuencia, 3)
