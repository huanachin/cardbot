# NTT Card — POC Asistente Bancario con IA de Voz

## Descripción General

Prueba de concepto de una plataforma bancaria para **NTT Data** con asistente virtual de voz integrado. El sistema permite explorar un catálogo de **tarjetas bancarias** (débito y crédito) y **proyectos inmobiliarios** con financiamiento, interactuando mediante voz con Camila, la asesora virtual del NTT Card.

---

## Características Principales

### Asistente de Voz (Camila)
- Conversación en tiempo real con **Azure AI Voice Live**
- Español (`es-PE-CamilaNeural`) con detección automática de turnos (VAD)
- Function calling: navega la UI, muestra catálogos, gestiona solicitudes por voz

### Tarjetas Bancarias
- Catálogo de tarjetas débito y crédito (Visa / Mastercard)
- Búsqueda full-text con **Apache Lucene** (in-memory)
- Filtros: categoría, red, costo anual, cashback, novedades
- Personalización visual de tarjeta con **Google Gemini** (edición de imagen por IA)

### Proyectos Inmobiliarios
- Catálogo de departamentos y casas con financiamiento BCP
- Búsqueda y filtros: distrito, precio, dormitorios, baños, área, estado, tipo
- Navegación de detalle por voz

### Gestión de Solicitudes
- Carrito de solicitudes (añadir/eliminar tarjetas por voz o UI)
- Historial de solicitudes por sesión

---

## Estructura del Proyecto

```
poc-card/
├── frontend-card/          # SPA React + TypeScript + Vite
│   └── src/
│       ├── components/     # AzVoiceAssistant, Header, modales, tarjetas
│       ├── pages/          # Home, CardList, CardDetail, ProjectList, ProjectDetail, Cart, Orders
│       ├── hooks/          # useCards, useProjects
│       ├── context/        # CartContext, UserContext
│       ├── utils/          # types.ts, audioStreamer.ts
│       ├── llm/            # editImageFromSource.ts
│       └── themes/         # sistema de temas
│
├── backend-card-kt/        # API Kotlin + Spring Boot 3.4
│   └── src/main/kotlin/com/ntt/cardbackend/
│       ├── config/         # AppConfig, propiedades (OpenAI, VoiceLive, Gemini, WS)
│       ├── controller/     # ImageEditController
│       ├── websocket/      # AudioStreamHandler
│       ├── voice/          # AzureVoiceLiveBridge
│       ├── service/        # CardServiceFunctions, CardInventoryProvider, ProjectInventoryProvider, GeminiImageEditService
│       ├── provider/       # interfaces RealtimeVoiceBridge, ToolExecutor, ImageEditProvider
│       └── model/          # CardModels (CardItem, ProjectItem, args...)
│
├── infra/                  # Terraform — Azure Container Apps + AI Foundry
├── nginx/                  # Configuración reverse proxy
├── .azure/                 # Entornos AZD (bml, dev, dex, telcoyoigo, vr)
├── Dockerfile              # Multi-stage: Node 22 → Gradle 8.14-jdk17 → Eclipse Temurin 17-jre
└── azure.yaml              # Azure Developer CLI
```

---

## Stack Tecnológico

### Frontend
| Tecnología | Versión | Uso |
|---|---|---|
| React | 19 | Framework UI |
| TypeScript | 5.9 | Tipado estático |
| Vite | 7 | Build tool + dev server |
| Tailwind CSS | 4 | Estilos |
| React Router | 7 | Enrutamiento SPA |

### Backend
| Tecnología | Versión | Uso |
|---|---|---|
| Kotlin | 2.1 | Lenguaje principal |
| Spring Boot | 3.4 | Framework web reactivo (WebFlux + WebSocket) |
| Gradle | 8.14 | Build tool |
| Apache Lucene | 9.12 | Full-text search in-memory |
| OkHttp | 4.12 | Cliente HTTP para Azure Voice Live |
| OpenAI Java SDK | 4.29 | Cliente Azure OpenAI |

