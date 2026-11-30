"""LA FÁBRICA real del kit sonoro (Sprint 3 · M6b · CC3): earshot v1.0.0 `7a7f7c5` (MIT, autor Leon Lin), instalación base, sin modelos ni red.

OJO: el paquete `earshot` del índice público de Python es OTRO proyecto (pykeio/earshot, un detector de voz). Aquí earshot llega copiado desde
su repositorio fijado al commit (Dockerfile, etapa `earshot`), nunca con `pip install earshot`.
Se importa solo en el arranque real: las pruebas usan una fábrica falsa.
"""
from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path

from .kit import PedidoDeKit, armar_kit, empaquetar

#: el commit de earshot que va en la imagen (Dockerfile · EARSHOT_REV); `/salud` lo dice
EARSHOT_REV = '7a7f7c5c70d4a763a1eca4b3666af7c77e313f97'


def cargar_fabrica():
    """(pedido) → bytes del zip. Lanza si earshot no está: el servicio no arranca a medias."""
    os.environ.setdefault('EARSHOT_OFFLINE', '1')
    from earshot.forge.kit import kit_init, kit_render  # noqa: E402 · solo en el arranque real

    def fabricar(pedido: PedidoDeKit) -> bytes:
        with tempfile.TemporaryDirectory() as d:
            raiz = Path(d)
            base = kit_init(pedido.estilo, str(raiz / 'estilo.json'), force=True)['kit']
            kit = armar_kit(base, pedido)
            ruta = raiz / 'kit.json'
            ruta.write_text(json.dumps(kit, ensure_ascii=False), encoding='utf-8')
            salida = raiz / 'tomas'
            kit_render(str(ruta), str(salida), force=True)
            return empaquetar(salida)

    return fabricar
