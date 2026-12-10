import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');
const host = '127.0.0.1';
const apiPort = 18080;
const webPort = 14173;
const apiUrl = `http://${host}:${apiPort}`;
const webUrl = `http://${host}:${webPort}`;
const e2eDataDir = path.join(os.tmpdir(), `foundry-e2e-${randomUUID()}`);

// Playwright also imports this config in its workers while the API is running.
if (process.env.TEST_WORKER_INDEX === undefined) {
  process.once('exit', () => fs.rmSync(e2eDataDir, { recursive: true, force: true, maxRetries: 3 }));
}

const pythonExe =
  process.platform === 'win32'
    ? path.join(repoRoot, 'services/api/.venv/Scripts/python.exe')
    : path.join(repoRoot, 'services/api/.venv/bin/python');

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: webUrl,
    headless: true,
  },
  webServer: [
    {
      command: `"${pythonExe}" -m uvicorn services.api.app.main:app --host ${host} --port ${apiPort}`,
      cwd: repoRoot,
      url: `${apiUrl}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ENV: 'development',
        DEMO_MODE: 'true',
        ALLOWED_ORIGINS: webUrl,
        FOUNDRY_DATA_DIR: e2eDataDir,
      },
    },
    {
      command: `npm run preview -- --port ${webPort} --host ${host} --strictPort`,
      cwd: path.resolve(__dirname, '../../apps/web'),
      url: webUrl,
      reuseExistingServer: false,
      timeout: 30_000,
      env: { FOUNDRY_PREVIEW_API_URL: apiUrl },
    },
  ],
});
