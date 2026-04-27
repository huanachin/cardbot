# Despliegue en Azure — NTT Card Voice Assistant

Guia paso a paso para desplegar la aplicacion (backend Kotlin/Spring Boot + frontend React) en **Azure Container Apps** usando Docker y Azure CLI.

## Arquitectura del contenedor

```
              Puerto 8080 (publico)
                     |
                  [Nginx]
                  /     \
    /api/* /ws         /*  (SPA)
        |                  |
   Spring Boot :5001    React (dist/)
```

Una sola imagen Docker con 3 etapas de build:
1. **Node 22** — Compila el frontend React (`npm run build`)
2. **Gradle 8.14 + JDK 17** — Compila el backend Kotlin (`./gradlew bootJar`)
3. **Eclipse Temurin 17 JRE + Nginx** — Runtime final

---

## Requisitos previos

| Herramienta | Version minima | Instalacion |
|-------------|----------------|-------------|
| Azure CLI | 2.60+ | [docs.microsoft.com/cli/azure/install-azure-cli](https://docs.microsoft.com/cli/azure/install-azure-cli) |
| Docker | 24+ | [docs.docker.com/get-docker](https://docs.docker.com/get-docker) |
| Cuenta Azure | Con suscripcion activa | [portal.azure.com](https://portal.azure.com) |

Servicios Azure necesarios:
- **Azure OpenAI** (modelo `gpt-realtime` y `gpt-5-nano` desplegados)
- **Azure AI Services** con Voice Live habilitado
- **Azure Container Registry** (ACR)
- **Azure Container Apps** Environment

---

## Paso 1 — Variables de entorno

Crea un archivo `.env` en la raiz del proyecto (NO commitear):

```bash
# .env (raiz del proyecto)
OPENAI_API_KEY=<tu_azure_openai_api_key>
OPENAI_ENDPOINT=https://<tu-recurso>.services.ai.azure.com/openai/v1/
VOICELIVE_API_KEY=<tu_azure_voicelive_api_key>
VOICELIVE_ENDPOINT=https://<tu-recurso>.services.ai.azure.com/voice-live/realtime
GEMINI_API_KEY=<tu_gemini_api_key_o_vacio>
```

> **Nota:** `OPENAI_API_KEY` y `VOICELIVE_API_KEY` suelen ser la misma key si ambos servicios estan bajo el mismo recurso Azure AI Services.

---

## Paso 2 — Build de la imagen Docker (local)

```bash
# Build normal (usa cache de Docker para dependencias, pero recompila fuentes)
docker build --build-arg CACHEBUST=$(date +%s) -t nttcard-agent:latest -f Dockerfile .
```

> **Importante:** El argumento `CACHEBUST` invalida la cache de Docker a partir de las capas
> de fuentes (COPY src), asegurando que siempre compile con el codigo mas reciente.
> Las dependencias (npm ci, gradlew dependencies) siguen cacheadas para builds rapidos.
>
> Si necesitas un build completamente limpio (incluyendo dependencias):
> ```bash
> docker build --no-cache -t nttcard-agent:latest -f Dockerfile .
> ```

Esto ejecuta el multi-stage build:
- Etapa 1: `npm ci && npm run build` (frontend)
- Etapa 2: `./gradlew bootJar` (backend, sin tests)
- Etapa 3: Copia dist + JAR + nginx config en imagen final

### Verificar localmente

```bash
docker run --rm -p 8080:8080 \
  --env-file .env \
  nttcard-agent:latest
```

Abre [http://localhost:8080](http://localhost:8080) para verificar. La API responde en [http://localhost:8080/api/cards](http://localhost:8080/api/cards).

---

## Paso 3 — Login en Azure

```bash
# Login interactivo
az login

# Seleccionar suscripcion (si tienes varias)
az account set --subscription "<NOMBRE_O_ID_SUSCRIPCION>"
```

---

## Paso 4 — Crear grupo de recursos

```bash
RESOURCE_GROUP="rgnttcard"
LOCATION="eastus"

az group create \
  --name $RESOURCE_GROUP \
  --location $LOCATION
```

---

## Paso 5 — Crear Azure Container Registry (ACR)

```bash
ACR_NAME="acrnttcard"   # Debe ser unico globalmente, solo minusculas y numeros

az acr create \
  --resource-group $RESOURCE_GROUP \
  --name $ACR_NAME \
  --sku Basic \
  --admin-enabled true
```

### Obtener credenciales del ACR

```bash
az acr credential show --name $ACR_NAME
# Anota: username y password
```

---

## Paso 6 — Push de la imagen al ACR

```bash
# Login de Docker al ACR
az acr login --name $ACR_NAME

# Tag de la imagen
docker tag nttcard-agent:latest ${ACR_NAME}.azurecr.io/nttcard-agent:latest

# Push
docker push ${ACR_NAME}.azurecr.io/nttcard-agent:latest
```

### Alternativa: build remoto en ACR (sin Docker local)

```bash
az acr build \
  --registry $ACR_NAME \
  --image nttcard-agent:latest \
  --file Dockerfile \
  --build-arg CACHEBUST=$(date +%s) \
  --platform linux/amd64 \
  .

---

## Paso 7 — Crear Container Apps Environment

```bash
ENVIRONMENT_NAME="cae-nttcard"

az containerapp env create \
  --name $ENVIRONMENT_NAME \
  --resource-group $RESOURCE_GROUP \
  --location $LOCATION
```

---

## Paso 8 — Desplegar Container App

```bash
APP_NAME="nttcard-agent"

az containerapp create \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --environment $ENVIRONMENT_NAME \
  --image ${ACR_NAME}.azurecr.io/nttcard-agent:latest \
  --registry-server ${ACR_NAME}.azurecr.io \
  --registry-username $(az acr credential show --name $ACR_NAME --query username -o tsv) \
  --registry-password $(az acr credential show --name $ACR_NAME --query "passwords[0].value" -o tsv) \
  --target-port 8080 \
  --ingress external \
  --transport http \
  --cpu 1 \
  --memory 2Gi \
  --min-replicas 1 \
  --max-replicas 5 \
  --env-vars \
    OPENAI_API_KEY="<tu_azure_openai_api_key>" \
    OPENAI_ENDPOINT="https://<tu-recurso>.services.ai.azure.com/openai/v1/" \
    VOICELIVE_API_KEY="<tu_azure_voicelive_api_key>" \
    VOICELIVE_ENDPOINT="https://<tu-recurso>.services.ai.azure.com/voice-live/realtime" \
    GEMINI_API_KEY="<tu_gemini_api_key>"
```

> **Importante:** Para secretos en produccion, usa `secretref:` con Azure Key Vault en vez de env vars en texto plano. Ver seccion "Secretos con Key Vault" mas abajo.

---

## Paso 9 — Obtener la URL publica

```bash
az containerapp show \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --query "properties.configuration.ingress.fqdn" \
  -o tsv
```

La aplicacion estara disponible en `https://<fqdn>`.

---

## Paso 10 — Verificar el despliegue

```bash
# Health check
curl https://<fqdn>/api/

# Debe responder: "Card Backend — Up and running!"

# Verificar datos
curl https://<fqdn>/api/cards | jq '.[0].name'
curl https://<fqdn>/api/projects | jq '.[0].name'

# Ver logs en tiempo real
az containerapp logs show \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --follow
```

---

## Actualizaciones posteriores

Para desplegar una nueva version:

> **Importante:** Usamos un tag unico (`IMAGE_TAG`) por cada despliegue en vez de `:latest`.
> Cuando usas siempre `:latest`, Azure Container Apps puede no hacer pull de la imagen nueva
> porque la referencia de imagen no cambio. Un tag unico fuerza un nuevo pull en cada deploy.

```bash
# Tag unico basado en timestamp (garantiza que Azure haga pull de la imagen nueva)
IMAGE_TAG=$(date +%Y%m%d-%H%M%S)

# 1. Re-build (CACHEBUST invalida cache de fuentes, recompila siempre)
docker build --build-arg CACHEBUST=$(date +%s) \
  -t nttcard-agent:${IMAGE_TAG} -f Dockerfile .

# 2. Tag + Push
docker tag nttcard-agent:${IMAGE_TAG} ${ACR_NAME}.azurecr.io/nttcard-agent:${IMAGE_TAG}
docker push ${ACR_NAME}.azurecr.io/nttcard-agent:${IMAGE_TAG}

# 3. Desplegar nueva revision (tag unico fuerza pull)
az containerapp update \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --image ${ACR_NAME}.azurecr.io/nttcard-agent:${IMAGE_TAG}
```

O con build remoto en un solo paso:

```bash
IMAGE_TAG=$(date +%Y%m%d-%H%M%S)
ACR_NAME=acrnttcard

az acr build \
  --registry $ACR_NAME \
  --image nttcard-agent:${IMAGE_TAG} \
  --file Dockerfile \
  --build-arg CACHEBUST=$(date +%s) \
  --platform linux/amd64 \
  . \
&& az containerapp update \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --image ${ACR_NAME}.azurecr.io/nttcard-agent:${IMAGE_TAG}
```

---

## Secretos con Key Vault (produccion)

En vez de pasar secrets como env vars en texto plano, usa Azure Key Vault:

```bash
# 1. Crear Key Vault
KV_NAME="kv-nttcard"
az keyvault create \
  --name $KV_NAME \
  --resource-group $RESOURCE_GROUP \
  --location $LOCATION

# 2. Guardar secretos
az keyvault secret set --vault-name $KV_NAME --name "openai-api-key" --value "<tu_key>"
az keyvault secret set --vault-name $KV_NAME --name "voicelive-api-key" --value "<tu_key>"
az keyvault secret set --vault-name $KV_NAME --name "gemini-api-key" --value "<tu_key>"

# 3. Habilitar identidad administrada en la Container App
az containerapp identity assign \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --system-assigned

# 4. Obtener el principalId
PRINCIPAL_ID=$(az containerapp identity show \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --query principalId -o tsv)

# 5. Dar acceso de lectura de secretos
az keyvault set-policy \
  --name $KV_NAME \
  --object-id $PRINCIPAL_ID \
  --secret-permissions get list

# 6. Configurar secrets en Container App
az containerapp secret set \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --secrets \
    openai-api-key=keyvaultref:https://${KV_NAME}.vault.azure.net/secrets/openai-api-key,identityref:system \
    voicelive-api-key=keyvaultref:https://${KV_NAME}.vault.azure.net/secrets/voicelive-api-key,identityref:system \
    gemini-api-key=keyvaultref:https://${KV_NAME}.vault.azure.net/secrets/gemini-api-key,identityref:system

# 7. Vincular secrets a env vars
az containerapp update \
  --name $APP_NAME \
  --resource-group $RESOURCE_GROUP \
  --set-env-vars \
    OPENAI_API_KEY=secretref:openai-api-key \
    VOICELIVE_API_KEY=secretref:voicelive-api-key \
    GEMINI_API_KEY=secretref:gemini-api-key
```

---

## Despliegue con Azure Developer CLI (azd)

El proyecto tambien incluye `azure.yaml` para desplegar con `azd`:

```bash
# Instalar azd
curl -fsSL https://aka.ms/install-azd.sh | bash

# Inicializar entorno
azd env new dev

# Configurar variables
azd env set OPENAI_API_KEY "<tu_key>"
azd env set VOICELIVE_API_KEY "<tu_key>"
azd env set GEMINI_API_KEY "<tu_key>"

# Provisionar infra + desplegar (un solo comando)
azd up
```

> Requiere que existan los archivos Terraform en `infra/` y los tfvars por entorno en `infra/params/`.

---

## Estructura de archivos relevantes

```
poc-card/
├── Dockerfile                     # Multi-stage build (Node + Gradle + JRE+Nginx)
├── .dockerignore                  # Exclusiones para el contexto Docker
├── azure.yaml                     # Config azd (Azure Developer CLI)
├── nginx/
│   ├── nginx.conf                 # Reverse proxy :8080 → :5001 + SPA
│   └── entrypoint.sh              # Inicia nginx + java
├── backend-card-kt/
│   ├── build.gradle.kts           # Spring Boot 3.4.4 + Kotlin 2.1.20
│   ├── .env.local                 # Variables locales (NO commitear)
│   └── src/main/resources/
│       ├── application.yml        # Config del backend (lee env vars)
│       └── data.json              # Catalogo de tarjetas y proyectos
└── frontend-card/
    ├── package.json               # React 19 + Vite 7
    └── vite.config.ts             # Proxy dev → localhost:5001
```

---

## Troubleshooting

| Problema | Solucion |
|----------|----------|
| `403` al acceder | Verifica que ingress sea `external` y target-port `8080` |
| WebSocket no conecta | Container Apps soporta WS sobre HTTP. Verifica que `transport` sea `http` (no `http2`) |
| Audio no funciona | Verifica `VOICELIVE_API_KEY` y `VOICELIVE_ENDPOINT`. El modelo `gpt-realtime` debe estar desplegado en tu recurso Azure AI |
| Build falla en Gradle | Asegurate que el JDK en el Dockerfile sea 17 (match con `build.gradle.kts`) |
| `npm ci` falla | Verifica que `package-lock.json` exista en `frontend-card/` |
| Imagen muy grande | La imagen final usa JRE (no JDK) + nginx. Espera ~350-450MB |
| Logs sin output | Agrega `--follow` al comando de logs o revisa en Azure Portal > Container App > Log stream |
