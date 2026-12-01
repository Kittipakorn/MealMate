#!/bin/sh
set -eu

# Deploy MealMate on the host, mirroring the beyondlab-ai deploy flow:
# pull -> rebuild -> wait for the container to report healthy -> print logs on failure.

cd "$(dirname "$0")/.."

SKIP_PULL=false

usage() {
  echo "Usage: ./scripts/deploy-docker.sh [--skip-pull]"
  echo ""
  echo "  --skip-pull  Rebuild the current checkout without pulling from GitHub."
}

case "${1:-}" in
  "")
    ;;
  --skip-pull)
    SKIP_PULL=true
    ;;
  -h|--help)
    usage
    exit 0
    ;;
  *)
    usage >&2
    exit 2
    ;;
esac

if [ ! -f .env ]; then
  echo "Missing .env" >&2
  echo "Create it from .env.example and fill in the real values." >&2
  exit 1
fi

if command -v docker >/dev/null 2>&1; then
  DOCKER=$(command -v docker)
elif [ -x /usr/local/bin/docker ]; then
  DOCKER=/usr/local/bin/docker
else
  echo "Docker CLI was not found." >&2
  exit 1
fi

COMPOSE="$DOCKER compose -f infrastructure/docker-compose.yml --env-file .env"
APP_PORT=$(sed -n 's/^MEALMATE_APP_PORT=//p' .env | tail -1 | tr -d '"' | tr -d "'")
APP_PORT=${APP_PORT:-8899}

if [ "$SKIP_PULL" = false ] && [ -d .git ]; then
  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    echo "Tracked files have local changes in MealMate; refusing to pull." >&2
    echo "Commit/stash them, or run ./scripts/deploy-docker.sh --skip-pull." >&2
    exit 1
  fi

  echo "Updating MealMate from origin..."
  BRANCH=$(git rev-parse --abbrev-ref HEAD)
  git pull --ff-only origin "$BRANCH" || git pull --ff-only
fi

echo "Building and starting MealMate..."
$COMPOSE up -d --build

echo "Waiting for the health check..."
attempt=1
while [ "$attempt" -le 90 ]; do
  container=$($COMPOSE ps -q app 2>/dev/null || true)
  health=""
  if [ -n "$container" ]; then
    health=$($DOCKER inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container" 2>/dev/null || true)
  fi

  if [ "$health" = "healthy" ]; then
    echo "Deploy complete: MealMate is healthy."
    echo "Local check: curl http://127.0.0.1:$APP_PORT/api/v1/health"
    exit 0
  fi

  if [ "$health" = "unhealthy" ] || [ "$health" = "exited" ] || [ "$health" = "dead" ]; then
    echo "Deploy failed: container status is $health." >&2
    $COMPOSE logs --tail=100 app >&2
    exit 1
  fi

  sleep 2
  attempt=$((attempt + 1))
done

echo "Deploy timed out while waiting for container health." >&2
$COMPOSE logs --tail=100 app >&2
exit 1
