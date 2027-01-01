import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { v4 as uuidv4 } from 'uuid';
import { env } from './config/env.js';
import { query } from './config/db.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import lawRoutes from './routes/lawRoutes.js';
import lawTrackingRoutes from './routes/lawTrackingRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');

const app = express();

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin) || /^https?:\/\/(admin\.)?localhost(:\d+)?$/.test(origin)) {
        return cb(null, true);
      }
      return cb(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1');
    const aiRes = await query(
      `SELECT provider, model_basic, model_advanced,
              (api_key_encrypted IS NOT NULL AND api_key_encrypted <> '') AS has_api_key
       FROM ai_provider_configs
       WHERE is_enabled = TRUE
       ORDER BY is_default DESC, updated_at DESC
       LIMIT 1`
    );
    const activeAi = aiRes.rows[0] || null;
    const hasEnvKey =
      (activeAi?.provider === 'gemini' && Boolean(env.geminiApiKey)) ||
      (activeAi?.provider === 'claude' && Boolean(env.anthropicApiKey)) ||
      (activeAi?.provider === 'openai' && Boolean(env.openaiApiKey));

    res.json({
      ok: true,
      service: 'law-web-backend',
      db: 'connected',
      ai: activeAi
        ? {
            provider: activeAi.provider,
            model_basic: activeAi.model_basic,
            model_advanced: activeAi.model_advanced,
            configured: Boolean(activeAi.has_api_key || hasEnvKey),
          }
        : null,
    });
  } catch (err) {
    res.status(500).json({ ok: false, service: 'law-web-backend', db: 'error', error: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/review', reviewRoutes);
app.use('/api/law', lawRoutes);
app.use('/api/law-tracking', lawTrackingRoutes);

app.get('/api/users/anonymous-id', (_req, res) => {
  res.json({ anonymous_id: uuidv4() });
});

// Serve built frontend in single-server / production mode
if (fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  app.use(express.static(frontendDistDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  res.status(status).json({
    error: err.message || 'Internal server error',
  });
});

app.listen(env.port, () => {
  console.log(`[Server] LAW_WEB running on http://localhost:${env.port}`);
});
