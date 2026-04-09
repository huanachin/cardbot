# POC Rental Chatbot — Card Backend Architecture

## 1. Visión General

Sistema de recomendación de tarjetas de débito del NTT con dos capacidades principales de IA:

- **Asistente de voz en tiempo real (Camila)**: Conversación bidireccional por voz donde una asesora virtual ayuda al usuario a encontrar, comparar y solicitar tarjetas
- **Personalización visual con IA**: Edición de imágenes de tarjetas mediante instrucciones en lenguaje natural

### Stack Tecnológico

| Componente | Tecnología | Propósito |
|-----------|-----------|-----------|
| Frontend | React 19, TypeScript, Vite, TailwindCSS | SPA con streaming de audio |
| Backend | Kotlin, Spring Boot 3.4, Coroutines | API REST + WebSocket bridge |
| Voz en tiempo real | Azure Voice Live (GPT Realtime integrado) | Conversación por voz con function calling |
| Edición de imagen | Google Gemini 2.0 Flash | Generación/edición de imágenes |
| Búsqueda de texto | Apache Lucene 9.12 (in-memory) | Full-text search sobre catálogo de tarjetas |
| Supervisor (offline) | Azure OpenAI GPT-5-nano | Análisis de oportunidades de upselling |
| Serialización | kotlinx.serialization | Serialización JSON sin reflexión |

---

## 2. Arquitectura de Componentes

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          FRONTEND (React + Vite)                         │
│                                                                          │
│  ┌─────────────────────┐    ┌──────────────────────────────────────────┐ │
│  │  Contenido principal │    │  AzVoiceAssistant (panel lateral)       │ │
│  │                      │    │                                         │ │
│  │  /tarjetas  CardList │    │  AudioStreamer.ts                       │ │
│  │  /tarjeta/:id Detail │    │  ├── MicProcessor (AudioWorklet)       │ │
│  │  /carrito   Cart     │    │  │   captura mic → resample → PCM16    │ │
│  │  /pedidos   Orders   │    │  ├── PlayerProcessor (AudioWorklet)    │ │
│  │                      │    │  │   ring buffer 60s → resample → play │ │
│  │  editImageFromSource │    │  └── WebSocket bidireccional           │ │
│  │  POST /api/ai/image/ │    │      binario (audio) + texto (JSON)    │ │
│  │  edit                │    │                                         │ │
│  └──────────┬───────────┘    └────────────────┬────────────────────────┘ │
└─────────────┼─────────────────────────────────┼──────────────────────────┘
              │ HTTP (REST)                     │ WebSocket
              │ Vite proxy: /api → :5001        │ Vite proxy: /api/ws → :5001/ws
              ▼                                 ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                    BACKEND (Spring Boot + Kotlin) :5001                   │
│                                                                          │
│  ┌────────────────────┐    ┌───────────────────────────────────────────┐ │
│  │ ImageEditController │    │ AudioStreamHandler (WebSocket)           │ │
│  │ POST /ai/image/edit │    │ Crea un AzureVoiceLiveBridge por sesión │ │
│  │                     │    │ Gestiona colas de prioridad:            │ │
│  │ Usa: ImageEdit      │    │   audio (binario) > texto (JSON)        │ │
│  │      Provider       │    │                                         │ │
│  └────────┬────────────┘    └──────────────┬──────────────────────────┘ │
│           │                                │                             │
│  ┌────────▼────────────┐    ┌──────────────▼──────────────────────────┐ │
│  │ GeminiImageEdit     │    │ AzureVoiceLiveBridge                    │ │
│  │ Service             │    │ OkHttp WebSocket → Azure Voice Live     │ │
│  │ (ImageEditProvider) │    │ Gated Audio Pattern:                    │ │
│  │                     │    │   sessionCreated → sessionConfigured    │ │
│  └────────┬────────────┘    │ Barge-in: cancel + truncate            │ │
│           │                 │ Function call → ToolExecutor            │ │
│           │                 └──────────────┬──────────────────────────┘ │
│           │                                │                             │
│           │                 ┌──────────────▼──────────────────────────┐ │
│           │                 │ CardServiceFunctions (ToolExecutor)     │ │
│           │                 │ 9 herramientas: get_cards, get_projects │ │
│           │                 │ get_customer_info, web_navigate_card/   │ │
│           │                 │ project/cart, web_add/remove_cart,      │ │
│           │                 │ web_customize_card                      │ │
│           │                 │                                         │ │
│           │                 │ Usa: CardInventoryProvider (Lucene)     │ │
│           │                 │      ProjectInventoryProvider (Lucene)  │ │
│           │                 └─────────────────────────────────────────┘ │
└───────────┼─────────────────────────────────────────────────────────────┘
            │                              │
            ▼                              ▼
    Google Gemini API              Azure Voice Live
    (imagen)                   (voz + GPT Realtime integrado)
