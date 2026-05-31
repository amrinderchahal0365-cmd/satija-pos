# syntax=docker/dockerfile:1.7

# ============================================================
#  Satija API — multi-stage production Dockerfile
#  Builds @satija/db, @satija/auth, @satija/types, @satija/api
#  in a pnpm workspace. Final image runs as non-root.
# ============================================================

ARG NODE_VERSION=20-alpine

# ---- Stage 1: prune the monorepo to only what api needs ----
FROM node:${NODE_VERSION} AS pruner
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY . .
RUN pnpm dlx turbo@2.1.3 prune @satija/api --docker

# ---- Stage 2: install + build ----
FROM node:${NODE_VERSION} AS builder
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate \
    && apk add --no-cache python3 make g++ openssl

COPY --from=pruner /repo/out/json/ .
COPY --from=pruner /repo/out/pnpm-lock.yaml ./pnpm-lock.yaml
RUN pnpm install --frozen-lockfile

COPY --from=pruner /repo/out/full/ .
RUN pnpm --filter @satija/db prisma generate \
    && pnpm --filter @satija/db build \
    && pnpm --filter @satija/types build \
    && pnpm --filter @satija/auth build \
    && pnpm --filter @satija/api build

# ---- Stage 3: trimmed runtime ----
FROM node:${NODE_VERSION} AS runner
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate \
    && apk add --no-cache openssl tini \
    && addgroup -S satija && adduser -S satija -G satija

ENV NODE_ENV=production \
    PORT=4000

COPY --from=builder --chown=satija:satija /repo/apps/api/package.json ./apps/api/
COPY --from=builder --chown=satija:satija /repo/apps/api/dist        ./apps/api/dist
COPY --from=builder --chown=satija:satija /repo/packages             ./packages
COPY --from=builder --chown=satija:satija /repo/node_modules         ./node_modules
COPY --from=builder --chown=satija:satija /repo/package.json         ./
COPY --from=builder --chown=satija:satija /repo/pnpm-workspace.yaml  ./

USER satija
WORKDIR /app/apps/api

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT:-4000}/health/ready" || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "dist/main.js"]
