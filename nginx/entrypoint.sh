#!/bin/bash
set -e

echo "[entrypoint] Starting nginx..."
nginx

# Cuando Java (PID 1 via exec) reciba SIGTERM de Azure Container Apps,
# el trap se ejecuta antes de que el proceso termine, dando tiempo
# a nginx de cerrar conexiones activas limpiamente.
trap 'echo "[entrypoint] Shutting down nginx..."; nginx -s quit' EXIT

echo "[entrypoint] Starting Spring Boot..."
exec java \
  -XX:+UseContainerSupport \
  -XX:MaxRAMPercentage=75.0 \
  -Djava.security.egd=file:/dev/./urandom \
  -jar /app/api/app.jar