```

---

## 3. Desacoplamiento por Interfaces (Provider Pattern)

El sistema usa interfaces para desacoplar proveedores de IA, permitiendo reemplazarlos sin modificar la lógica de negocio:

```
┌────────────────────────┐     ┌──────────────────────────┐
│   ImageEditProvider    │────▶│  GeminiImageEditService   │
│   editImage(request)   │     │  (Google Gemini API)      │
└────────────────────────┘     │  Reemplazable por:        │
                               │  - GPT Image (OpenAI)     │
                               │  - Stable Diffusion       │
                               └──────────────────────────┘

┌────────────────────────┐     ┌──────────────────────────┐
│  RealtimeVoiceBridge   │────▶│  AzureVoiceLiveBridge     │
│  startAsync()          │     │  (Azure Voice Live)       │
│  enqueueAudioAsync()   │     │  Reemplazable por:        │
│  close()               │     │  - OpenAI Realtime API    │
│  onEventReceived       │     │  - Google Live API        │
│  onToolResultReceived  │     └──────────────────────────┘
└────────────────────────┘

┌────────────────────────┐     ┌──────────────────────────┐
│     ToolExecutor       │────▶│  CardServiceFunctions     │
│  getDefinitions()      │     │  (Lucene + lógica BCP)    │
│  execute(name, args)   │     │  Reemplazable por:        │
│                        │     │  - Implementación con BD  │
│                        │     │  - Microservicio externo  │
└────────────────────────┘     └──────────────────────────┘
```

Para cambiar de proveedor: crear nueva clase que implemente la interfaz y registrarla como Bean en `AppConfig`.

---

## 4. Apache Lucene — Full-Text Search

### Qué es

Apache Lucene es un **motor de búsqueda de texto completo** (full-text search engine) de código abierto. Es la base de Elasticsearch y Apache Solr. Permite buscar texto de forma inteligente: tokeniza palabras, normaliza (lowercase, elimina acentos), y calcula relevancia mediante scoring.

En este proyecto se usa **in-memory** (sin disco) para búsqueda sobre un catálogo pequeño (5 tarjetas).

### Cómo funciona

**1. Indexación (al arrancar la app)**

Cada tarjeta se convierte en un `Document` de Lucene con campos buscables de diferente importancia:

```
CardItem "Débito Gold" → Document Lucene:
┌────────────────────────────────────────────────────────────┐
│ id: "card-03"                    (StringField, Store.YES)  │
│ type: "card"                     (TextField, no stored)    │
│ name: "Débito Gold"              (TextField, boost 3.0x)   │
│ details: "Gold Mastercard PEN/USD Compras internacionales  │
│           sin comisión 2% cashback..."  (boost 2.0x)       │
│ content: "Para viajeros frecuentes Premium Cashback..."    │
│                                         (boost 1.5x)       │
│ metadata: "tarjeta débito bancaria financiera Viajeros     │
│            frecuentes"                  (boost 1.0x)        │
└────────────────────────────────────────────────────────────┘
```

El `StandardAnalyzer` tokeniza el texto: "Débito Gold" → tokens `["débito", "gold"]`.

Lucene construye un **índice invertido**: por cada palabra, sabe en qué documentos aparece.

```
Término         → Documentos
"gold"          → [doc-2 (name), doc-2 (details)]
"viajero"       → [doc-2 (content), doc-2 (metadata)]
"cashback"      → [doc-2 (details), doc-2 (content)]
"visa"          → [doc-0, doc-1, doc-3]
"clásica"       → [doc-0]
```

**2. Búsqueda (cuando GPT llama `get_cards`)**

```
Entrada: "viajero cashback" (generado por GPT)
    │
    ▼
MultiFieldQueryParser tokeniza y busca en 4 campos con boosts:
    name(3.0x), details(2.0x), content(1.5x), metadata(1.0x)
    Operador: OR (encuentra docs con cualquiera de los términos)
    │
    ▼
