"""LA LÓGICA del servicio de voz (Sprint 3 · M5 · CC3): validar el pedido, la llave y el wav. Solo biblioteca estándar, para probarla sin
instalar el motor (las pruebas corren con `python -m unittest` en el CI, sin torch).

El motor (Kokoro-82M, Apache-2.0) vive en `motor.py` y se carga solo en el arranque real. Una voz = un perfil fijo de un cliente
(`perfiles_de_voz`): el servicio no elige voces, dice la que le piden si está entre las HORNEADAS en la imagen.
"""
from __future__ import annotations

import hmac
import io
import json
import struct
from dataclasses import dataclass
from typing import Any

#: las voces horneadas en la imagen (Dockerfile · pesos con revisión y sha256 fijos). La prueba de voz del 29-nov las midió: 0 % de palabras mal oídas.
VOCES = ('em_alex', 'ef_dora', 'em_santa')
#: el idioma de las voces horneadas (Kokoro · «e» = español)
IDIOMA = 'es'
LIMITES = {
    'texto_max_caracteres': 1200,   # una locución de plano; una pieza de 30 s cabe holgada
    'cuerpo_max_bytes': 16_384,
    'velocidad_min': 0.7,
    'velocidad_max': 1.3,
}
#: Kokoro devuelve audio a 24 kHz
FRECUENCIA = 24_000


@dataclass(frozen=True)
class PedidoDeVoz:
    texto: str
    voz: str
    velocidad: float


def autorizado(recibida: str | None, esperada: str | None) -> bool:
    """sin llave configurada nadie pasa; la comparación no filtra por tiempo"""
    if not esperada or not recibida:
        return False
    return hmac.compare_digest(recibida.encode('utf-8'), esperada.encode('utf-8'))


def validar_pedido(cuerpo: Any) -> tuple[PedidoDeVoz | None, str | None]:
    """(pedido, None) si sirve; (None, motivo) si no. Nunca lanza."""
    if not isinstance(cuerpo, dict):
        return None, 'el pedido debe ser un objeto JSON'
    texto = cuerpo.get('texto')
    if not isinstance(texto, str) or not texto.strip():
        return None, 'falta `texto`'
    texto = ' '.join(texto.split())
    if len(texto) > LIMITES['texto_max_caracteres']:
        return None, f"el texto pasa de {LIMITES['texto_max_caracteres']} caracteres"
    voz = cuerpo.get('voz')
    if voz not in VOCES:
        return None, f"voz desconocida: usa una de {', '.join(VOCES)}"
    velocidad = cuerpo.get('velocidad', 1.0)
    if isinstance(velocidad, bool) or not isinstance(velocidad, (int, float)):
        return None, '`velocidad` debe ser un número'
    if not (LIMITES['velocidad_min'] <= float(velocidad) <= LIMITES['velocidad_max']):
        return None, f"`velocidad` va de {LIMITES['velocidad_min']} a {LIMITES['velocidad_max']}"
    return PedidoDeVoz(texto=texto, voz=voz, velocidad=float(velocidad)), None


def leer_json(bruto: bytes) -> tuple[Any, str | None]:
    if len(bruto) > LIMITES['cuerpo_max_bytes']:
        return None, 'cuerpo demasiado grande'
    try:
        return json.loads(bruto.decode('utf-8')), None
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, 'el cuerpo no es JSON'


def a_wav(muestras: list[float], frecuencia: int = FRECUENCIA) -> bytes:
    """muestras en [-1, 1] → wav PCM 16 bits mono (recorta lo que se pase de rango)"""
    datos = io.BytesIO()
    for m in muestras:
        v = max(-1.0, min(1.0, float(m)))
        datos.write(struct.pack('<h', int(round(v * 32767))))
    pcm = datos.getvalue()
    cab = b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVE'
    cab += b'fmt ' + struct.pack('<IHHIIHH', 16, 1, 1, frecuencia, frecuencia * 2, 2, 16)
    cab += b'data' + struct.pack('<I', len(pcm))
    return cab + pcm


def duracion_s(n_muestras: int, frecuencia: int = FRECUENCIA) -> float:
    return round(n_muestras / frecuencia, 3)
