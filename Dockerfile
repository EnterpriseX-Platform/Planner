# syntax=docker/dockerfile:1.7

# ---------- deps ----------
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm fetch --prod=false

# ---------- builder ----------
FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm prisma generate
ARG BASE_PATH=/planner
ENV BASE_PATH=$BASE_PATH
# Auth.js wants AUTH_SECRET at build time in some routes — supply a dummy for build
ENV AUTH_SECRET=build-time-placeholder
# Skip static page collection hitting the DB at build-time
ENV NEXT_PUBLIC_BUILD_SKIP_DB=1
RUN pnpm build

# ---------- runner ----------
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app

# Standalone output
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
COPY --from=builder --chown=app:app /app/public ./public
COPY --from=builder --chown=app:app /app/prisma ./prisma
# generated prisma client (standalone tracer should pick this up, copy to be safe)
COPY --from=builder --chown=app:app /app/src/generated ./src/generated
COPY --from=builder --chown=app:app /app/node_modules/.prisma ./node_modules/.prisma || true
COPY --from=builder --chown=app:app /app/node_modules/prisma ./node_modules/prisma

USER app
EXPOSE 3000
CMD ["node", "server.js"]