Lucene consulta el índice invertido:
    "viajero"  → doc-2 en content(1.5x) y metadata(1.0x)
    "cashback" → doc-2 en details(2.0x) y content(1.5x)
    │
    ▼
Scoring (TF-IDF + boosts):
    doc-2 (Gold):    viajero(2.5) + cashback(3.5) = ~6.0  ← 1er resultado
    doc-0 (Clásica): 0 en ambos = 0                       ← no aparece
    doc-1 (Plus):    0 = 0
    │
    ▼
Resultado: [card-03 (Débito Gold)]
```

**Los boosts** controlan la relevancia: una coincidencia en el nombre (3.0x) es más importante que en metadata (1.0x). Si alguien busca "Gold", la tarjeta que se llama "Débito Gold" aparece primero.

---

## 5. Azure Voice Live — Protocolo de Eventos

### Qué es Azure Voice Live

Azure Voice Live es un servicio **todo-en-uno** de Microsoft que combina:
- **Speech-to-Text (STT)**: Transcribe el audio del usuario a texto
- **GPT Realtime**: Procesa el texto, razona, y genera respuesta (incluye function calling)
- **Text-to-Speech (TTS)**: Sintetiza la respuesta a audio con voces neuronales

Se comunica mediante **WebSocket bidireccional** con mensajes JSON y opera sobre un **historial de conversación** mantenido en memoria durante la sesión.

```
┌───────────────────────────────────────────────────┐
│              Azure Voice Live (sesión)              │
│                                                     │
│  Audio PCM16 ──▶ [STT] ──▶ [GPT] ──▶ [TTS] ──▶ Audio PCM16
│  del usuario      │         │  ▲       │         al usuario
│                   │         │  │       │                    │
│                   ▼         ▼  │       ▼                    │
│              Transcripción  Tools  Voz neural               │
│                             │                               │
│  ┌─────────────────────────────────────────────┐           │
│  │ Historial de conversación (en memoria)      │           │
│  │ [system, user, assistant, tool, user, ...]  │           │
│  └─────────────────────────────────────────────┘           │
└───────────────────────────────────────────────────┘
```

### Eventos del protocolo

**A. Eventos Client → Server (backend envía a Azure)**

| Evento | Descripción | Cuándo se usa |
|--------|-------------|---------------|
| `session.update` | Configura instrucciones, voz, herramientas, formato de audio | Una vez al inicio, después de `session.created` |
| `input_audio_buffer.append` | Envía un fragmento de audio del usuario (base64) | Continuamente mientras el usuario puede hablar |
| `conversation.item.create` | Agrega un item al historial de conversación | Para devolver resultados de function calls |
| `response.create` | Solicita que GPT genere una respuesta | Después de agregar resultados de tools al historial |
| `response.cancel` | Cancela la respuesta en curso | Cuando el usuario interrumpe (barge-in) |
| `conversation.item.truncate` | Corta el audio de un item del historial en un punto | Para que GPT no "recuerde" audio que el usuario no escuchó |

**B. Eventos Server → Client (Azure envía al backend)**

| Evento | Descripción | Cómo lo procesa el backend |
|--------|-------------|---------------------------|
| `session.created` | Sesión lista, se puede configurar | Desbloquea envío de `session.update` |
| `session.updated` | Configuración aplicada correctamente | Desbloquea envío de audio |
| `response.audio.delta` | Fragmento de audio de la respuesta (base64) | Decodifica y reenvía como binario al frontend |
| `response.audio_transcript.done` | Transcripción de lo que GPT dijo | Reenvía al frontend con `$type` para mostrar en UI |
| `response.function_call_arguments.done` | GPT quiere ejecutar una herramienta | Backend ejecuta la función y devuelve resultado |
| `input_audio_buffer.speech_started` | VAD detectó que el usuario empezó a hablar | Activa barge-in: cancel + truncate |
| `input_audio_buffer.speech_stopped` | VAD detectó que el usuario dejó de hablar | Reenvía al frontend para unmute |
| `error` | Error en la sesión | Log + reenvío al frontend |

### Secuencia de inicialización

```
Backend                              Azure Voice Live
   │                                       │
   │── WebSocket connect ─────────────────▶│
   │   wss://...?model=gpt-realtime        │
   │   &api-version=2025-10-01             │
   │   Header: api-key: [key]              │
   │                                       │
   │◀──────────── session.created ─────────│  Azure dice: "estoy listo"
   │                                       │
   │── session.update ────────────────────▶│  Backend dice: "usa esta config"
   │   {voice: "es-PE-CamilaNeural",       │  - Instrucciones de Camila
   │    tools: [7 funciones],              │  - 7 herramientas disponibles
   │    modalities: ["text","audio"],       │  - Formato PCM16 24kHz
   │    turn_detection: server_vad}        │  - Detección de turno por voz
   │                                       │
   │◀──────────── session.updated ─────────│  Azure confirma configuración
   │                                       │
   │── input_audio_buffer.append ─────────▶│  Backend empieza a enviar audio
   │── input_audio_buffer.append ─────────▶│  (el usuario ya puede hablar)
   │── ...                                 │
