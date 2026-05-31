#!/usr/bin/env bash
# Idempotent Cyphr workflow bootstrap: agents, workflow, and sample test runs.
#
# Prerequisites:
#   - Kibana 9.5+ with Workflows + Agent Builder enabled
#   - One GenAI connector created in Kibana UI (pass its id as CONNECTOR_ID)
#   - Seed data loaded (./seed-data/load_seed.sh)
#
# Usage:
#   CONNECTOR_ID=<id> KIBANA_API_KEY=<key> ./setup.sh
#   CONNECTOR_ID=<id> KIBANA_USER=elastic KIBANA_PASS=<pass> ./setup.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIBANA_URL="${KIBANA_URL:-http://localhost:5601/sec}"
KIBANA_URL="${KIBANA_URL%/}"

if [[ -z "${CONNECTOR_ID:-}" ]]; then
  echo "ERROR: CONNECTOR_ID is required." >&2
  echo "Create a GenAI/Bedrock connector in Kibana → Stack Management → Connectors," >&2
  echo "then re-run: CONNECTOR_ID=<connector-id> ./setup.sh" >&2
  exit 1
fi

if [[ -z "${KIBANA_API_KEY:-}" && ( -z "${KIBANA_USER:-}" || -z "${KIBANA_PASS:-}" ) ]]; then
  echo "ERROR: Set KIBANA_API_KEY or both KIBANA_USER and KIBANA_PASS." >&2
  exit 1
fi

KBN_HEADERS=(
  -H "kbn-xsrf: true"
  -H "x-elastic-internal-origin: kibana"
  -H "Content-Type: application/json"
)

CURL_AUTH=()
if [[ -n "${KIBANA_API_KEY:-}" ]]; then
  CURL_AUTH=(-H "Authorization: ApiKey ${KIBANA_API_KEY}")
else
  CURL_AUTH=(-u "${KIBANA_USER}:${KIBANA_PASS}")
fi

api() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  if [[ -n "${body}" ]]; then
    curl -sS "${CURL_AUTH[@]}" "${KBN_HEADERS[@]}" -X "${method}" "${KIBANA_URL}${path}" -d "${body}"
  else
    curl -sS "${CURL_AUTH[@]}" "${KBN_HEADERS[@]}" -X "${method}" "${KIBANA_URL}${path}"
  fi
}

upsert_agent() {
  local file="$1"
  local id
  id="$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['id'])" "${file}")"
  echo "Creating agent ${id}..."
  local resp
  resp="$(curl -sS "${CURL_AUTH[@]}" "${KBN_HEADERS[@]}" -X POST \
    "${KIBANA_URL}/api/agent_builder/agents" -d @"${file}")" || true
  if echo "${resp}" | grep -qi 'already exists\|conflict\|409'; then
    echo "  Agent ${id} already exists — skipping."
    return 0
  fi
  if echo "${resp}" | grep -qi '"error"'; then
    echo "WARN: Agent ${id} create response: ${resp}"
  else
    echo "  OK: ${id}"
  fi
}

echo "=== Cyphr workflow setup ==="
echo "Kibana: ${KIBANA_URL}"
echo "Connector: ${CONNECTOR_ID}"

upsert_agent "${SCRIPT_DIR}/agents/script-intent-classifier.json"
upsert_agent "${SCRIPT_DIR}/agents/verdict-composer.json"

WORKFLOW_YAML="$(python3 << PY
from pathlib import Path
text = Path("${SCRIPT_DIR}/cyphr.workflow.yaml").read_text()
text = text.replace("REPLACE_WITH_CONNECTOR_ID", "${CONNECTOR_ID}")
print(text)
PY
)"

WORKFLOW_JSON="$(python3 -c "import json,sys; print(json.dumps({'id':'cyphr_script_analysis','yaml': sys.stdin.read()}))" <<< "${WORKFLOW_YAML}")"

echo "Creating workflow cyphr_script_analysis..."
WF_RESP="$(api POST "/api/workflows" "${WORKFLOW_JSON}")"
echo "${WF_RESP}" | python3 -c "
import json,sys
d=json.load(sys.stdin)
wid=d.get('id') or d.get('workflow',{}).get('id')
print('  Workflow id:', wid or '(see response)')
if d.get('valid') is False:
    raise SystemExit('Workflow marked invalid')
" 2>/dev/null || echo "  Response: ${WF_RESP}"

poll_execution() {
  local exec_id="$1"
  local max_wait="${2:-300}"
  local elapsed=0
  while [[ "${elapsed}" -lt "${max_wait}" ]]; do
    local detail
    detail="$(api GET "/api/workflowExecutions/${exec_id}")"
    local status
    status="$(echo "${detail}" | python3 -c "import json,sys; print(json.load(sys.stdin).get('status',''))" 2>/dev/null || echo "")"
    case "${status}" in
      completed|failed|cancelled|timed_out|skipped)
        echo "${detail}"
        return 0
        ;;
    esac
    sleep 5
    elapsed=$((elapsed + 5))
  done
  echo "TIMEOUT waiting for execution ${exec_id}" >&2
  return 1
}

echo ""
echo "=== Workflow tests (5 scenarios) ==="
PASS=0
FAIL=0

for sample in "${SCRIPT_DIR}"/samples/0*.json; do
  name="$(basename "${sample}")"
  command="$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['command'])" "${sample}")"
  inputs_json="$(python3 -c "import json,sys; print(json.dumps({'script': json.load(open(sys.argv[1]))['command']}))" "${sample}")"
  test_body="$(python3 -c "import json,sys; print(json.dumps({'workflowYaml': sys.stdin.read(), 'inputs': json.loads(sys.argv[1])}))" "${inputs_json}" <<< "${WORKFLOW_YAML}")"

  echo "--- ${name} ---"
  TEST_RESP="$(api POST "/api/workflows/test" "${test_body}")"
  exec_id="$(echo "${TEST_RESP}" | python3 -c "import json,sys; print(json.load(sys.stdin).get('workflowExecutionId',''))" 2>/dev/null || echo "")"
  if [[ -z "${exec_id}" ]]; then
    echo "FAIL: Could not start test run. Response: ${TEST_RESP}"
    FAIL=$((FAIL + 1))
    continue
  fi

  DETAIL="$(poll_execution "${exec_id}" 420)" || {
    echo "FAIL: execution poll failed"
    FAIL=$((FAIL + 1))
    continue
  }

  result="$(echo "${DETAIL}" | python3 << 'PY'
import json,sys
d=json.load(sys.stdin)
status=d.get("status","")
err=d.get("error")
out=None
for step in d.get("stepExecutions") or []:
    if step.get("name")=="compose_verdict":
        out=(step.get("output") or {}).get("structured_output")
if status!="completed":
    print(f"FAIL\tstatus={status}\terror={err}")
elif not out:
    print("FAIL\tno structured_output on compose_verdict")
else:
    v=out.get("verdict","?")
    c=out.get("confidence","?")
    ps=len(out.get("priorSightings") or [])
    print(f"PASS\tverdict={v}\tconfidence={c}\tpriorSightings={ps}")
    print(json.dumps(out, indent=2)[:2000])
PY
)"
  echo "${result}"
  if [[ "${result}" == PASS* ]]; then
    PASS=$((PASS + 1))
  else
    FAIL=$((FAIL + 1))
  fi
done

echo ""
echo "=== Summary: ${PASS} passed, ${FAIL} failed ==="
if [[ "${FAIL}" -gt 0 ]]; then
  exit 1
fi
