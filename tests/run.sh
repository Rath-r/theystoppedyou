#!/bin/sh
set -eu

for command in initdb pg_ctl psql; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "$command is required. Add the PostgreSQL binaries to PATH." >&2
    exit 1
  fi
done

run_dir=$(mktemp -d /tmp/tsy-tests.XXXXXX)
db_started=false
cleanup() {
  if [ "$db_started" = true ]; then
    pg_ctl -D "$run_dir/db" -m fast -w stop >/dev/null || return
  fi
  rm -rf "$run_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Run against a fresh database and a copy that excludes local .env files.
mkdir "$run_dir/app"
cp -R app components lib public src auth.ts next.config.ts package.json postcss.config.mjs tsconfig.json "$run_dir/app"
ln -s "$PWD/node_modules" "$run_dir/app/node_modules"
initdb -D "$run_dir/db" -A trust --no-locale -U postgres >"$run_dir/init.log"
pg_ctl -D "$run_dir/db" -l "$run_dir/postgres.log" -o "-h '' -k $run_dir" -w start
db_started=true

export DATABASE_URL="postgresql://postgres@localhost/postgres?host=$run_dir"
export AUTH_SECRET=isolated-local-test NEXTAUTH_SECRET=isolated-local-test
export GOOGLE_CLIENT_ID=local-test GOOGLE_CLIENT_SECRET=local-test AUTH_TRUST_HOST=true
export TEST_APP_DIR="$run_dir/app"
psql "$DATABASE_URL" -q -v ON_ERROR_STOP=1 -f db/schema.sql

export TEST_APP_PORT
TEST_APP_PORT=$(node -e 'const server = require("node:net").createServer(); server.listen(0, "127.0.0.1", () => { console.log(server.address().port); server.close(); });')
export AUTH_URL="http://127.0.0.1:$TEST_APP_PORT" NEXTAUTH_URL="http://127.0.0.1:$TEST_APP_PORT"
./node_modules/.bin/playwright test --config tests/playwright.config.mjs "$@"
