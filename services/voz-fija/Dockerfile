# Zero Risk · voz-fija · Railway (Sprint 3 · voz a pedido · CC3 · DALE de Emilio 01-dic 11:11Z · plan aprobado por Lenovo 12:04Z)
#
# La locución con las 4 voces FIJAS de la biblioteca: Chatterbox multilingüe (MIT) lee el texto con la muestra de cada voz.
#  · Las muestras son voces INVENTADAS por Parler-TTS (Apache-2.0) a partir de una descripción: no se clonó a ninguna persona real.
#  · Python 3.11 + torch 2.6.0 de CPU; dependencias con versión Y hash fijos (requirements.txt · `pip --require-hashes`).
#  · Los pesos vienen HORNEADOS con revisión y sha256 fijos (~3,2 GB): al despertar no se baja nada (HF_HUB_OFFLINE=1).
#  · La marca de agua inaudible de Resemble (`perth`) va puesta: si no carga, el motor no arranca (`motor.py`).
#  · Modo que duerme (railway.json · sleepApplication): sin pedidos, no corre ni cobra procesador.
# Medidas (8 vCPU): arranque en frío ~67 s, ~4,7 min por 17 s de voz, 7 GB de memoria; ≈ US$ 0,05 por locución.
# zr-vault `raw/evidencia/2026-12-01-costo-voz-a-pedido/LEEME.md`.

# ── etapa 1 · los pesos, con revisión y sha256 fijos ──
FROM python:3.11-slim-bookworm AS pesos
ARG CHATTERBOX_REV=5bb1f6ee58e50c3b8d408bc82a6d3740c2db6e18
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN set -e; B="https://huggingface.co/ResembleAI/chatterbox/resolve/${CHATTERBOX_REV}"; mkdir -p /pesos/chatterbox; cd /pesos/chatterbox; \
    for f in ve.pt t3_23lang.safetensors s3gen.pt mtl_tokenizer.json conds.pt; do curl -fsSL -o "$f" "$B/$f"; done; \
    printf '%s\n' \
      "4b16d836bc598509860f6fa068165a8bb5e9ac84f05582dfcf278a5a372879f1  ve.pt" \
      "5b2194350053f9fc01544e614d923f1e5c8cd785ba596acc142d3d1d8614908c  t3_23lang.safetensors" \
      "9b9ff07e60b20c136e2b1b3d7563a24604e8d2c4c267888d1ee929dd0151d2a3  s3gen.pt" \
      "e7f9364e2c279b2de19f417a83624d9887532a56daec2ddddac470cc71693253  mtl_tokenizer.json" \
      "6552d70568833628ba019c6b03459e77fe71ca197d5c560cef9411bee9d87f4e  conds.pt" \
      | sha256sum -c -

# ── etapa 2 · el servicio ──
FROM python:3.11-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1 \
    HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 GRADIO_ANALYTICS_ENABLED=False \
    VOZ_FIJA_PESOS=/pesos/chatterbox VOZ_FIJA_MUESTRAS=/app/muestras
WORKDIR /app
COPY requirements.txt .
# pkuseg (lo arrastra chatterbox-tts) solo trae código fuente para Python 3.11: su setup.py importa numpy y Cython y compila C++.
# Por eso: primero numpy y cython (del mismo lock, con su hash), g++ solo durante esta capa, y después el lock completo.
# (10-dic · la primera construcción en Railway falló aquí: «No module named 'numpy'» al preparar pkuseg.)
# 22-dic · S4-16 (b) · ffmpeg para el ritmo (`atempo`, después de generar): se queda en la imagen; g++ se va
RUN set -e; apt-get update; apt-get install -y --no-install-recommends g++ ffmpeg; \
    awk '/^(numpy|cython)==/{f=1} f{print} f && !/\\\r?$/{f=0}' requirements.txt > /tmp/previas.txt; \
    test "$(grep -c '==' /tmp/previas.txt)" = 2; \
    pip install --require-hashes -r /tmp/previas.txt; \
    pip install --require-hashes -r requirements.txt; \
    apt-mark manual libstdc++6 libgomp1 ffmpeg; apt-get purge -y --auto-remove g++; rm -rf /var/lib/apt/lists/* /tmp/previas.txt; \
    python -c "import pkuseg, numpy; assert numpy.__version__ == '1.25.2', numpy.__version__"; \
    ffmpeg -hide_banner -filters | grep -q atempo
COPY --from=pesos /pesos /pesos
COPY muestras ./muestras
RUN printf '%s\n' \
      "8bca9cdf314a60d16d4bdaef3873079791f50d53f3539c0e03c3043917980f7a  muestras/parler-hombre-energico.wav" \
      "640ff7b431a910fb6497c42025903ebf21bd272ef5109039d1a964bcd9111bca  muestras/parler-locutor-grave.wav" \
      "d4b213a19aa1bd8e355ae40b80a2512ffe99f5f258405d89581d730bddffac5b  muestras/parler-mujer-alegre.wav" \
      "13f5cfd4dd123c95551e2a100c9838ab7fb88f1d01590e7d90ed2f5c0e9654a1  muestras/parler-mujer-calma.wav" \
      | sha256sum -c -
COPY voz_fija ./voz_fija
COPY arrancar.py .
RUN useradd --create-home voz
USER voz
# al construir se comprueba que la marca de agua carga en Linux (en Windows no carga: por eso la prueba local la reemplaza)
RUN python -c "import perth; assert perth.PerthImplicitWatermarker is not None, 'perth sin marca de agua'"
CMD ["python", "arrancar.py"]
