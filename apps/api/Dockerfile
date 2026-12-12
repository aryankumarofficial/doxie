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

# Match the compiled API's CommonJS format instead of loading the workspace TypeScript entry.
RUN pnpm --filter @doxie/db exec tsc src/index.ts --target es2019 --module commonjs --skipLibCheck --outDir dist && \
    cd packages/db && npm pkg set main=./dist/index.js

COPY packages/session.js packages/session.d.ts packages/
COPY apps/api apps/api
RUN pnpm --filter @doxie/api build

USER node
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
