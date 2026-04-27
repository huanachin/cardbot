# ── ARG para invalidar cache de fuentes ──────────────────
# Uso: docker build --build-arg CACHEBUST=$(date +%s) ...
# Sin este ARG, Docker (y ACR remote build) reusan las capas
# COPY de fuentes si los checksums no cambian en su cache.
ARG CACHEBUST=0

# ---------------------------------------------------------
# 1) Build React frontend
# ---------------------------------------------------------
FROM node:22-slim AS build-frontend

WORKDIR /frontend
COPY frontend-card/package*.json ./
RUN npm ci

# ARG después de RUN npm ci: las dependencias se cachean,
# pero cualquier cambio en fuentes invalida desde aquí.
ARG CACHEBUST
COPY frontend-card ./
RUN npm run build

# ---------------------------------------------------------
# 2) Build Kotlin/Spring Boot backend
# ---------------------------------------------------------
FROM gradle:8.14-jdk17 AS build-api

WORKDIR /backend

# Cache de dependencias (solo se invalida si build.gradle.kts cambia)
COPY backend-card-kt/build.gradle.kts backend-card-kt/settings.gradle.kts ./
RUN gradle dependencies --no-daemon

# ARG después de dependencias: invalida la capa de fuentes
ARG CACHEBUST
COPY backend-card-kt/src ./src
RUN gradle bootJar --no-daemon -x test

# ---------------------------------------------------------
# 3) Runtime: Nginx (frontend) + JVM (backend) en la misma imagen
# ---------------------------------------------------------
FROM mcr.microsoft.com/openjdk/jdk:17-ubuntu AS final

RUN apt-get update && apt-get install -y --no-install-recommends nginx && \
    rm -rf /var/lib/apt/lists/* && \
    # Eliminar la config por defecto de nginx para evitar conflictos
    rm -f /etc/nginx/sites-enabled/default && \
    rm -f /etc/nginx/sites-available/default && \
    # Crear directorio para logs de nginx
    mkdir -p /var/log/nginx && \
    # Asegurar que nginx puede escribir su pid
    mkdir -p /run

# Frontend estático
COPY --from=build-frontend /frontend/dist /usr/share/nginx/html

# Configuración nginx
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf

# Backend JAR
COPY --from=build-api /backend/build/libs/*.jar /app/api/app.jar

COPY nginx/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

# Azure Container Apps requiere puerto 8080
EXPOSE 8080

WORKDIR /app
CMD ["/bin/bash", "entrypoint.sh"]
