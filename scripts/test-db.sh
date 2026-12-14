#!/usr/bin/env bash
# Runs the migration and row-level-security tests against a throwaway local Postgres database.
# Usage: PGHOST=/tmp PGPORT=5432 PGUSER=postgres scripts/test-db.sh
set -euo pipefail
cd "$(dirname "$0")/../supabase"
DB=spoonful_rls_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/supabase_stub.sql 2>/dev/null
for f in migrations/*.sql; do psql -q -v ON_ERROR_STOP=1 -d $DB -f "$f"; done
psql -q -v ON_ERROR_STOP=1 -d $DB -f seed.sql
psql -q -v ON_ERROR_STOP=1 -d $DB -f tests/rls_test.sql | grep -E "PASSED|FAIL"
psql -q -d postgres -c "drop database $DB"
