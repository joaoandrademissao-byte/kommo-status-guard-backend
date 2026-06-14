import express from 'express';
import { asyncHandler } from '../middleware.js';
import { syncPipelinesAndStatuses } from '../services/kommo.js';
import { supabase } from '../services/supabase.js';

export const syncRouter = express.Router();

// Esta rota será chamada automaticamente quando a tela global do widget abrir.
syncRouter.post('/pipelines', asyncHandler(async (req, res) => {
  const accountId = String(req.body?.account_id || req.query.account_id || 'default');

  try {
    const result = await syncPipelinesAndStatuses(accountId);
    res.json({ ok: true, account_id: accountId, ...result });
  } catch (error) {
    await supabase
      .from('kommo_status_guard_settings')
      .upsert({
        account_id: accountId,
        last_sync_error: error.message,
        updated_at: new Date().toISOString()
      }, { onConflict: 'account_id' });
    throw error;
  }
}));

// Retorna o cache já salvo no Supabase.
syncRouter.get('/pipelines', asyncHandler(async (req, res) => {
  const accountId = String(req.query.account_id || 'default');

  const { data, error } = await supabase
    .from('kommo_pipeline_status_cache')
    .select('*')
    .eq('account_id', accountId)
    .order('pipeline_sort', { ascending: true, nullsFirst: false })
    .order('status_sort', { ascending: true, nullsFirst: false });

  if (error) throw error;

  res.json({ ok: true, account_id: accountId, items: data || [] });
}));
