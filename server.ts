import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  regenerateQuestionsFromDrive,
  verifyDriveCpnsMaterial,
} from './server/regenerateService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

app.post('/api/verify-drive', async (req, res) => {
  try {
    const url = typeof req.body?.url === 'string' ? req.body.url : '';
    const label = typeof req.body?.label === 'string' ? req.body.label : undefined;
    const verification = await verifyDriveCpnsMaterial({ url, label });
    res.status(verification.accepted ? 200 : 422).json(verification);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memverifikasi tautan Google Drive.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 400;
    res.status(status).json({ accepted: false, reason: message, error: message });
  }
});

app.post('/api/regenerate', async (req, res) => {
  try {
    const driveLinks = Array.isArray(req.body?.driveLinks) ? req.body.driveLinks : [];
    const result = await regenerateQuestionsFromDrive(driveLinks);
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal men-generate soal dari Gemini API.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 400;
    res.status(status).json({ error: message });
  }
});

const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SiapCPNS server running at http://localhost:${port}`);
  });
}

startServer();
