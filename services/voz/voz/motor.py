"""EL MOTOR real: Kokoro-82M (Apache-2.0) en CPU, con los pesos HORNEADOS en la imagen (`/pesos/kokoro`, revisión y sha256 fijos en el
Dockerfile). Se carga UNA vez al arrancar; no baja nada al correr (HF_HUB_OFFLINE=1)."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Sequence

from .logica import VOCES

PESOS = Path(os.environ.get('VOZ_PESOS', '/pesos/kokoro'))


def cargar_motor():
    import numpy as np
    from kokoro import KModel, KPipeline

    modelo = KModel(repo_id='hexgrad/Kokoro-82M', config=str(PESOS / 'config.json'), model=str(PESOS / 'kokoro-v1_0.pth')).eval()
    tubo = KPipeline(lang_code='e', repo_id='hexgrad/Kokoro-82M', model=modelo)
    voces = {v: str(PESOS / 'voices' / f'{v}.pt') for v in VOCES}
    for v, ruta in voces.items():
        if not Path(ruta).is_file():
            raise FileNotFoundError(f'falta la voz horneada {v}')

    def hablar(texto: str, voz: str, velocidad: float) -> Sequence[float]:
        partes = [r.audio.numpy() for r in tubo(texto, voice=voces[voz], speed=velocidad) if r.audio is not None]
        return np.concatenate(partes).tolist() if partes else []

    return hablar
