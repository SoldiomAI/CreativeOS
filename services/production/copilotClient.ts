/**
 * Browser client for the local Copilot CLI bridge.
 * The bridge (server/copilot-bridge.mjs) invokes `copilot -p ... -s --no-ask-user`.
 */

export interface CopilotHealth {
  ok: boolean;
  copilotInstalled: boolean;
  version?: string;
  error?: string;
  installSteps?: string[];
}

export interface CopilotGenerateRequest {
  systemPrompt: string;
  userPrompt: string;
  jsonSchema?: string;
}

export interface CopilotGenerateResponse {
  ok: boolean;
  text?: string;
  json?: unknown;
  source: 'copilot' | 'fallback';
  /** Bridge marks degraded fallback output — must be held, never auto-advanced */
  hold?: boolean;
  error?: string;
  installSteps?: string[];
}

const DEFAULT_BRIDGE = 'http://127.0.0.1:4789';

export const getBridgeUrl = (): string => {
  try {
    const stored = localStorage.getItem('creativeos.copilotBridgeUrl');
    if (stored?.trim()) return stored.trim().replace(/\/+$/, '');
  } catch { /* default */ }
  return DEFAULT_BRIDGE;
};

export const setBridgeUrl = (url: string): void => {
  localStorage.setItem('creativeos.copilotBridgeUrl', url.trim());
  window.dispatchEvent(new CustomEvent('creativeos:config-changed'));
};

export const COPILOT_INSTALL_STEPS = [
  'Install GitHub Copilot CLI: npm install -g @github/copilot',
  'Authenticate: copilot auth login (or export COPILOT_GITHUB_TOKEN)',
  'Start the bridge: npm run bridge (runs server/copilot-bridge.mjs on port 4789)',
  'Verify: curl http://127.0.0.1:4789/health',
];

export const checkCopilotHealth = async (): Promise<CopilotHealth> => {
  try {
    const res = await fetch(`${getBridgeUrl()}/health`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) {
      return {
        ok: false,
        copilotInstalled: false,
        error: `Bridge returned ${res.status}`,
        installSteps: COPILOT_INSTALL_STEPS,
      };
    }
    return (await res.json()) as CopilotHealth;
  } catch {
    return {
      ok: false,
      copilotInstalled: false,
      error: 'Copilot bridge not reachable. Run: npm run bridge',
      installSteps: COPILOT_INSTALL_STEPS,
    };
  }
};

export const generateWithCopilot = async (
  req: CopilotGenerateRequest
): Promise<CopilotGenerateResponse> => {
  try {
    const res = await fetch(`${getBridgeUrl()}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(120_000),
    });
    const data = (await res.json()) as CopilotGenerateResponse;
    if (!res.ok && !data.error) {
      return {
        ok: false,
        source: 'copilot',
        error: `Bridge error ${res.status}`,
        installSteps: COPILOT_INSTALL_STEPS,
      };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      source: 'copilot',
      error: err instanceof Error ? err.message : 'Bridge unreachable',
      installSteps: COPILOT_INSTALL_STEPS,
    };
  }
};
