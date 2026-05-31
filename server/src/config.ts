export interface ServerConfig {
  port: number;
  kibanaUrl: string;
  kibanaApiKey: string | undefined;
  cyphrWorkflowId: string | undefined;
  mockMode: boolean;
}

export function loadConfig(): ServerConfig {
  const port = Number(process.env.PORT ?? 3001);
  const mockMode = process.env.CYPHR_MOCK === '1';

  return {
    port: Number.isFinite(port) ? port : 3001,
    kibanaUrl: (process.env.KIBANA_URL ?? 'http://localhost:5601/sec').replace(/\/$/, ''),
    kibanaApiKey: process.env.KIBANA_API_KEY,
    cyphrWorkflowId: process.env.CYPHR_WORKFLOW_ID,
    mockMode,
  };
}

export interface LiveConfigError {
  status: 400 | 500;
  message: string;
}

export function validateLiveConfig(config: ServerConfig): LiveConfigError | null {
  if (!config.cyphrWorkflowId?.trim()) {
    return {
      status: 500,
      message:
        'CYPHR_WORKFLOW_ID is not set. Create the Cyphr workflow in Kibana and set CYPHR_WORKFLOW_ID in the server environment.',
    };
  }
  if (!config.kibanaApiKey?.trim()) {
    return {
      status: 500,
      message:
        'KIBANA_API_KEY is not set. Create an API key with workflow run permissions and set KIBANA_API_KEY (never expose it to the browser).',
    };
  }
  return null;
}