```

**Decisión de diseño: Gated Audio Pattern**

El audio del usuario NO se envía hasta que Azure confirma `session.updated`. Sin esta compuerta, Azure rechazaría los mensajes de audio porque esperaría recibir `session.update` primero. Esto se implementa con dos `CompletableDeferred`:

1. `sessionCreated` — se completa al recibir `session.created` → permite enviar `session.update`
2. `sessionConfigured` — se completa al recibir `session.updated` → permite enviar audio

---

## 6. Function Calling — Flujo Completo

### Concepto

Function calling permite que GPT **decida llamar funciones definidas por el desarrollador** en lugar de responder directamente. GPT no ejecuta código — solo genera los argumentos. El backend ejecuta la función real y devuelve el resultado para que GPT formule una respuesta.

### Registro de herramientas

Al configurar la sesión (`session.update`), se envían las definiciones de 9 herramientas:

| Herramienta | Descripción para GPT | Acción en backend | Efecto en frontend |
|-------------|---------------------|--------------------|--------------------|
| `get_customer_info` | Obtener perfil del cliente | Retorna datos simulados | Ninguno visible |
| `get_cards` | Buscar y mostrar lista de tarjetas | Búsqueda Lucene (full-text + filtros exactos) | Navega a `/tarjetas`, filtra resultados |
| `get_projects` | Buscar y mostrar lista de proyectos inmobiliarios | Búsqueda Lucene sobre `ProjectInventoryProvider` | Navega a `/proyectos`, filtra resultados |
| `web_navigate_card` | Navegar a detalle de una tarjeta específica | Retorna `{success:true}` | Navega a `/tarjeta/{id}` |
| `web_navigate_project` | Navegar a detalle de un proyecto específico | Retorna `{success:true}` | Navega a `/proyecto/{id}` |
| `web_navigate_cart` | Navegar al carrito de solicitudes | Retorna `{success:true}` | Navega a `/carrito` |
| `web_add_to_cart` | Agregar tarjeta a la solicitud | Retorna `{success:true}` | Agrega al carrito (React state) |
| `web_remove_from_cart` | Eliminar tarjeta de la solicitud | Retorna `{success:true}` | Elimina del carrito |
| `web_customize_card` | Abrir panel de personalización visual | Retorna `{success:true}` | Abre `CardCustomizationModal` con edición IA |

Cada herramienta incluye `name`, `description` y `parameters` (JSON Schema). GPT lee la `description` para decidir cuándo usarla.

### Flujo de ejecución

```
Usuario dice: "quiero una tarjeta para viajar con cashback"

1. AZURE recibe audio → STT transcribe → GPT analiza
   GPT decide: "necesito buscar tarjetas" → llama get_cards

2. AZURE → BACKEND: response.function_call_arguments.done
   {"name":"get_cards", "call_id":"call_abc",
    "arguments":"{\"query\":\"viaje viajero internacional cashback\"}"}

3. BACKEND ejecuta: toolExecutor.execute("get_cards", arguments)
   → CardServiceFunctions.getCardsInfo()
     → json.decodeFromString<GetCardsArgs>(arguments)
     → Estrategia: solo texto → inventory.searchCards("viaje viajero internacional cashback")
     → Lucene busca en índice → encuentra [card-03 (Gold), card-04 (Internacional)]
     (Si hubiera filtros exactos: pre-filtra en memoria, luego Lucene sobre el subset)
     → Retorna ToolResult(
         llmResponse = {"success":true, "message":"Hay 2 tarjetas...DESTACADAS:..."},
         toolResponse = [CardItem(card-03), CardItem(card-04)]   // para el frontend
       )

4. BACKEND → AZURE: conversation.item.create
   {"type":"conversation.item.create",
    "item":{"type":"function_call_output", "call_id":"call_abc",
            "output":"{"success":true,"message":"Hay 2 tarjetas..."}"}}

