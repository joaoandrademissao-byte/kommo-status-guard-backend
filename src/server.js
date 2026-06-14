import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { config } from './config.js';
import { requireApiKey } from './middleware.js';
import { oauthRouter } from './routes/oauth.js';
import { syncRouter } from './routes/sync.js';
import { rulesRouter } from './routes/rules.js';
import { blockedAttemptsRouter } from './routes/blockedAttempts.js';
import { leadsRouter } from './routes/leads.js';

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

app.get('/', (req, res) => {
  res.json({
    ok: true,
    name: 'kommo-status-guard-backend',
    message: 'Backend online.'
  });
});

app.get('/health', (req, res) => {
  res.json({ ok: true, uptime: process.uptime() });
});

// Todas as rotas abaixo exigem x-api-key.
app.use('/api', requireApiKey);

app.use('/api/oauth', oauthRouter);
app.use('/api/sync', syncRouter);
app.use('/api/rules', rulesRouter);
app.use('/api/blocked-attempts', blockedAttemptsRouter);
app.use('/api/leads', leadsRouter);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    ok: false,
    error: err.message || 'Erro interno'
  });
});

app.listen(config.port, () => {
  console.log(`Backend Kommo Status Guard rodando em http://localhost:${config.port}`);
});
