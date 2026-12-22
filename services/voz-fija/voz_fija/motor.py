"""EL MOTOR real: Chatterbox multilingüe 0.1.4 (MIT) en CPU, con los pesos HORNEADOS en la imagen (`/pesos/chatterbox`, revisión y sha256 fijos
en el Dockerfile) y las muestras de las 4 voces en `/app/muestras`. Se carga UNA vez al arrancar; no baja nada al correr (HF_HUB_OFFLINE=1).

Mismos ajustes que el estudio del 30-nov (`gen_chatterbox.py`): español, exaggeration 0,5, cfg_weight 0,5 y semilla fija por locución,
así el mismo texto con la misma voz suena igual. 22-dic · S4-16 (b): el idioma y la exaggeration vienen del pedido (por omisión, esos mismos). La marca de agua inaudible de Resemble (`perth`) va PUESTA: si no carga, el motor no arranca.
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Sequence

from .logica import IDIOMA, VOCES

PESOS = Path(os.environ.get('VOZ_FIJA_PESOS', '/pesos/chatterbox'))
MUESTRAS = Path(os.environ.get('VOZ_FIJA_MUESTRAS', '/app/muestras'))
SEMILLA = 7


def cargar_motor():
    import perth
    import torch

    if perth.PerthImplicitWatermarker is None:
        raise RuntimeError('la marca de agua (perth) no cargó: el servicio no arranca sin ella')
    hilos = int(os.environ.get('VOZ_FIJA_HILOS', '0') or 0)
    if hilos > 0:
        torch.set_num_threads(hilos)
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS

    # s3gen.pt se guardó en GPU y chatterbox 0.1.4 lo carga sin map_location: en una máquina sin CUDA falla al arrancar
    # (10-dic · Railway, despliegue 29eb28fc). Solo mientras se cargan los pesos, todo torch.load va a CPU; después se restaura.
    carga = torch.load
    torch.load = lambda *a, **k: carga(*a, **{**k, 'map_location': torch.device('cpu')})
    try:
        modelo = ChatterboxMultilingualTTS.from_local(PESOS, 'cpu')
    finally:
        torch.load = carga
    muestras = {v: str(MUESTRAS / archivo) for v, archivo in VOCES.items()}
    for v, ruta in muestras.items():
        if not Path(ruta).is_file():
            raise FileNotFoundError(f'falta la muestra horneada de {v}')

    def hablar(texto: str, voz: str, idioma: str = IDIOMA, exaggeration: float = 0.5) -> Sequence[float]:
        torch.manual_seed(SEMILLA)
        wav = modelo.generate(texto, language_id=idioma, audio_prompt_path=muestras[voz], exaggeration=exaggeration, cfg_weight=0.5)
        return wav.squeeze(0).numpy().tolist()

    return hablar
