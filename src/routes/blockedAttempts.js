import express from 'express';
import { asyncHandler } from '../middleware.js';
import { supabase } from '../services/supabase.js';

export const blockedAttemptsRouter = express.Router();

blockedAttemptsRouter.post('/', asyncHandler(async (req, res) => {
  const payload = req.body || {};

  if (!payload.account_id) {
    return res.status(400).json({ ok: false, error: 'Envie account_id.' });
  }

  const row = {
    account_id: String(payload.account_id),
    lead_id: payload.lead_id ? String(payload.lead_id) : null,
    lead_name: payload.lead_name || null,
    user_id: payload.user_id ? String(payload.user_id) : null,
    user_name: payload.user_name || null,
    from_pipeline_id: payload.from_pipeline_id ? String(payload.from_pipeline_id) : null,
    from_status_id: payload.from_status_id ? String(payload.from_status_id) : null,
    attempted_pipeline_id: payload.attempted_pipeline_id ? String(payload.attempted_pipeline_id) : null,
    attempted_status_id: payload.attempted_status_id ? String(payload.attempted_status_id) : null,
    allowed_destinations: payload.allowed_destinations || null,
    source: payload.source || 'unknown',
    reason: payload.reason || null
  };

  const { data, error } = await supabase
    .from('kommo_status_blocked_attempts')
    .insert(row)
    .select('*')
    .single();

  if (error) throw error;
  res.json({ ok: true, item: data });
}));

blockedAttemptsRouter.get('/', asyncHandler(async (req, res) => {
  const accountId = String(req.query.account_id || 'default');
  const limit = Math.min(Number(req.query.limit || 50), 200);

  const { data, error } = await supabase
    .from('kommo_status_blocked_attempts')
    .select('*')
    .eq('account_id', accountId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  res.json({ ok: true, account_id: accountId, items: data || [] });
}));
