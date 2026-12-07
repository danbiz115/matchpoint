#!/usr/bin/env bash
# Applies the migration to a throwaway local Postgres and runs the access-rule tests.
# Needs a Postgres 13+ install; run as a non-root user, or as root with a `postgres` user present.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
bin="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | tail -1 || command -v initdb)")"
dir="$(mktemp -d)"; port=54329
cp "$here/stub.sql" "$here/rls_test.sql" "$here/../migrations/0001_init.sql" "$dir/"
chmod -R a+rX "$dir"
as() { if [ "$(id -u)" = 0 ]; then chown -R postgres "$dir"; runuser -u postgres -- "$@"; else "$@"; fi; }
as "$bin/initdb" -D "$dir/db" -A trust >/dev/null
as "$bin/pg_ctl" -D "$dir/db" -o "-p $port -c listen_addresses='' -k $dir" -w start >/dev/null
trap 'as "$bin/pg_ctl" -D "$dir/db" -m immediate stop >/dev/null; rm -rf "$dir"' EXIT
run() { as "$bin/psql" -q -v ON_ERROR_STOP=1 -h "$dir" -p "$port" -d postgres -f "$dir/$1"; }
run stub.sql; run 0001_init.sql; run rls_test.sql