5. BACKEND → AZURE: response.create
   {"type":"response.create"}
   Le dice a GPT: "ya tienes el resultado, genera una respuesta hablada"

6. AZURE: GPT lee el resultado y genera respuesta de voz
   → response.audio.delta (chunks de audio de Camila hablando)
   → response.audio_transcript.done ("He encontrado dos opciones...")

7. BACKEND → FRONTEND (en paralelo con paso 6):
   Evento: {"$type":"response.function_call_arguments.finished",
            "functionName":"get_cards",
            "result":[{card-03...}, {card-04...}]}
   → Frontend navega a /tarjetas y muestra solo esas 2 tarjetas

8. BACKEND → FRONTEND (audio de paso 6):
   Binary WebSocket frames con audio PCM16
   → PlayerProcessor reproduce la voz de Camila
   → UI muestra transcripción
```

### ¿Por qué conversation.item.create + response.create son pasos separados?

**Decisión de diseño del protocolo de Azure Voice Live:**

GPT puede encadenar múltiples function calls en una sola respuesta. Por ejemplo, si el usuario dice "dime mi perfil y muéstrame tarjetas Gold":

```
1. GPT llama get_customer_info → backend ejecuta → conversation.item.create
2. GPT llama get_cards         → backend ejecuta → conversation.item.create
3. Ahora sí: response.create  → GPT genera UNA respuesta con ambos resultados
```

Si `response.create` fuera automático, GPT respondería después de `get_customer_info` sin esperar el resultado de `get_cards`.

Separar estos pasos permite que **el backend controle cuándo GPT debe hablar**, asegurando que tiene toda la información necesaria.

---

## 7. Historial de Conversación

### Memoria en sesión WebSocket (no persistente)

Azure Voice Live mantiene un historial de conversación **solo en memoria, durante la sesión WebSocket activa**. Es un array interno de items:

```
Sesión activa: sess_DP8sWtrbIF4yM7BJsZwez
[
  {role: "system",    content: "Actúa como Camila..."},          // session.update
  {role: "user",      audio: <PCM16 buffer>},                    // automático
  {role: "assistant", function_call: "get_customer_info(...)"},   // GPT decidió
  {role: "tool",      output: "{name:'Jesus', tier:'Preferente'}"}, // conversation.item.create
  {role: "assistant", audio: "Hola Jesus, soy Camila..."},       // response.create → GPT
  {role: "user",      audio: <PCM16 buffer>},                    // automático
  {role: "assistant", audio: "Claro, te muestro tarjetas..."},   // GPT responde
  ...
]
```

**Cada vez que GPT genera una respuesta, lee TODO el historial** para mantener coherencia conversacional. Por eso Camila puede decir "como te mencioné antes" o recordar el nombre del usuario.

### Ciclo de vida

```
WebSocket conecta    → Sesión creada, historial vacío
Usuario conversa     → Historial crece con cada turno
Límite de contexto   → Azure trunca mensajes antiguos, mantiene system prompt
WebSocket se cierra  → Sesión destruida, historial ELIMINADO
Nueva conexión       → Historial vacío, Camila no recuerda nada
```

**Decisión de diseño: No hay persistencia entre sesiones.** Si se necesitara, el backend tendría que guardar transcripciones y enviarlas como contexto adicional en el campo `instructions` del `session.update`.

---

## 8. Barge-in (Interrupción por Voz)

### Problema

Cuando Camila está hablando y el usuario interrumpe, hay que:
1. **Dejar de reproducir audio** en el frontend
2. **Cancelar la respuesta** en Azure
3. **Limpiar el historial** para que GPT no recuerde lo que no se reprodujo

### Solución: Gated Audio Pattern + Cancel + Truncate

```
Azure: input_audio_buffer.speech_started
    │
    ▼
Backend (processUpdateInternal):
    1. isInterrupted = true              // deja de enviar audio al WS de Azure
    2. cancelledResponseIds[id] = 0      // marca respuesta como cancelada
    3. response.cancel → Azure           // cancela generación de GPT
    4. conversation.item.truncate → Azure // corta audio en historial
       {item_id: "...",
        audio_end_ms: 3400}             // "solo reprodujo 3.4 segundos"

Frontend (onEvent):
    1. muteAssistant()                   // gain = 0 (silencia altavoz)
    2. clearBuffer()                     // vacía ring buffer de 60s del PlayerProcessor
