# Cyphr

**Decipher any command — before you run it.**

Cyphr is a standalone web app for pasting a suspicious command or script and getting an agentic verdict: intent classification, MITRE ATT&CK mapping, IOC extraction, token-level dissection, ES|QL hunt for prior sightings in your Elastic environment, and a composed recommendation. The UI is a thin shell; the intelligence lives in an **Elastic Workflow** you can author and evolve in natural language.

- **Live demo (read-only):** [https://davethegut.github.io/cyphr/](https://davethegut.github.io/cyphr/)
- **Source:** [https://github.com/davethegut/cyphr](https://github.com/davethegut/cyphr)

**Author:** David Elgut — Product Manager, Security AI at Elastic (EASE, Attack Discovery).

---

## What is this?

Analysts and operators constantly face the same question: *Should I run this?* Cyphr answers it with a structured pipeline—classify → hunt → verdict—without baking that logic into the frontend. The public GitHub Pages demo runs entirely in the browser with five curated scenarios (nothing is sent to a server). A **live** deployment wires the same UI to Kibana through a small Express proxy that holds your API key and streams workflow progress over SSE.

> **Status:** The Elastic Workflow, Agent Builder agents, and server proxy are implemented and validated structurally (including workflow tests via Kibana APIs and a local mock server mode). End-to-end execution against a running Kibana stack is **turnkey / ready to run**—not yet proven in a shared production environment. See [Run it for real](#run-it-for-real--deploy-your-own-instance).

---

## The idea

Most security tools ship analysis logic inside the application binary. Cyphr inverts that:

| Layer | Role |
|-------|------|
| **App** (`app/`) | Collect paste, show token dissection, stream pipeline steps, render verdict. No LLM keys in the browser. |
| **Server** (`server/`) | Hold `KIBANA_API_KEY`, broker `POST /analyze` → workflow run, map steps to SSE. |
| **Workflow** (`workflow/`) | **The brain:** Agent Builder classify → deterministic ES|QL hunt → Agent Builder verdict. |

That pattern is the point: **external apps can be thin; Elastic Workflows + Agent Builder + ES|QL are the durable, auditable automation layer.** Workflows reached GA in **9.4** with natural-language authoring—operators describe steps in prose, then refine YAML. Cyphr is a concrete example of AI-native security operations built on that stack.

---

## Architecture

```mermaid
flowchart LR
  user["User pastes command"]
  app["Cyphr app<br/>Vite + React"]
  proxy["Express SSE proxy<br/>API key here"]
  kibana["Kibana"]
  wf["Elastic Workflow"]
  classify["classify<br/>ai.agent"]
  hunt["hunt<br/>ES|QL query"]
  verdict["compose_verdict<br/>ai.agent"]
  stream["SSE stream back"]

  user --> app
  app -->|"POST /analyze"| proxy
  proxy -->|"run workflow"| kibana
  kibana --> wf
  wf --> classify --> hunt --> verdict
  verdict --> stream
  stream --> proxy --> app
```

**Workflow steps** (see `workflow/cyphr.workflow.yaml`):

1. **classify** — `ai.agent` (`script-intent-classifier`): verdict label, confidence, MITRE, IOCs, token dissection (no prior sightings).
2. **hunt** — `elasticsearch.esql.query` on `logs-cyphr.process-default`: deterministic prior sightings from classifier IOCs (no extra LLM on the hot path).
3. **compose_verdict** — `ai.agent` (`verdict-composer`): fuses classify + hunt into full `AnalysisVerdict` (recommendations, prior sightings, dissection).

---

## Try the demo

Open **[https://davethegut.github.io/cyphr/](https://davethegut.github.io/cyphr/)** — read-only, in-browser **demo** mode.

- Five scenarios: PowerShell downloader, certutil LOLBin, encoded PowerShell, curl\|bash dropper, benign admin script.
- Analysis is simulated locally; **nothing leaves your browser.**
- Toggle **demo** vs **live** in the UI; live requires your own server + Kibana (below).

Visual identity: graphite + electric-violet, typographic **Caret** mascot, signature token-level command dissection.

---

## Run it for real / deploy your own instance

### Prerequisites

1. **Kibana 9.5+** with **Workflows** and **Agent Builder** enabled (Enterprise or trial license for workflow APIs).
2. **Elasticsearch** reachable from Kibana.
3. **One GenAI connector** — Kibana → Stack Management → Connectors → GenAI/Bedrock. Note the connector **id** (`CONNECTOR_ID`). None is preconfigured in this repo.
4. Local dev base path **`/sec`** → APIs at `http://localhost:5601/sec/api/...`

### 1. Load seed data (prior sightings)

```bash
cd cyphr/workflow/seed-data
chmod +x load_seed.sh
ES_URL=https://localhost:9200 ES_API_KEY=<key> ./load_seed.sh
# or: ES_USER=elastic ES_PASS=<pass> ./load_seed.sh
```

Creates index `logs-cyphr.process-default` with ECS process events for demo IOCs.

### 2. Create agents, workflow, and run workflow tests

```bash
cd cyphr/workflow
chmod +x setup.sh
CONNECTOR_ID=<your-connector-id> \
  KIBANA_API_KEY=<key> \
  ./setup.sh
# or: KIBANA_USER=elastic KIBANA_PASS=<pass>
```

Optional: `KIBANA_URL` (default `http://localhost:5601/sec`).

`setup.sh` is idempotent: creates Agent Builder agents, posts `cyphr.workflow.yaml` (substitutes `CONNECTOR_ID`), runs `POST /api/workflows/test` for each sample in `samples/`, prints pass/fail. On success, use workflow id **`cyphr_script_analysis`** (printed in setup output) for the server.

### 3. Configure the Express proxy

```bash
cd cyphr/server
cp .env.example .env
```

Edit `.env`:

```bash
KIBANA_URL=http://localhost:5601/sec
KIBANA_API_KEY=<key>
CYPHR_WORKFLOW_ID=cyphr_script_analysis
PORT=3001
CYPHR_MOCK=0
```

Set `CYPHR_MOCK=1` to stream a baked demo verdict without calling Kibana (local self-test only).

### 4. Run server + app (live mode)

**Terminal A — server:**

```bash
cd cyphr/server
npm install
npm run dev
```

**Terminal B — app:**

```bash
cd cyphr/app
npm install
VITE_CYPHR_API=http://localhost:3001/analyze npm run dev
```

Open the Vite URL, switch to **live**, paste a command. The server calls Kibana; the app streams classify → hunt → verdict over SSE.

Verify health: `curl http://localhost:3001/health` → `kibanaConfigured: true` when env is set.

---

## Repo structure

| Path | Purpose |
|------|---------|
| `app/` | Vite + React + TypeScript UI (demo scenarios + live client) |
| `server/` | Node + Express SSE proxy to Kibana workflow APIs |
| `workflow/` | Agents, `cyphr.workflow.yaml`, seed data, canonical samples, `setup.sh` |

---

## How the Workflow was built

Cyphr’s workflow was authored as YAML with two **Agent Builder** agents and one **ES|QL** step—matching how security teams want repeatable automation: LLM where judgment matters, queries where determinism matters.

Elastic **Workflows** (GA in **9.4**) support **natural-language authoring**: describe the pipeline in prose, then edit the generated YAML. Here that became: classify pasted script → hunt `logs-cyphr.process-default` with IOCs from classify → compose a full verdict schema aligned with `app/src/types.ts`.

The hunt step deliberately uses `elasticsearch.esql.query` instead of an agent search tool so prior sightings are reproducible for demo validation and avoid extra LLM latency on the hot path.

---

## Development (demo only)

```bash
# Frontend
cd app && npm install && npm run dev

# API server (mock or live via .env)
cd server && npm install && cp .env.example .env && npm run dev
```

---

## License

See repository license. Elastic, Elasticsearch, Kibana, Agent Builder, and Workflows are trademarks of Elasticsearch B.V.
