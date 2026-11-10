# syntax=docker/dockerfile:1

# ==========================================
# Etapa 1: Construcción (builder)
# ==========================================
FROM oven/bun:1-alpine AS builder

WORKDIR /app

# Capa de dependencias: copiar únicamente manifiestos para maximizar caché de capas
COPY package.json bun.lock ./

# Instalar dependencias utilizando BuildKit cache mount para acelerar re-builds
# (el caché de Bun persiste entre builds y solo se invalida si cambian los manifiestos)
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

# Copiar código fuente respetando las exclusiones de .dockerignore
COPY . .

# Argumentos de construcción consumidos por Vite durante el build
ARG VITE_TRACCAR_URL
ENV VITE_TRACCAR_URL=$VITE_TRACCAR_URL

# Construir los artefactos de producción (tsc && vite build -> dist)
RUN bun run build

# ==========================================
# Etapa 2: Dependencias de producción (sin devDependencies)
# ==========================================
FROM oven/bun:1-alpine AS deps
WORKDIR /app
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --production --ignore-scripts

# ==========================================
# Etapa 3: Servidor único (Bun): panel React + API de reportes + proxy a Traccar
# ==========================================
FROM oven/bun:1-alpine AS runner

LABEL maintainer="Perifoneo Team"
LABEL description="Perifoneo Panel: SPA + API de reportes (Bun)"

# Fuentes para dibujar la fecha en los mapas (Liberation Serif = Times New Roman)
RUN apk add --no-cache fontconfig font-liberation

WORKDIR /app
COPY --from=deps    /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY server ./server
COPY public/plantilla_informe_base.docx ./public/plantilla_informe_base.docx

# Configuración en tiempo de ejecución (define las claves reales en Dokploy)
ENV PORT=3000 \
    DB_HOST=mysql-perifoneo \
    DB_PORT=3306 \
    DB_NAME=traccar \
    TRACCAR_URL=http://traccar-perifoneo:8082 \
    DIST_DIR=/app/dist \
    TILES_CACHE_DIR=/app/.cache/tiles
# DB_USER, DB_PASSWORD y CARTO_KEY: variables de entorno secretas (no van en la imagen)

RUN mkdir -p /app/.cache && chown -R bun:bun /app/.cache
USER bun

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/health || exit 1

CMD ["bun", "server/index.ts"]
