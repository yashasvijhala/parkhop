# Build from the repository root so the shared package is in the context:
#   docker build -f apps/web/Dockerfile -t parkhop .
FROM oven/bun:latest

WORKDIR /app

COPY package.json bun.lock bunfig.toml ./
COPY apps/web/package.json apps/web/
COPY apps/mobile/package.json apps/mobile/
COPY packages/core/package.json packages/core/

RUN bun install --frozen-lockfile

COPY packages/core packages/core
COPY apps/web apps/web
COPY apps/web/.env.example apps/web/.env

WORKDIR /app/apps/web

RUN bun run build

ENTRYPOINT ["bun", "start"]
