FROM node:22-alpine AS base
WORKDIR /usr/src/app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@11.2.2 --activate

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

COPY . .

RUN npm run build

FROM node:22-alpine AS run
WORKDIR /usr/src/app

RUN apk add --no-cache tesseract-ocr tesseract-ocr-data-eng

COPY --from=base /usr/src/app/node_modules ./node_modules
COPY --from=base /usr/src/app/dist ./dist

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "dist/main.js"]
