# Proyecto: Invoices OCR - Estado y pasos siguientes

Fecha: 22 de mayo de 2026

Este archivo resume lo que ya se realizó en el scaffold del backend y qué falta por implementar, junto con comandos e instrucciones precisas para continuar.

---

## Qué se creó (backend)

- Estructura del proyecto en `backend/` con TypeScript y NestJS (scaffold mínimo).
- Integración básica de TypeORM con entidades:
  - `backend/src/entities/invoice.entity.ts`
  - `backend/src/entities/attachment.entity.ts`
  - `backend/src/entities/ocr-result.entity.ts`
  - `backend/src/entities/processing-run.entity.ts`
  - `backend/src/entities/model-response.entity.ts`
- Módulo mínimo de facturas (`invoices`) con:
  - `POST /invoices/upload` (multipart, campo `image`) — controla tamaño y tipo
  - DTO: `backend/src/modules/invoices/dto/upload-invoice.dto.ts`
  - Controlador: `backend/src/modules/invoices/invoices.controller.ts`
  - Servicio: `backend/src/modules/invoices/invoices.service.ts` (pipeline OCR -> LLM -> validacion + persistencia)
- Configuración principal:
  - `backend/src/app.module.ts`
  - `backend/src/main.ts` (ValidationPipe, crea `uploads/`)
  - `backend/src/data-source.ts` (TypeORM config, `synchronize: true` para dev)
- Docker y ejecución:
  - `docker-compose.yml` (servicios: `db`(postgres), `backend` con `npm run start:dev`)
  - `backend/Dockerfile` (Node 22, instala deps con pnpm, scripts con npm, incluye tesseract)
  - `backend/.env.example`
- Scripts y configuración de compilación:
  - `backend/package.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json`
- Documentacion:
  - `BACKEND_RUN.md`, `DEPLOY_UBUNTU_SERVER.md`, `REACT_NATIVE_INTEGRATION.md`, `BACKEND_TESTS.md`

---

## Qué falta implementar (prioridad sugerida)

1. Pipeline de procesamiento (OCR + LLM):
  - Implementado OCR con Tesseract y guardado en `ocr_results`.
  - Integracion con Ollama (host) para extraccion JSON estricta.
  - Validacion con zod y persistencia en `processing_runs` y `model_responses`.

2. Persistencia y trazabilidad:
  - Entidades agregadas: `processing_runs`, `model_responses`, `ocr_results`.
  - Pendiente: migraciones TypeORM (reemplazar `synchronize: true`).

3. Manejo de errores y validaciones avanzadas:
   - Validaciones de entrada más estrictas (imagen, metadatos).
   - Validación de salida antes de mostrar al usuario y convertir fallos en workflows de corrección manual.
   - Implementar reintentos/backoff si Ollama no está disponible.

4. Observabilidad mínima (logs estructurados):
   - Añadir logger (pino) con JSON structured logs y niveles.

5. Tests y CI local:
   - Unit tests para servicios de parsing y validación.
   - End-to-end tests básicos para `POST /invoices/upload`.

6. Mobile (fase posterior):
   - Scaffold React Native (TypeScript) para Android.
   - Pantalla de cámara, preview y envío multipart al backend.

---

## Recomendaciones sobre IA/local models

- Ollama correrá en el host (fuera de Docker). Recomendado usar modelos quantizados compatibles con ~12GB RAM:
  - Llama/Alpaca 7B quantizado (GGUF Q4) — buena relación calidad/uso memoria.
  - gpt4all-lora (fallback, muy ligero) para pruebas.
  - Mistral-7B quantizado (alternativa)

- Operativa: `temperature=0`, `max_tokens` limitado, salida estricta JSON + few-shot (3–5 ejemplos).

---

## Comandos útiles y proceso para arrancar (desarrollo)

1) Crear `.env` desde el ejemplo:
```bash
cp backend/.env.example backend/.env
# editar backend/.env si necesitas ajustar credenciales
```

2) Instalar dependencias (usar pnpm):
```bash
cd "$(pwd)"/backend
pnpm install
```

3a) Ejecutar en modo desarrollo (hot-reload):
```bash
npm run start:dev
```

3b) O arrancar con Docker Compose (arranca DB y backend containerizado):
```bash
# desde la raíz del proyecto (donde está docker-compose.yml)
docker compose up --build
```

Notas:
- Para instalar dependencias usar pnpm; para ejecutar scripts usar npm.
- En Docker, Ollama se consume via `http://host.docker.internal:11434`.

4) Probar el endpoint de upload (ejemplo):
```bash
curl -X POST http://localhost:3000/invoices/upload \
  -F "image=@/ruta/a/tu/factura.jpg" \
  -F "invoiceNumber=12345" \
  -F "totalAmount=45.50"
```

---

## Notas operativas y riesgos

- `synchronize: true` en TypeORM está activado para acelerar el desarrollo; antes de producción debes desactivarlo y usar migraciones.
- Verifica permisos y rutas para la carpeta `backend/uploads/` si ejecutas en Docker (montaje de volumen ya configurado en compose).
- Ollama en host: el backend en Docker usa `OLLAMA_BASE_URL=http://host.docker.internal:11434`.

---

Si quieres, puedo:
- Crear migraciones TypeORM y quitar `synchronize: true`.
- Ajustar el pipeline de validacion/normalizacion si necesitas reglas mas estrictas.
