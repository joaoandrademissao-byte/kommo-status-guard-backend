import express from 'express';
import { asyncHandler } from '../middleware.js';
import { exchangeAuthorizationCode } from '../services/kommo.js';
import { supabase } from '../services/supabase.js';

export const oauthRouter = express.Router();

// Troca manual do código de autorização por access_token/refresh_token.
// Body esperado: { "account_id": "123", "code": "codigo_kommo" }
oauthRouter.post('/exchange', asyncHandler(async (req, res) => {
  const { account_id, code } = req.body || {};
  if (!account_id || !code) {
    return res.status(400).json({ ok: false, error: 'Envie account_id e code.' });
  }

  const token = await exchangeAuthorizationCode({ accountId: account_id, code });
  res.json({ ok: true, account_id, expires_at: token.expires_at });
}));

// Callback para quando você usar Redirect URI no Kommo.
oauthRouter.get('/callback', asyncHandler(async (req, res) => {
  const { code, account_id, referer } = req.query || {};
  const finalAccountId = account_id || referer || 'default';

  if (!code) {
    return res.status(400).send('Faltou o parâmetro code no callback do Kommo.');
  }

  const token = await exchangeAuthorizationCode({ accountId: finalAccountId, code });
  res.send(`Autorização concluída. Token salvo para account_id=${finalAccountId}. Expira em ${token.expires_at}.`);
}));

// Verifica se já existe token salvo.
oauthRouter.get('/status', asyncHandler(async (req, res) => {
  const accountId = String(req.query.account_id || 'default');

  const { data, error } = await supabase
    .from('kommo_oauth_tokens')
    .select('account_id, expires_at, updated_at')
    .eq('account_id', accountId)
    .maybeSingle();

  if (error) throw error;
  res.json({ ok: true, has_token: Boolean(data), token: data || null });
}));
