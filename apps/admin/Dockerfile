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

COPY apps/admin apps/admin
RUN pnpm --filter @doxie/admin build

FROM base AS runner
ENV NODE_ENV=production PORT=3001 HOSTNAME=0.0.0.0
COPY --from=builder --chown=node:node /app/apps/admin/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/admin/.next/static ./apps/admin/.next/static

USER node
EXPOSE 3001
CMD ["node", "apps/admin/server.js"]
