"""EL KIT SONORO de un cliente (Sprint 3 · M6b · CC3): validar el pedido, armar el kit y empaquetar las tomas. Solo biblioteca estándar:
se prueba sin earshot (las pruebas corren con `python -m unittest`). La fabricación real vive en `fabrica_kit.py` y se carga en el arranque.

Un kit = un sonido fijo por PAPEL (whoosh.short, hit, pop… y `logo`), fabricado UNA vez por cliente con earshot v1.0.0 `7a7f7c5` (MIT, sin
modelos ni red) y guardado por la plataforma. La misma (estilo, semilla, logo) da los mismos archivos byte a byte: el cliente suena siempre igual.
Los papeles son los de `src/lib/oficina/video/sonido.ts` (`PAPELES_DEL_KIT`); la mezcla los ubica con las medidas del lock (bed_db, offset_ms…).
Diseño: zr-vault raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md
"""
from __future__ import annotations

import io
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

#: los estilos de kit de earshot (kit init --preset)
ESTILOS = ('launch', 'calm', 'crisp', 'minimal')
#: los logos sonoros del banco de earshot (1,6–2,1 s): el cliente elige uno y queda fijo
LOGOS = ('logo_sting/soft_bloom', 'logo_sting/reverse_bloom', 'logo_sting/spark', 'logo_sting/whoosh_glass', 'logo_sting/zip_ping')
LOGO_POR_OMISION = 'logo_sting/soft_bloom'
#: la semilla 0 deja las tomas «de fábrica» de earshot; otra semilla da otras tomas (cada cliente la suya)
SEMILLA_MAX = 1_000_000
#: el papel del logo sonoro dentro del kit (el preset no lo trae)
PAPEL_LOGO = 'logo'
#: un zip de kit no pasa de esto (72 tomas cortas ≈ 6 MB)
ZIP_MAX_BYTES = 40 * 1024 * 1024
#: fecha fija dentro del zip: mismo kit, mismos bytes
FECHA_DEL_ZIP = (2026, 11, 30, 0, 0, 0)


@dataclass(frozen=True)
class PedidoDeKit:
    estilo: str
    semilla: int
    logo: str


def validar_pedido_kit(cuerpo: Any) -> tuple[PedidoDeKit | None, str | None]:
    """(pedido, None) si sirve; (None, motivo) si no. Nunca lanza."""
    if not isinstance(cuerpo, dict):
        return None, 'el pedido debe ser un objeto JSON'
    estilo = cuerpo.get('estilo', 'launch')
    if estilo not in ESTILOS:
        return None, f"estilo desconocido: usa uno de {', '.join(ESTILOS)}"
    semilla = cuerpo.get('semilla', 0)
    if isinstance(semilla, bool) or not isinstance(semilla, int) or not (0 <= semilla <= SEMILLA_MAX):
        return None, f'`semilla` es un entero de 0 a {SEMILLA_MAX}'
    logo = cuerpo.get('logo', LOGO_POR_OMISION)
    if logo not in LOGOS:
        return None, f"logo desconocido: usa uno de {', '.join(LOGOS)}"
    return PedidoDeKit(estilo=estilo, semilla=semilla, logo=logo), None


def armar_kit(base: dict, pedido: PedidoDeKit) -> dict:
    """el kit del cliente a partir del kit del estilo (lo que da `earshot kit init`): cada papel encendido con la semilla del cliente
    (0 = la de fábrica), y el papel `logo` con el logo elegido. No toca `base`."""
    roles_base = base.get('roles')
    if not isinstance(roles_base, dict):
        raise ValueError('el kit del estilo no trae papeles')
    roles: dict[str, Any] = {}
    for papel, spec in roles_base.items():
        if spec is None:  # el estilo lo deja apagado (p. ej. `suck`)
            roles[papel] = None
            continue
        nuevo = dict(spec)
        if pedido.semilla:
            nuevo['seed'] = pedido.semilla
        roles[papel] = nuevo
    if PAPEL_LOGO in roles:
        raise ValueError(f'el kit del estilo ya trae un papel «{PAPEL_LOGO}»')
    roles[PAPEL_LOGO] = {'sound': pedido.logo, 'takes': 1, 'align': 'onset', **({'seed': pedido.semilla} if pedido.semilla else {})}
    return {**base, 'roles': roles}


def empaquetar(carpeta: Path) -> bytes:
    """las tomas (.wav) y el lock (kit.lock.json) de la carpeta, en un zip con orden y fecha fijos (mismo kit = mismos bytes)"""
    nombres = sorted(p.name for p in carpeta.iterdir() if p.is_file() and (p.suffix == '.wav' or p.name == 'kit.lock.json'))
    if 'kit.lock.json' not in nombres:
        raise ValueError('falta kit.lock.json: el kit no se fabricó')
    datos = io.BytesIO()
    with zipfile.ZipFile(datos, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for n in nombres:
            info = zipfile.ZipInfo(n, date_time=FECHA_DEL_ZIP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, (carpeta / n).read_bytes())
    b = datos.getvalue()
    if len(b) > ZIP_MAX_BYTES:
        raise ValueError('el kit pasa del tamaño máximo')
    return b
