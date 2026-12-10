import { defineConfig } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');
const e2eDataDir = path.resolve(__dirname, '.e2e_data');
fs.rmSync(e2eDataDir, { recursive: true, force: true });

const pythonExe =
  process.platform === 'win32'
    ? path.join(repoRoot, 'services/api/.venv/Scripts/python.exe')
    : path.join(repoRoot, 'services/api/.venv/bin/python');

export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
  },
  webServer: [
    {
      command: `"${pythonExe}" -m uvicorn services.api.app.main:app --host 127.0.0.1 --port 8000`,
      cwd: repoRoot,
      url: 'http://127.0.0.1:8000/api/v1/health',
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...(process.env as Record<string, string>),
        ENV: 'development',
        DEMO_MODE: 'true',
        ALLOWED_ORIGINS:
          'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173',
        FOUNDRY_DATA_DIR: e2eDataDir,
      },
    },
    {
      command: 'npm run preview -- --port 4173 --host 127.0.0.1',
      cwd: path.resolve(__dirname, '../../apps/web'),
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
