#!/usr/bin/env bash
# Bulk-load Cyphr demo process telemetry into Elasticsearch.
#
# Usage:
#   ES_URL=https://localhost:9200 ES_API_KEY=<key> ./load_seed.sh
#   ES_URL=https://localhost:9200 ES_USER=elastic ES_PASS=<pass> ./load_seed.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NDJSON="${SCRIPT_DIR}/process_events.ndjson"
INDEX="logs-cyphr.process-default"

ES_URL="${ES_URL:-https://localhost:9200}"
ES_URL="${ES_URL%/}"

if [[ ! -f "${NDJSON}" ]]; then
  echo "ERROR: Missing seed file: ${NDJSON}" >&2
  exit 1
fi

if [[ -z "${ES_API_KEY:-}" && ( -z "${ES_USER:-}" || -z "${ES_PASS:-}" ) ]]; then
  echo "ERROR: Set ES_API_KEY or both ES_USER and ES_PASS." >&2
  exit 1
fi

CURL_AUTH=()
if [[ -n "${ES_API_KEY:-}" ]]; then
  CURL_AUTH=(-H "Authorization: ApiKey ${ES_API_KEY}")
else
  CURL_AUTH=(-u "${ES_USER}:${ES_PASS}")
fi

echo "Creating index ${INDEX} (ignore error if it already exists)..."
curl -sS "${CURL_AUTH[@]}" -X PUT "${ES_URL}/${INDEX}" \
  -H "Content-Type: application/json" \
  -d '{"settings":{"number_of_shards":1,"number_of_replicas":0}}' \
  | cat || true

echo "Bulk loading ${NDJSON}..."
RESP="$(curl -sS "${CURL_AUTH[@]}" -X POST "${ES_URL}/${INDEX}/_bulk" \
  -H "Content-Type: application/x-ndjson" \
  --data-binary @<(while IFS= read -r line; do
    [[ -z "${line}" ]] && continue
    printf '{"index":{}}\n%s\n' "${line}"
  done < "${NDJSON}"))"

if echo "${RESP}" | grep -q '"errors":true'; then
  echo "ERROR: Bulk load reported errors:" >&2
  echo "${RESP}" >&2
  exit 1
fi

echo "Refreshing index..."
curl -sS "${CURL_AUTH[@]}" -X POST "${ES_URL}/${INDEX}/_refresh" | cat

COUNT="$(curl -sS "${CURL_AUTH[@]}" "${ES_URL}/${INDEX}/_count" | python3 -c "import sys,json; print(json.load(sys.stdin).get('count',0))")"
echo "Done. ${INDEX} document count: ${COUNT}"
