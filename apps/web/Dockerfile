FROM node:24-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

FROM base AS builder
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin/package.json apps/admin/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# The root postinstall generates Prisma Client from this schema.
COPY packages/db packages/db
RUN pnpm install --frozen-lockfile

COPY packages/session.js packages/session.d.ts packages/
COPY apps/web apps/web
RUN pnpm --filter @doxie/web build

# Next standalone tracing omits the native Prisma engine from the pnpm store.
RUN mkdir -p apps/web/.next/standalone/apps/web/.prisma/client && \
    cp node_modules/.pnpm/@prisma+client@*/node_modules/.prisma/client/libquery_engine-*.so.node \
       apps/web/.next/standalone/apps/web/.prisma/client/

FROM base AS runner
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

COPY packages/session.js ./packages/
COPY apps/web/start.cjs ./apps/web/

USER node
EXPOSE 3000
CMD ["node", "apps/web/start.cjs"]
