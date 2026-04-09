#!/bin/bash
set -e

# Arranca Nginx en segundo plano
nginx

# Arranca Spring Boot en primer plano
exec java \
  -XX:+UseContainerSupport \
  -XX:MaxRAMPercentage=75.0 \
  -jar /app/api/app.jar
