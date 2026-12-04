import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {createServer as createViteServer} from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbwVlppuXRJcjUgeMWRXl4MLGGpFdtEEK-5bl82sFT53BtetFUlJQzErSnPNSIfW0pXp/exec';

function isAllowedAppsScriptUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' || parsed.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

async function callAppsScript(scriptUrl: string, body: Record<string, unknown>) {
  const response = await fetch(scriptUrl, {
    method: 'POST',
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
      Accept: 'application/json, text/plain, */*',
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  const trimmed = text.trim();

  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
    const missingDoPost =
      trimmed.includes('doPost') || trimmed.includes('Script function not found') || trimmed.includes('userCodeAppPanel');
    return {
      ok: false,
      bridgeMissing: true,
      httpStatus: response.status,
      message: missingDoPost
        ? 'Your Apps Script URL is live, but it does not have the JSON doPost() bridge installed yet. Copy the bridge snippet in Sync & Setup and deploy a new version in Apps Script.'
        : 'Apps Script returned HTML instead of JSON. Ensure Web App access is set to "Anyone" and doPost(e) is deployed.',
    };
  }

  try {
    return JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      httpStatus: response.status,
      message: `Unexpected response from Apps Script: ${trimmed.slice(0, 180)}`,
    };
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, timestamp: Date.now()});
  });

  app.post('/api/appscript/probe', async (req, res) => {
    const scriptUrl = typeof req.body?.url === 'string' && req.body.url.trim() ? req.body.url.trim() : DEFAULT_SCRIPT_URL;
    if (!isAllowedAppsScriptUrl(scriptUrl)) {
      res.status(400).json({ok: false, message: 'URL must be a valid https://script.google.com/... Web App URL.'});
      return;
    }

    try {
      const result = await callAppsScript(scriptUrl, {action: 'ping'});
      if (result?.bridgeMissing) {
        res.json({
          ok: false,
          reachable: true,
          bridgeInstalled: false,
          message: result.message,
        });
        return;
      }
      res.json({
        ok: true,
        reachable: true,
        bridgeInstalled: Boolean(result?.ok || result?.pong || result?.version),
        result,
      });
    } catch (error) {
      res.status(502).json({
        ok: false,
        reachable: false,
        bridgeInstalled: false,
        message: error instanceof Error ? error.message : 'Unable to reach Google Apps Script.',
      });
    }
  });

  app.post('/api/appscript', async (req, res) => {
    const scriptUrl = typeof req.body?.url === 'string' && req.body.url.trim() ? req.body.url.trim() : DEFAULT_SCRIPT_URL;
    if (!isAllowedAppsScriptUrl(scriptUrl)) {
      res.status(400).json({ok: false, message: 'URL must be a valid https://script.google.com/... Web App URL.'});
      return;
    }

    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    if (!action) {
      res.status(400).json({ok: false, message: 'Missing Apps Script action.'});
      return;
    }

    try {
      const result = await callAppsScript(scriptUrl, {
        action,
        token: req.body?.token ?? null,
        payload: req.body?.payload ?? {},
      });
      res.json(result);
    } catch (error) {
      res.status(502).json({
        ok: false,
        networkError: true,
        message: error instanceof Error ? error.message : 'Failed to connect to Apps Script.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Haven Booking server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
