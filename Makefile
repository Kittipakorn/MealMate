SHELL := /bin/bash
COMPOSE := docker compose -f infrastructure/docker-compose.yml --env-file .env

DEV_PORT ?= 3010
DEV_PASSCODE ?= dev-passcode-123
DEV_SESSION_SECRET ?= dev-only-session-secret-000000000000000000000000
DEV_ENV = NODE_ENV=development DATABASE_URL=pglite://./data/pglite \
	DASHBOARD_PASSCODE=$(DEV_PASSCODE) SESSION_SECRET=$(DEV_SESSION_SECRET) \
	STORAGE_DIR=./storage

.PHONY: help install dev test typecheck db-generate host-init host-start host-backup deploy up down logs ps migrate backup restore prune

help:
	@echo "MealMate"
	@echo "  make install       install npm dependencies"
	@echo "  make dev           run the app on :$(DEV_PORT) with embedded Postgres (PGlite)"
	@echo "  make test          run the Vitest suite"
	@echo "  make typecheck     tsc --noEmit"
	@echo "  make db-generate   generate a Drizzle migration from schema changes"
	@echo "  make host-init     create local Postgres database + roles (no Docker)"
	@echo "  make host-start    migrate and run the app on the host (no Docker)"
	@echo "  make host-backup   pg_dump the local database to BACKUP_DIR_HOST"
	@echo "  make deploy        pull, rebuild, and wait for the Docker app to be healthy"
	@echo "  make up            start the Docker stack (app + postgres + backup)"
	@echo "  make down          stop the Docker stack"
	@echo "  make logs          tail all container logs"
	@echo "  make ps            container status"
	@echo "  make migrate       apply migrations inside the app container"
	@echo "  make backup        run an ad-hoc database backup now"
	@echo "  make restore f=..  restore a dump into the running database"
	@echo "  make prune         delete food images older than IMAGE_RETENTION_DAYS"

install:
	npm install

dev:
	@test -d node_modules || (echo "run 'make install' first" >&2; exit 1)
	$(DEV_ENV) npm run dev -- -p $(DEV_PORT)

test:
	npm test

typecheck:
	npm run typecheck

db-generate:
	npm run db:generate

host-init:
	node --env-file=.env scripts/init-local-db.mjs

host-start:
	npm run build
	sh scripts/run-host.sh

host-backup:
	sh scripts/backup-host.sh

deploy:
	mkdir -p data/postgres storage/food-images infrastructure/backups
	sh scripts/deploy-docker.sh $(ARGS)

up:
	mkdir -p data/postgres storage/food-images infrastructure/backups
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f --tail=100

ps:
	$(COMPOSE) ps

migrate:
	$(COMPOSE) exec app node scripts/migrate.mjs

backup:
	$(COMPOSE) exec backup /bin/sh /usr/local/bin/backup.sh

restore:
	@test -n "$(f)" || (echo "usage: make restore f=/backups/mealmate-YYYYmmdd-HHMM.dump" >&2; exit 1)
	$(COMPOSE) exec -T backup sh -c 'pg_restore --clean --if-exists --no-owner --host "$$PGHOST" --username "$$PGUSER" --dbname "$$PGDATABASE" "$(f)"'

prune:
	$(COMPOSE) exec app node scripts/prune-images.mjs