```

El `truncate` con `audio_end_ms` es crítico: si Camila dijo 10 segundos de audio pero el usuario interrumpió a los 3.4s, GPT necesita saber que el usuario solo escuchó 3.4s. Así en su siguiente respuesta no asumirá que el usuario escuchó todo.

---

## 9. Prioridad de Mensajes (Outgoing Queue)

### Problema

El backend envía dos tipos de datos al frontend: audio binario (voz de Camila) y eventos JSON (transcripciones, tool results). Si se mezclan sin orden, el audio se entrecorta.

### Solución: Priority Queue con Audio-First

```kotlin
while (session.isOpen) {
    // PRIORIDAD 1: Vaciar TODO el audio pendiente
    while (audioQueue.tryReceive().isSuccess) {
        session.sendMessage(BinaryMessage(audioBytes))
    }

    // PRIORIDAD 2: Enviar UN mensaje de texto
    if (textQueue.tryReceive().isSuccess) {
        session.sendMessage(TextMessage(textBytes))
        continue  // volver a verificar audio
    }

    // IDLE: Esperar datos en cualquier cola
    select { audioQueue.onReceive { ... }; textQueue.onReceive { ... } }
}
```

El audio **siempre tiene prioridad**. Los eventos JSON se envían de uno en uno, con verificación de audio entre cada uno.

---

## 10. Edición de Imagen con IA

### Flujo

```
Usuario en CardDetail → escribe "hazla azul con efecto dorado"
    │
    ▼
Frontend: POST /api/ai/image/edit
    {instruction: "hazla azul con efecto dorado",
     sourceImageUrlOrDataUrl: "data:image/png;base64,..."}
    │
    ▼
Backend: GeminiImageEditService.editImage()
    1. Decodifica la imagen fuente (data URL, base64, o HTTP URL)
    2. Construye payload para Gemini API
    3. POST a Gemini generateContent con responseModalities: ["IMAGE"]
    4. Extrae imagen base64 de la respuesta
    5. Retorna ImageEditResponse(dataUrl, mimeType)
    │
    ▼
Frontend: muestra la imagen editada en la UI
    (el usuario puede restaurar la original)
```

Soporta **modo dual-image**: se puede enviar una imagen de referencia para transferir estilo.

---

## 11. Campo $type — Discriminador de Eventos

### Problema

El frontend identifica eventos por `data.$type`. Azure Voice Live devuelve eventos con un campo `type` (ej. `"response.audio_transcript.done"`), pero el frontend necesita el campo `$type` para discriminar por tipo de evento con polimorfismo JSON.

### Solución

El backend agrega `$type` manualmente al reenviar cada evento al frontend:

```kotlin
else -> {
    val enriched = buildJsonObject {
        event.forEach { (k, v) -> put(k, v) }  // copia el evento original
        put("\$type", eventType)                // agrega $type = "response.audio_transcript.done"
    }
    textQueue.send(enriched.toString().toByteArray())
}
```

Eventos que el frontend reconoce por `$type`:

| `$type` | Acción en frontend |
|---------|--------------------|
| `response.audio_transcript.done` | Muestra transcripción de Camila |
| `input_audio_buffer.speech_started` | Mutea altavoz + limpia buffer |
| `input_audio_buffer.speech_stopped` | Desmutea altavoz |
| `response.function_call_arguments.done` | Ejecuta acción de navegación/carrito |
| `response.function_call_arguments.finished` | Actualiza UI con resultados de tools |

---

## 12. Audio Pipeline — Formato y Procesamiento

### Formato uniforme en todo el pipeline

```
PCM16, 24kHz, Mono = 48,000 bytes/segundo

MicProcessor (48kHz nativo → 24kHz resample → Int16)
    → WebSocket binario
        → Backend (pass-through)
            → Base64 encode → Azure Voice Live

Azure Voice Live → Base64 decode
    → Backend (pass-through)
        → WebSocket binario
            → PlayerProcessor (24kHz → 48kHz resample → Float32 → altavoz)
```

### Frontend: AudioWorklets

| Worklet | Función | Detalle técnico |
|---------|---------|-----------------|
| MicProcessor | Captura → resample → envía | Resamplea de 48kHz a 24kHz con promediado de muestras, convierte Float32 a Int16, envía en chunks de 4096 samples |
| PlayerProcessor | Recibe → buffer → reproduce | Ring buffer de 60 segundos (5.7 MB), jitter buffer de 100ms, resamplea de 24kHz a 48kHz con interpolación lineal |
