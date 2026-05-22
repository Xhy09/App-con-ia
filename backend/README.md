# Invoices Backend

Minimal NestJS backend scaffold for invoice upload and processing.

Quick start:

```bash
# from project root
pnpm dlx @nestjs/cli new backend --package-manager pnpm --language ts
cd backend
pnpm install
npm run start:dev
```

Or with Docker Compose (starts Postgres and mounts backend):

```bash
docker-compose up --build
```

Upload endpoint: POST /invoices/upload (multipart form, field `image`)

OCR requirement:
- Tesseract must be installed on the host (or container) and available in PATH.
