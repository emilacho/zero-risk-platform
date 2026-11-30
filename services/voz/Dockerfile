# Zero Risk · voz · Railway (Sprint 3 · M5 · CC3 · GO Lenovo 29-nov 12:40)
#
# La locución de las piezas de video con una voz fija por cliente, en NUESTRA máquina (US$ 0 por audio).
#  · Python 3.12 + Kokoro-82M (Apache-2.0) en CPU; dependencias con versión Y hash fijos (requirements.txt · `pip --require-hashes`);
#  · los pesos (modelo + 3 voces en español) vienen HORNEADOS con revisión y sha256 fijos: al correr no se baja nada (HF_HUB_OFFLINE=1);
#  · espeak-ng (GPL-3.0) llega dentro de `espeakng-loader`: lo usa Kokoro para pronunciar el español. Corre en nuestro servicio, no se distribuye;
#  · modo que duerme (railway.json · sleepApplication): sin pedidos, el servidor no corre.
# Prueba de voz que eligió este motor: zr-vault `raw/evidencia/2026-11-29-sprint3-voz/LEEME.md` (0 % de palabras mal oídas en em_alex y ef_dora).
#
# M6b · 30-nov · el KIT SONORO de cada cliente (POST /kit) con earshot v1.0.0 (MIT, Leon Lin), instalación base: sin modelos y sin red.
#  · earshot llega COPIADO de su repositorio fijado al commit (etapa `earshot`): el `earshot` del índice de Python es OTRO proyecto
#    (pykeio/earshot), así que nunca se instala por nombre. Sus dependencias (numba, scipy, soundfile, soxr) van en requirements.txt con hash.
#  · al construir se fabrica un kit de prueba: numba compila una vez y el primer pedido real no espera (~1 min en frío).
# Diseño y medidas: zr-vault `raw/evidencia/2026-11-30-m6-sonido/M6-DISENO-sonido.md`.

# ── etapa 1 · los pesos, con revisión y sha256 fijos ──
FROM python:3.12-slim-bookworm AS pesos
ARG KOKORO_REV=f3ff3571791e39611d31c381e3a41a3af07b4987
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN set -e; B="https://huggingface.co/hexgrad/Kokoro-82M/resolve/${KOKORO_REV}"; mkdir -p /pesos/kokoro/voices; cd /pesos/kokoro; \
    curl -fsSL -o config.json "$B/config.json"; \
    curl -fsSL -o kokoro-v1_0.pth "$B/kokoro-v1_0.pth"; \
    curl -fsSL -o voices/em_alex.pt "$B/voices/em_alex.pt"; \
    curl -fsSL -o voices/ef_dora.pt "$B/voices/ef_dora.pt"; \
    curl -fsSL -o voices/em_santa.pt "$B/voices/em_santa.pt"; \
    printf '%s\n' \
      "5abb01e2403b072bf03d04fde160443e209d7a0dad49a423be15196b9b43c17f  config.json" \
      "496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4  kokoro-v1_0.pth" \
      "5eac53f767c3f31a081918ba531969aea850bed18fe56419b804d642c6973431  voices/em_alex.pt" \
      "d9d69b0f8a2b87a345f269d89639f89dfbd1a6c9da0c498ae36dd34afcf35530  voices/ef_dora.pt" \
      "aa8620cb96cec705823efca0d956a63e158e09ad41aca934d354b7f0778f63cb  voices/em_santa.pt" \
      | sha256sum -c -

# ── etapa 1b · earshot, copiado del repo y verificado por su commit ──
FROM python:3.12-slim-bookworm AS earshot
ARG EARSHOT_REV=7a7f7c5c70d4a763a1eca4b3666af7c77e313f97
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates && rm -rf /var/lib/apt/lists/*
RUN set -e; git init -q /src && cd /src && git remote add origin https://github.com/Leonxlnx/earshot.git; \
    git fetch -q --depth 1 origin "${EARSHOT_REV}" && git checkout -q FETCH_HEAD; \
    test "$(git rev-parse HEAD)" = "${EARSHOT_REV}"; \
    mkdir -p /earshot && cp -r earshot /earshot/earshot && cp LICENSE /earshot/LICENSE-earshot && cp docs/CREDITS_FIT.md /earshot/CREDITS_FIT-earshot.md

# ── etapa 2 · el servicio ──
FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 VOZ_PESOS=/pesos/kokoro \
    EARSHOT_OFFLINE=1 NUMBA_CACHE_DIR=/app/numba-cache PYTHONPATH=/app/terceros
WORKDIR /app
COPY requirements.txt .
RUN pip install --require-hashes -r requirements.txt
COPY --from=pesos /pesos /pesos
COPY --from=earshot /earshot /app/terceros
COPY voz ./voz
COPY arrancar.py .
RUN useradd --create-home voz && mkdir -p /app/numba-cache && chown voz /app/numba-cache
USER voz
# un kit de prueba al construir: deja compilado lo de numba en /app/numba-cache y comprueba que la fábrica corre sin red
RUN python -c "from voz.kit import PedidoDeKit; from voz.fabrica_kit import cargar_fabrica; b = cargar_fabrica()(PedidoDeKit('launch', 0, 'logo_sting/soft_bloom')); assert len(b) > 1000000, len(b)"
CMD ["python", "arrancar.py"]
