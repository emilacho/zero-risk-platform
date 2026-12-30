"""22-dic · S4-16 (b) · EL RITMO de la voz fija (CC3 · Lenovo 18:55Z, «opción (b) ampliada»): se aplica DESPUÉS de generar, con ffmpeg `atempo`,
que cambia la velocidad sin cambiar el tono. Entra y sale PCM 16 bits mono a la frecuencia de Chatterbox. Lanza si ffmpeg falla: la cola lo anota como fallo.
"""
from __future__ import annotations

import os
import subprocess

from .logica import FRECUENCIA, RITMO_MAX, RITMO_MIN


def argumentos_de_atempo(ritmo: float, frecuencia: int = FRECUENCIA) -> list[str]:
    """los argumentos de ffmpeg: PCM por la entrada, PCM por la salida, solo `atempo` en medio"""
    if not (RITMO_MIN <= ritmo <= RITMO_MAX):
        raise ValueError(f'ritmo fuera de rango: {ritmo}')
    pcm = ['-f', 's16le', '-ar', str(frecuencia), '-ac', '1']
    return ['-hide_banner', '-loglevel', 'error', *pcm, '-i', 'pipe:0', '-af', f'atempo={ritmo:.4f}', *pcm, 'pipe:1']


def estirar(pcm: bytes, ritmo: float, ffmpeg: str | None = None) -> bytes:
    """el mismo audio a otro ritmo (ritmo 1,1 = 10 % más rápido, mismo tono)"""
    programa = ffmpeg or os.environ.get('VOZ_FIJA_FFMPEG', 'ffmpeg')
    r = subprocess.run([programa, *argumentos_de_atempo(ritmo)], input=pcm, capture_output=True, timeout=120)
    if r.returncode != 0 or not r.stdout:
        raise RuntimeError('ffmpeg no pudo cambiar el ritmo')
    return r.stdout
