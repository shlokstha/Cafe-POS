# syntax=docker/dockerfile:1

# ─── Base ─────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS base
# Prisma's query engine needs OpenSSL.
RUN apk add --no-cache openssl
WORKDIR /app

# ─── Build: install all deps, generate Prisma client, compile TypeScript ─────
FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ─── Migrator: one-shot image that runs `prisma migrate deploy` (and the seed) ─
FROM build AS migrator
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

# ─── Production dependencies only ────────────────────────────────────────────
FROM build AS prod-deps
RUN npm prune --omit=dev

# ─── Runtime ──────────────────────────────────────────────────────────────────
FROM base AS runtime
ENV NODE_ENV=production
COPY package.json ./
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 4000
CMD ["node", "dist/server.js"]