### Servicios Cloud
| Servicio | Uso |
|---|---|
| Azure AI Voice Live | Voz en tiempo real (STT + GPT + TTS) |
| Azure OpenAI (GPT-5-nano) | Análisis de conversación / upselling |
| Google Gemini 2.0 Flash | Edición de imagen de tarjetas |
| Azure Container Apps | Hosting |
| Azure Key Vault | Gestión de secretos |
| Azure Application Insights | Monitoreo |

---

## Inicio Rápido

### Prerrequisitos
- **Node.js 22+**
- **JDK 17** (o usar el wrapper de Gradle)
- **Acceso a Azure AI Foundry** y **Gemini API**

### 1. Backend (Spring Boot — puerto 5001)

```bash
cd backend-card-kt

# Editar .env.local con tus credenciales (solo la primera vez)
# Ver backend-card-kt/.env.local para las variables disponibles

export $(grep -v '^#' .env.local | xargs) && ./gradlew bootRun
```

### 2. Frontend (Vite — puerto 5173)

```bash
cd frontend-card
npm install
npm run dev
```

Vite proxea automáticamente `/api` → `http://localhost:5001` y `/api/ws` → `ws://localhost:5001/ws`.

### 3. Acceder a la app

Abrir `http://localhost:5173` en Chrome o Edge.  
Ingresar nombre → activar micrófono → hablar con Camila.

---

## Rutas de la Aplicación

| Ruta | Vista |
|---|---|
| `/` | Home / landing |
| `/tarjetas` | Catálogo de tarjetas (con filtros de voz) |
| `/tarjeta/:id` | Detalle de tarjeta + personalización con IA |
| `/proyectos` | Catálogo de proyectos inmobiliarios |
| `/proyecto/:id` | Detalle de proyecto |
| `/carrito` | Carrito de solicitudes |
| `/solicitudes` | Historial de solicitudes |

---

## Casos de Uso

### Búsqueda de tarjetas
```
Usuario: "Quiero una tarjeta de crédito sin costo"
Camila:  "Te muestro las tarjetas sin costo anual..."
→ Navega a /tarjetas, filtra por crédito + maxFee=0
```

### Proyectos inmobiliarios
```
Usuario: "Muéstrame departamentos en Miraflores hasta 300 mil"
Camila:  "Te muestro 2 proyectos en Miraflores..."
→ Navega a /proyectos, filtra por distrito + maxPrice=300000
```

### Solicitud por voz
```
Usuario: "Agrégame la Débito Gold al carrito"
Camila:  "Voy a agregar esta tarjeta a tu solicitud."
→ Añade al CartContext, navega a /carrito
```

### Personalización de tarjeta
```
Usuario: "Quiero personalizar mi tarjeta, ponla azul con efecto dorado"
Camila:  "Te muestro las opciones para personalizar tu tarjeta."
→ Abre CardCustomizationModal → POST /api/ai/image/edit → Gemini edita imagen
```

---

## Variables de Entorno

Las variables las consume únicamente el backend. La plantilla está en [backend-card-kt/.env.local](backend-card-kt/.env.local).

| Variable | Descripción |
|---|---|
| `OPENAI_API_KEY` | API key de Azure AI Foundry |
| `OPENAI_ENDPOINT` | Endpoint Azure OpenAI (`/openai/v1/`) |
| `VOICELIVE_API_KEY` | API key de Azure Voice Live |
| `VOICELIVE_ENDPOINT` | Endpoint Azure Voice Live (`/voice-live/realtime`) |
| `GEMINI_API_KEY` | API key de Google Gemini |

Para producción, las credenciales se gestionan desde **Azure Key Vault** via Azure Container Apps.

---

## Deployment

### Local con Docker

```bash
docker build -t ntt-card .

docker run -p 8080:8080 \
  -e OPENAI_API_KEY=xxx \
  -e OPENAI_ENDPOINT=https://<recurso>.services.ai.azure.com/openai/v1/ \
  -e VOICELIVE_API_KEY=xxx \
  -e VOICELIVE_ENDPOINT=https://<recurso>.services.ai.azure.com/voice-live/realtime \
  -e GEMINI_API_KEY=xxx \
  ntt-card
```

Abrir `http://localhost:8080`.

