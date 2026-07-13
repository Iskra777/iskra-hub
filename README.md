# Iskra Hub

Соцмережа для тих, хто створює, стрімить і будує майбутнє разом.

Монорепозиторій на pnpm workspaces + Turborepo.

## Структура

```
apps/
  api/          NestJS-бекенд (REST + WebSocket)
  web/           Next.js 14 (App Router) — фронтенд
packages/
  database/     Prisma-схема и клиент (@iskra-hub/database)
  ui/           общие React-компоненты (@iskra-hub/ui)
  config/       общий tsconfig и ESLint-preset
```

Ключові модулі API (`apps/api/src/modules`): `auth`, `users`, `posts` (+ `polls`), `comments`, `likes`, `reactions`, `bookmarks`, `follows`, `messages`, `notifications`, `achievements`, `realtime` (Socket.io + Redis adapter), `uploads` (Cloudinary), `admin`, `topics`, `health`.

## Передумови

- Node.js 20+
- pnpm 9.7.0 (`corepack enable` подтянет нужную версию автоматически)
- Docker (для Postgres/Redis в dev-режиме)

## Быстрый старт

1. Скопировать `.env.example` в `.env` и заполнить значения (как минимум `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` — используйте **разные** значения для каждого):

   ```bash
   cp .env.example .env
   ```

2. Поднять Postgres, Redis и Adminer (UI для БД на `localhost:8080`):

   ```bash
   docker-compose up -d
   ```

3. Установить зависимости:

   ```bash
   pnpm install
   ```

4. Сгенерировать Prisma-клиент, накатить миграции и засеять справочные данные (achievements, topics):

   ```bash
   pnpm db:generate
   pnpm db:migrate
   pnpm --filter @iskra-hub/database db:seed
   ```

5. Запустить оба приложения в dev-режиме (API на `:4000`, веб на `:3000`):

   ```bash
   pnpm dev
   ```

## Команды

Запускаются из корня и разлетаются по пакетам через Turborepo:

| Команда | Что делает |
|---|---|
| `pnpm dev` | API + веб в dev-режиме с watch |
| `pnpm build` | Собрать все пакеты (сначала `@iskra-hub/database`, от которой зависит API) |
| `pnpm lint` | ESLint по всем пакетам (`api`, `web`, `database`, `ui`) |
| `pnpm test` | Unit-тесты API (Jest) |
| `pnpm test:e2e` | E2E-тесты API (изолированные, без реальных Postgres/Redis — `prisma` замокан) |
| `pnpm db:generate` | Сгенерировать Prisma Client |
| `pnpm db:migrate` | Применить миграции (dev) |
| `pnpm format` | Prettier по всему репозиторию |

Прод-миграции: `pnpm --filter @iskra-hub/database exec prisma migrate deploy` (см. `.github/workflows/deploy.yml`).

## Проверка состояния

`GET /health` на API — проверяет доступность БД, используется Docker healthcheck'ом и может использоваться Railway. См. `apps/api/src/modules/health`.

## Мониторинг ошибок

Опционально — Sentry. Если `SENTRY_DSN` не задан в `.env`, интеграция не активируется (no-op). См. `apps/api/src/main.ts`.

## WebSocket-протокол

Документирован отдельно — см. [docs/websocket-protocol.md](docs/websocket-protocol.md).

## Инфраструктура

- `docker-compose.yml` — локальный dev (Postgres, Redis, Adminer)
- `docker-compose.prod.yml` + `apps/api/Dockerfile` + `nginx.conf` — прод-развёртывание API за nginx
- `.github/workflows/ci.yml` — install → build → lint → test → test:e2e на каждый push/PR
- `.github/workflows/deploy.yml` — build → prisma migrate deploy → деплой API на Railway (фронтенд — через нативную интеграцию Vercel + GitHub)
