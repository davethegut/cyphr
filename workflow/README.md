# Cyphr Elastic Workflow

The Cyphr app is a thin shell; this directory contains the **brain**: Agent Builder agents, the analysis workflow, seed telemetry, canonical sample verdicts, and setup scripts.

## Prerequisites

1. **Kibana 9.5+** with Workflows and Agent Builder enabled (see repo `kibana` dev config: `agentBuilder:enabled`, `workflowsManagement.enabled`, `workflowsExecutionEngine.enabled`).
2. **Enterprise or trial license** (workflow APIs require it).
3. **Elasticsearch** reachable from Kibana with seed data loaded (below).
4. **One GenAI connector** — create in Kibana UI (Stack Management → Connectors → GenAI/Bedrock). There is no preconfigured connector in this environment; note the connector **id** for `CONNECTOR_ID`.

Local dev base path: `/sec` → APIs at `http://localhost:5601/sec/api/...`

## Quick start

### 1. Load seed data into Elasticsearch

```bash
cd cyphr/workflow/seed-data
chmod +x load_seed.sh
ES_URL=https://localhost:9200 ES_API_KEY=<key> ./load_seed.sh
# or: ES_USER=elastic ES_PASS=<pass> ./load_seed.sh
```

Index: `logs-cyphr.process-default` (ECS process events with demo IOCs).

### 2. Create agents, workflow, and run tests

```bash
cd cyphr/workflow
chmod +x setup.sh
CONNECTOR_ID=<your-connector-id> \
  KIBANA_API_KEY=<key> \
  ./setup.sh
# or: KIBANA_USER=elastic KIBANA_PASS=<pass>
```

Optional env:

| Variable | Default | Description |
|----------|---------|-------------|
| `KIBANA_URL` | `http://localhost:5601/sec` | Kibana base URL |
| `CONNECTOR_ID` | *(required)* | GenAI connector id |
| `KIBANA_API_KEY` | — | Kibana API key auth |
| `KIBANA_USER` / `KIBANA_PASS` | — | Basic auth alternative |

`setup.sh` is idempotent: creates agents, posts the workflow YAML (substitutes `CONNECTOR_ID`), runs `POST /api/workflows/test` for each file in `samples/`, and prints pass/fail plus `structured_output` from `compose_verdict`.

## Layout

| Path | Purpose |
|------|---------|
| `agents/script-intent-classifier.json` | Classify pasted script (MITRE, IOCs, dissection) |
| `agents/verdict-composer.json` | Fuse classify + hunt → `AnalysisVerdict` |
| `cyphr.workflow.yaml` | Manual trigger on `inputs.script` |
| `seed-data/` | NDJSON + bulk loader for hunt index |
| `samples/` | Five canonical verdict JSON files (validation / demo) |

## Workflow steps

1. **classify** — `ai.agent` + structured schema (no prior sightings).
2. **hunt** — `elasticsearch.esql.query` on `logs-cyphr.process-default` using IOCs from classify (deterministic; see YAML comment).
3. **compose_verdict** — `ai.agent` → full `AnalysisVerdict` (`cyphr/app/src/types.ts`).

## Demo scenarios

| Sample | Verdict | Key IOCs |
|--------|---------|----------|
| `01_powershell_downloader.json` | malicious | `malicious-c2.xyz` |
| `02_certutil_lolbin.json` | malicious | `185.220.101.45` |
| `03_encodedcommand.json` | suspicious | (none — obfuscation only) |
| `04_curl_bash_dropper.json` | malicious | `evil-drop.sh` |
| `05_benign_admin.json` | benign | (none) |

Canonical outputs live in `samples/`; live runs may differ slightly in wording but should match verdict class and prior sightings when seed data is loaded.
