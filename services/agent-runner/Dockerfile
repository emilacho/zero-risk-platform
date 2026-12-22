# Zero Risk · agent-runner · Railway deployment
#
# Multi-stage build · Node 22 runtime + Python 3.11 + Pipeboard meta-ads-mcp
# (BSL 1.1 · `pipeboard-co/meta-ads-mcp` · spike validated 2026-05-18 ·
# vault `zr-vault/raw/qa/2026-05-18-pipeboard-mcp-spike-verdict.md`).
#
# Brazo 3 wire-in · agent-sdk-runner spawns `meta-ads-mcp` stdio MCP server
# when invoked for Meta-related agent slugs (media-buyer · paid_social ·
# instagram-curator · social-media-strategist · community-manager) ·
# auth via META_ACCESS_TOKEN env var (System User Token canonical).
#
# Migrated from RAILPACK auto-build to explicit Dockerfile so we can pin
# both Node + Python toolchains. Previous build command lived in
# railway.json (`pnpm install --frozen-lockfile=false`).

FROM node:22-bookworm-slim

# ─── System deps · Python 3.11 + pip + uv ─────────────────────────────
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 \
        python3-pip \
        python3-venv \
        ca-certificates \
        curl \
        ffmpeg \
        libegl1 \
        libgles2 \
    && rm -rf /var/lib/apt/lists/* \
    && ffmpeg -hide_banner -version | head -1
# ffmpeg (paquete oficial de Debian · 11-nov OK Lenovo 16:58): el unidor de video plano por plano (`src/lib/video-unir.ts`)
# libegl1 + libgles2: el ojo (mediapipe) abre libEGL.so.1 y libGLESv2.so.2 al cargar el segmentador, aunque corra en CPU.
# Son las únicas librerías del sistema que piden los .so del venv del ojo y que la imagen slim no trae (revisado por DT_NEEDED).

# ─── DeepFilterNet (S4-14 (2) · Emilio 18:09Z, vía Lenovo 22-dic 18:24Z) ───
# Limpia la voz de las tomas que graba el cliente (`src/lib/video-limpiar-voz.ts`, POST /video/limpiar-voz). MIT/Apache (código y pesos), sin GPU.
# Versión fijada por su huella: si el archivo publicado cambiara, la construcción falla aquí, y el código la vuelve a comprobar antes de cada uso.
RUN curl -fsSL -o /usr/local/bin/deep-filter https://github.com/Rikorose/DeepFilterNet/releases/download/v0.5.6/deep-filter-0.5.6-x86_64-unknown-linux-musl \
    && echo "70775e251eee44c0f2451a1e833326cf8bcbbe304d3e7cd12851e6fce72ef7da  /usr/local/bin/deep-filter" | sha256sum -c - \
    && chmod 755 /usr/local/bin/deep-filter \
    && /usr/local/bin/deep-filter --version

# Astral `uv` for fast Python tool installs (used by meta-ads-mcp).
RUN curl -LsSf https://astral.sh/uv/install.sh | sh \
    && mv /root/.local/bin/uv /usr/local/bin/uv

# ─── Pipeboard Meta Ads MCP · stdio server ────────────────────────────
# Pin to a known-good version · upgrade in a separate canon-update PR.
# `uv tool install` puts the `meta-ads-mcp` executable on PATH at
# /root/.local/bin/meta-ads-mcp which we promote to /usr/local/bin/.
RUN uv tool install meta-ads-mcp==1.0.104 \
    && ln -sf /root/.local/bin/meta-ads-mcp /usr/local/bin/meta-ads-mcp \
    && meta-ads-mcp --help > /dev/null 2>&1 || true

# ─── El ojo (M12 · GO Lenovo 07-dic, «dale» de Emilio) ────────────────
# Separa a la persona del fondo y ubica la cara (`ojo/ojo.py` + `src/lib/video-ojo.ts`). Local, sin proveedores.
#  · python 3.12 propio (versión fija, vía uv): contourpy fija no tiene rueda para el 3.11 de Debian;
#  · librerías con lista COMPLETA y fija (`ojo/requirements.txt`) instaladas con --no-deps (cv2 sin pantalla);
#  · modelos HORNEADOS con sha256 fijo (los de `ojo/LEEME.md`): al correr no se baja nada.
ENV UV_PYTHON_INSTALL_DIR=/opt/uv-python \
    PYTHON_PATH=/opt/ojo/venv/bin/python \
    OJO_MODELOS=/opt/ojo/modelos
ARG OJO_PYTHON=3.12.13
ARG OJO_MULTICLASE_SHA256=c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0
ARG OJO_FINO_SHA256=5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333
RUN mkdir -p /opt/ojo/modelos \
    && curl -fsSL -o /opt/ojo/modelos/selfie_multiclass_256x256.tflite \
        "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite" \
    && curl -fsSL -o /opt/ojo/modelos/birefnet-general-lite.onnx \
        "https://github.com/danielgatis/rembg/releases/download/v0.0.0/BiRefNet-general-bb_swin_v1_tiny-epoch_232.onnx" \
    && echo "${OJO_MULTICLASE_SHA256}  /opt/ojo/modelos/selfie_multiclass_256x256.tflite" | sha256sum -c - \
    && echo "${OJO_FINO_SHA256}  /opt/ojo/modelos/birefnet-general-lite.onnx" | sha256sum -c -
COPY ojo/requirements.txt /opt/ojo/requirements.txt
RUN uv python install "${OJO_PYTHON}" \
    && uv venv --python "${OJO_PYTHON}" /opt/ojo/venv \
    && uv pip install --python /opt/ojo/venv/bin/python --no-deps --no-cache -r /opt/ojo/requirements.txt

# ─── pnpm + Node deps ──────────────────────────────────────────────────
RUN corepack enable && corepack prepare pnpm@9.15.4 --activate

WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile=false

# ─── Application source ────────────────────────────────────────────────
COPY tsconfig.json ./
COPY src ./src
COPY ojo ./ojo

# Prueba del ojo AL CONSTRUIR: 3 cuadros sintéticos en modo rápido y fino, con fondo. Si algo falta (librería, modelo,
# códec de ffmpeg), la imagen NO se construye y el corredor vivo sigue como está.
RUN mkdir -p /tmp/ojo-prueba \
    && ffmpeg -hide_banner -loglevel error -f lavfi -i testsrc2=size=360x640:rate=30 -frames:v 3 -pix_fmt yuv420p /tmp/ojo-prueba/clip.mp4 \
    && for modo in rapido fino; do \
        "$PYTHON_PATH" -I ojo/ojo.py /tmp/ojo-prueba/clip.mp4 /tmp/ojo-prueba/$modo \
          "{\"modo\":\"$modo\",\"modelos\":{\"multiclase\":\"$OJO_MODELOS/selfie_multiclass_256x256.tflite\",\"fino\":\"$OJO_MODELOS/birefnet-general-lite.onnx\"},\"ffmpeg\":\"ffmpeg\",\"fondo\":\"#3a4c9a\"}" \
          || exit 1; \
        for f in mascara.mp4 persona.webm caras.json medidas.json sobre-fondo.mp4; do test -s /tmp/ojo-prueba/$modo/$f || exit 1; done; \
        grep -q '"cuadros": 3' /tmp/ojo-prueba/$modo/medidas.json || exit 1; \
        cat /tmp/ojo-prueba/$modo/medidas.json; \
      done \
    && rm -rf /tmp/ojo-prueba

ENV NODE_ENV=production
EXPOSE 3000

# Health check matches railway.json `/health` path.
HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:3000/health || exit 1

CMD ["pnpm", "start"]
