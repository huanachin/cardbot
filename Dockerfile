# ---------------------------------------------------------
# 1) Build React frontend
# ---------------------------------------------------------
FROM node:22 AS build-frontend

WORKDIR /frontend
COPY frontend-card/package*.json ./
RUN npm ci
COPY frontend-card ./
RUN npm run build

# ---------------------------------------------------------
# 2) Build Kotlin/Spring Boot backend
# ---------------------------------------------------------
FROM gradle:8.14-jdk17 AS build-api

WORKDIR /backend

# Cache dependencies before copying source (faster rebuilds)
COPY backend-card-kt/build.gradle.kts backend-card-kt/settings.gradle.kts ./
COPY backend-card-kt/gradle ./gradle
COPY backend-card-kt/gradlew ./
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon || true

COPY backend-card-kt/src ./src
RUN ./gradlew bootJar --no-daemon -x test

# ---------------------------------------------------------
# 3) Runtime: Nginx (frontend) + JVM (backend) en la misma imagen
# ---------------------------------------------------------
FROM eclipse-temurin:17-jre AS final

RUN apt-get update && apt-get install -y --no-install-recommends nginx && \
    rm -rf /var/lib/apt/lists/*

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
