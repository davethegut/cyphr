import express from 'express';
import cors from 'cors';
import { loadConfig } from './config.js';
import { handleAnalyze } from './analyze.js';

const config = loadConfig();
const app = express();

app.use(
  cors({
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
  }),
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    mockMode: config.mockMode,
    kibanaConfigured: Boolean(config.kibanaApiKey && config.cyphrWorkflowId),
  });
});

app.post('/analyze', (req, res) => {
  void handleAnalyze(req, res, config);
});

app.listen(config.port, () => {
  const mode = config.mockMode ? 'mock' : 'live';
  console.log(`Cyphr server listening on http://localhost:${config.port} (${mode})`);
});
