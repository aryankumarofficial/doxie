# Doxie

Doxie is a note-taking and sharing app. The pnpm workspace contains three services and a shared database package.

| Path | Purpose | Local URL |
| --- | --- | --- |
| `apps/web` | Next.js 15, React 19 and NextAuth. Proxies note creation to the API. | http://localhost:3000 |
| `apps/api` | Express API with Prisma and Redis-backed jobs | http://localhost:4000/health |
| `apps/admin` | Next.js admin portal | http://localhost:3001 |
| `packages/db` | Prisma Client and the PostgreSQL schema in `prisma/schema.prisma` | Internal |

## Fresh clone

Use Git and Docker with Compose v2. For host development, install Node.js 24 LTS with Corepack. The root `package.json` pins pnpm 10.12.1. Run commands from the repository root. The web build downloads Geist fonts from Google.

```sh
git clone https://github.com/AryanKumarOfficial/doxie.git
cd doxie
```

## Run everything with Compose

Create a `.env` file in the repository root. Git and Docker ignore this file. Replace both placeholders with separate random values. Use a URL-safe password because Compose inserts it into the database URL. You can generate each value with `node -p "require('crypto').randomBytes(32).toString('hex')"`.

```dotenv
POSTGRES_USER=doxie
POSTGRES_PASSWORD=replace_with_random_hex
POSTGRES_DB=doxie_local
NEXTAUTH_SECRET=replace_with_another_random_hex
NEXTAUTH_URL=http://localhost:3000
DOXIE_LOCAL_HTTP=true
NEXTAUTH_URL_ADMIN=http://localhost:3001
```

Web and API require the same generated `NEXTAUTH_SECRET` at startup. Compose reads it from the root `.env` and passes it to both services at runtime. Missing, blank and placeholder secrets are rejected. Never pass the secret as a Docker build argument.

For local HTTP, set `DOXIE_LOCAL_HTTP=true` and use an origin with host `localhost`, `127.0.0.1` or `[::1]`. Compose binds the web port to IPv4 loopback when the flag is set. For HTTPS, omit the flag and set `NEXTAUTH_URL` to the HTTPS origin. HTTPS session cookies always use Secure and HttpOnly. Local HTTP keeps HttpOnly.

Compose supplies the internal addresses for Postgres 15, Redis 7 and the API. Keep the default ports free and use a new local database. The database and Redis ports are internal to the Compose network.

```sh
docker compose build
docker compose up -d postgres redis
docker compose exec postgres pg_isready
docker compose run --rm --no-deps api pnpm --filter @doxie/db db:push --skip-generate
docker compose up -d
docker compose ps
```

Wait for Postgres to accept connections before running `db:push`. The image already contains a generated client, so `--skip-generate` avoids rewriting it as the runtime user. The command initializes the tables from the Prisma schema. The repository has no committed Prisma migrations. Use this command only with a disposable development database.

Open [the health endpoint](http://localhost:4000/health) and check for `"db":"connected"`. Open [admin](http://localhost:3001) and look for **Doxie Admin Portal**. [Register](http://localhost:3000/register) two test accounts, sign in as the first, create a private note and share it with the second email. Use a separate browser session to check access as the recipient.

Run `docker compose logs api web admin` to diagnose startup problems. Stop with `docker compose down`. The Postgres volume persists across restarts, including its original credentials.

## Local demo

For a disposable walkthrough, set `COMPOSE_PROJECT_NAME` to a fresh, unused name in your local `.env` before running the Compose steps above. Use two Chromium profiles or a regular window and an incognito window.

1. Register and sign in as `owner@example.test` in one window and `reader@example.test` in the other.
2. As the owner, choose **New Note** and title it **Weekend project plan**. In **Rich Text**, format "A balcony herb garden" as **Heading 2**. Add checklist lines such as "☑ Measure the balcony" and "☐ Plant the herbs". Keep the note private, click **Save** and copy its URL.
3. Open that URL as the reader. Expect a 404 page.
4. As the owner, click **Share note**, enter the reader's email under **Share with specific people** and click **Save sharing settings**. Leave public access off.
5. Reload the same URL as the reader. Check that the heading and checklist appear in **Preview Mode** with the read-only notice.

[Owner editing the note](docs/screenshots/doxie-editor.png) · [Recipient reading the shared note](docs/screenshots/doxie-shared-note.png)

When finished, confirm the disposable project name is still selected before running `docker compose down --volumes`. This deletes that project's demo data.

## Run the apps on the host

Use a separate local PostgreSQL database and Redis instance listening on the host. Stop the Compose apps first to free their ports. Set these variables in the shell that runs pnpm, replacing the credentials and secrets. Compose's root `.env` does not automatically set shell variables for the workspace packages.

```dotenv
DATABASE_URL=postgresql://doxie:replace_with_random_hex@localhost:5432/doxie_local
REDIS_URL=redis://localhost:6379
API_URL=http://localhost:4000
NEXTAUTH_URL=http://localhost:3000
DOXIE_LOCAL_HTTP=true
NEXTAUTH_SECRET=replace_with_another_random_hex
JWT_SECRET=replace_with_a_separate_random_hex
```

Create the empty database and role named in `DATABASE_URL` before running these commands.

```sh
corepack enable
pnpm --version
pnpm install --frozen-lockfile
pnpm --filter @doxie/db db:generate
pnpm --filter @doxie/db db:push
pnpm build
pnpm dev
```

Run `node --test tests/session.test.js` to check the session policy. With a disposable Compose database only, run `node tests/session-smoke.mjs http` to create three synthetic accounts and check private note sharing. Use `https` instead of `http` when the running services have an HTTPS origin configured. The smoke test checks cookie attributes over loopback and does not test a live TLS connection.

The install already generates Prisma Client. Run `db:generate` again after schema edits. Email and password sign-in works without OAuth, billing or AI credentials. Keep secrets out of Git.