---

## Despliegue en Azure (paso a paso)

Prerrequisito: tener creado en Azure Portal un **Azure Container Registry** y un **Azure Container App**.  
Ver [infra/README.md](infra/README.md) si necesitas crearlos con Terraform.

### Paso 1 — Login

```bash
az login
az acr login --name <nombre-de-tu-registry>
```

### Paso 2 — Build y push de la imagen

```bash
# Sustituir <registry> por el nombre de tu Azure Container Registry (sin .azurecr.io)
REGISTRY=<registry>

docker buildx build --platform linux/amd64 \
  -t $REGISTRY.azurecr.io/nttcard:latest \
  --push .
```

### Paso 3 — Configurar variables de entorno en el Container App

```bash
RG=<nombre-resource-group>
APP=<nombre-container-app>

az containerapp secret set \
  --name $APP --resource-group $RG \
  --secrets \
    openai-key=<OPENAI_API_KEY> \
    voicelive-key=<VOICELIVE_API_KEY> \
    gemini-key=<GEMINI_API_KEY>

az containerapp update \
  --name $APP --resource-group $RG \
  --set-env-vars \
    OPENAI_ENDPOINT=https://<recurso>.services.ai.azure.com/openai/v1/ \
    VOICELIVE_ENDPOINT=https://<recurso>.services.ai.azure.com/voice-live/realtime \
    OPENAI_API_KEY=secretref:openai-key \
    VOICELIVE_API_KEY=secretref:voicelive-key \
    GEMINI_API_KEY=secretref:gemini-key
```

### Paso 4 — Desplegar la imagen

```bash
az containerapp update \
  --name $APP --resource-group $RG \
  --image $REGISTRY.azurecr.io/nttcard:latest
```

### Paso 5 — Verificar

```bash
# URL de la app
az containerapp show --name $APP --resource-group $RG \
  --query properties.configuration.ingress.fqdn -o tsv

# Logs en tiempo real
az containerapp logs show --name $APP --resource-group $RG --follow

# Health check
curl https://<fqdn>/api/actuator/health
```

### Actualizar tras cambios en el código

Repetir pasos 2 y 4 (build + push + update).

```bash
docker buildx build --platform linux/amd64 \
  -t $REGISTRY.azurecr.io/nttcard:latest --push . && \
az containerapp update \
  --name $APP --resource-group $RG \
  --image $REGISTRY.azurecr.io/nttcard:latest
```

---

## Comandos Útiles

```bash
# Backend
cd backend-card-kt
./gradlew build           # compilar
./gradlew test            # tests
./gradlew bootRun         # dev

# Frontend
cd frontend-card
npm run dev               # dev server
npm run build             # build producción
npm run lint              # linting
```

---

## Troubleshooting

### Backend no conecta con Azure Voice Live
```bash
# Verificar que las variables estén exportadas
echo $VOICELIVE_API_KEY
echo $VOICELIVE_ENDPOINT

# Verificar que el backend levantó en 5001
curl http://localhost:5001/actuator/health
```

### Audio no funciona en el navegador
- Usar Chrome o Edge (Safari tiene limitaciones con AudioWorklet)
- Dar permisos de micrófono: `chrome://settings/content/microphone`
- Verificar que el formato sea PCM16 24kHz mono

### Frontend no conecta con Backend
```bash
# Verificar proxy en vite.config.ts apunta a :5001
curl http://localhost:5001
```

---

## Seguridad

- Las credenciales van **siempre en variables de entorno**, nunca en código fuente
- El archivo `.env.local` y `.azure/**/.env` están en `.gitignore`
- En producción, usar **Azure Key Vault** para todos los secretos
- El `application.yml` no tiene defaults con valores reales (solo `${}` vacíos)

---

## Convenciones de Commits

```bash
feat(voice): add barge-in interrupt handling
fix(cart): prevent duplicate card addition
refactor(lucene): extract search strategy pattern
docs: update architecture diagram
chore: bump spring boot to 3.4.5
```

---

**Versión:** 1.0.0 — Abril 2026  
**Organización:** NTT Data — COE Innovación
