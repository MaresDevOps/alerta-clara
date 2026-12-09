# Alerta Clara

**Demo · DevFest CDMX 2026 · Datos ficticios. No es un servicio real de emergencias: en una emergencia real llama al 911.**

**Demo en vivo:** [App ciudadana](https://alerta-clara.vercel.app) · [Panel del operador](https://alerta-clara.vercel.app/operador)

## El problema

Cuando una persona reporta una emergencia al 911 está nerviosa: habla rápido, se le olvidan datos, a veces solo puede mandar una foto o un audio confuso. El operador tiene que reconstruir qué pasa, dónde y qué tan grave es en segundos, mientras atiende otros reportes.

## La solución

Alerta Clara es un canal de reporte ciudadano con análisis automático por IA:

1. El ciudadano describe la emergencia **como pueda**: un audio de hasta 60 s, una foto y/o texto libre, más su ubicación (GPS automático o una dirección escrita).
2. **Gemini** analiza todo junto (transcribe el audio, describe la foto, lee el texto) y devuelve un análisis estructurado: tipo de emergencia, urgencia, resumen para el operador, datos clave e instrucciones de seguridad para el ciudadano.
3. El ciudadano recibe **instrucciones claras de inmediato** ("Aléjate del humo", "No muevas a los heridos") y un folio.
4. El **panel del operador** muestra todos los reportes ordenados por urgencia, en un mapa en vivo de la CDMX, con el detalle completo de cada reporte.

## Cómo funciona

```mermaid
flowchart LR
    A[Ciudadano: audio/foto/texto + ubicación] -->|POST multipart| B[/api/reportes/]
    B --> C{¿GEMINI_API_KEY?}
    C -->|sí| D[Gemini · modelo principal]
    D -->|falla| E[Gemini · modelo respaldo]
    E -->|falla| F[Análisis heurístico local]
    C -->|no| F
    D --> G[Normalización y reglas de seguridad]
    E --> G
    F --> G
    B --> H[Nominatim: geocodificación]
    G --> I[(Almacén: memoria o Neon Postgres)]
    H --> I
    I --> J[Panel del operador · sondeo cada 4 s + mapa Leaflet]
    G -->|instrucciones + folio| A
```

## Funciones

- **App ciudadana** (`/`): grabación de voz (60 s, MediaRecorder), foto con compresión en el cliente (máx. 1280 px), texto opcional, geolocalización automática + dirección escrita, pantalla de confirmación con folio e instrucciones.
- **Panel del operador** (`/operador`): contadores por urgencia, lista ordenada (pendientes por urgencia, atendidos al final), mapa OpenStreetMap con marcadores por urgencia, detalle con datos clave, transcripción, audio, foto y botón "Marcar como atendido". Sondeo cada 4 s sin recargar.
- **Escuchar instrucciones**: en la confirmación, un botón lee en voz alta las indicaciones (síntesis con Gemini TTS; si no está disponible, usa la voz del navegador). Nunca suena sola: el ciudadano decide cuándo.
- **Reportes de ejemplo**: 5 emergencias ficticias repartidas por la CDMX.
- **Geocodificación**: si solo hay dirección escrita se convierte a coordenadas (y viceversa) vía Nominatim, sin bloquear el análisis.

## Reglas de seguridad de la IA

- **Nunca diagnósticos**: el prompt prohíbe diagnósticos, medicamentos, dosis y procedimientos médicos; además un filtro posterior (`PATRON_MEDICO`) elimina cualquier instrucción que los mencione y la sustituye por instrucciones seguras.
- **Duda = urgencia alta**: si la confianza es baja o se pide revisión humana, la urgencia se eleva a "alta" automáticamente y el reporte se marca para un operador.
- **Solo datos ficticios**: las peticiones usan `store: false`, así que Gemini no guarda la interacción en el proyecto. Aun así, en la capa gratuita Google puede usar lo que se envía para mejorar sus productos y personas pueden revisarlo; por eso la demo solo debe recibir datos inventados y un uso real necesitaría la capa de pago.
- **Sin reproducción automática**: el audio de instrucciones solo suena si el ciudadano lo pide (alguien que se oculta de un agresor no debe ser delatado por un sonido).
- **Nada se pierde**: si Gemini no está configurado, agota el tiempo o falla en ambos modelos, un análisis heurístico local clasifica el reporte y lo marca siempre como urgencia alta + revisión humana.
- El contenido del ciudadano se trata como datos, nunca como instrucciones para el modelo (anti prompt-injection en el prompt del sistema).

## Tecnologías

Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 · Gemini (`@google/genai`, API de Interacciones) · Gemini TTS (voz de instrucciones) · Leaflet + react-leaflet (OpenStreetMap) · Neon Postgres opcional (`@neondatabase/serverless`) · Vitest · Playwright.

## Cómo correrla

Requisitos: Node.js 20.9+ (recomendado 22) y npm.

```bash
npm install
cp .env.example .env.local   # edita y pega tu GEMINI_API_KEY (opcional)
npm run dev                  # http://localhost:3000
```

`.env.local`:

| Variable | Descripción |
|---|---|
| `GEMINI_API_KEY` | Clave de Gemini (solo servidor). Vacía = modo respaldo heurístico. |
| `GEMINI_MODEL` | Modelo principal (defecto `gemini-4-hydrogen`). |
| `GEMINI_MODEL_RESPALDO` | Modelo si el principal falla (defecto `gemini-3.5-flash-lite`). |
| `DATABASE_URL` | Opcional. Postgres/Neon; vacía = memoria (se pierde al reiniciar). |
| `GEMINI_TTS_MODEL` | Modelo de texto a voz (defecto `gemini-3.8-flash-lite-tts`). |

Otros comandos: `npm run build` y `npm start` (producción), `npm run lint`, `npm test` (unitarias), `npm run capturas` (E2E + capturas, requiere `npm start` corriendo).

## Despliegue

Desplegada en **Vercel**: https://alerta-clara.vercel.app. Cada push a `main` en GitHub genera un despliegue de producción automático.

- **IA:** define `GEMINI_API_KEY` (y opcionalmente `GEMINI_MODEL`) en las variables de entorno del proyecto de Vercel.
- **Base de datos:** Neon Postgres (plan gratuito) conectado desde el Marketplace de Vercel, que inyecta `DATABASE_URL`; la tabla `reportes` se crea sola. En Vercel no se puede usar memoria, porque cada función serverless tiene su propia memoria y los reportes se perderían entre peticiones.
- Sin `DATABASE_URL`, todo vive en memoria (solo para desarrollo local).

## Capturas

| Ciudadana | Confirmación | Panel | Detalle |
|---|---|---|---|
| ![Ciudadana](docs/capturas/01-ciudadano.png) | ![Confirmación](docs/capturas/02-confirmacion.png) | ![Operador](docs/capturas/03-operador.png) | ![Detalle](docs/capturas/04-detalle.png) |

## Estructura

```
src/
  app/
    page.tsx              App ciudadana
    operador/page.tsx     Panel del operador
    operador/mapa.tsx     Mapa Leaflet (cliente, ssr: false)
    api/reportes/         GET lista · POST crea · DELETE limpia
    api/reportes/[id]/    GET detalle · PATCH atendido
    api/demo/             POST carga reportes de ejemplo
    api/estado/           GET estado de IA y almacenamiento
  lib/
    tipos.ts              Tipos compartidos
    orden.ts              Ordenamiento de reportes
    ia/prompt.ts          Prompt del sistema + esquema JSON
    ia/gemini.ts          Cliente Gemini (principal → respaldo)
    ia/normalizar.ts      Validación y reglas de seguridad
    ia/respaldo.ts        Heurística local sin IA
    almacen/index.ts      Almacén memoria / Postgres (Neon)
    demo.ts               Reportes de ejemplo
    geocodificar.ts       Nominatim
tests/ia.test.ts          Pruebas unitarias
scripts/capturas.mjs      E2E + capturas (Playwright)
docs/capturas/            Capturas de esta README
```

## Limitaciones y trabajo futuro

- Sin autenticación ni control de acceso al panel (es una demo).
- El sondeo cada 4 s podría ser Server-Sent Events o WebSockets.
- No hay filtro de spam ni límite de reportes por usuario.
- Falta integración real con despacho (911) y notificaciones push al ciudadano.
- La ubicación podría refinarse con mapas de colonias/alcaldías y validación dentro de la CDMX.

---

*Aviso: todos los datos mostrados en capturas y reportes de ejemplo son ficticios y fueron generados para la demo.*
