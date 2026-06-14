import express from 'express';
import { asyncHandler } from '../middleware.js';
import { supabase, getAccountSettings } from '../services/supabase.js';

export const rulesRouter = express.Router();

rulesRouter.get('/', asyncHandler(async (req, res) => {
  const accountId = String(req.query.account_id || 'default');

  const { data, error } = await supabase
    .from('kommo_status_transition_rules')
    .select('*')
    .eq('account_id', accountId)
    .eq('active', true);

  if (error) throw error;
  res.json({ ok: true, account_id: accountId, rules: data || [] });
}));

// Salva as regras de UMA etapa de origem.
// Body esperado:
// {
//   "account_id": "123",
//   "from_pipeline_id": "10436067",
//   "from_status_id": "111",
//   "allowed_destinations": [
//     { "pipeline_id": "10436067", "status_id": "222" },
//     { "pipeline_id": "10436067", "status_id": "333" }
//   ]
// }
rulesRouter.post('/source', asyncHandler(async (req, res) => {
  const {
    account_id,
    from_pipeline_id,
    from_status_id,
    allowed_destinations = []
  } = req.body || {};

  if (!account_id || !from_pipeline_id || !from_status_id) {
    return res.status(400).json({ ok: false, error: 'Envie account_id, from_pipeline_id e from_status_id.' });
  }

  const accountId = String(account_id);

  const { error: deleteError } = await supabase
    .from('kommo_status_transition_rules')
    .delete()
    .eq('account_id', accountId)
    .eq('from_pipeline_id', String(from_pipeline_id))
    .eq('from_status_id', String(from_status_id));

  if (deleteError) throw deleteError;

  const rows = allowed_destinations.map((destination) => ({
    account_id: accountId,
    from_pipeline_id: String(from_pipeline_id),
    from_status_id: String(from_status_id),
    to_pipeline_id: String(destination.pipeline_id),
    to_status_id: String(destination.status_id),
    active: true,
    updated_at: new Date().toISOString()
  }));

  if (rows.length) {
    const { error: insertError } = await supabase
      .from('kommo_status_transition_rules')
      .insert(rows);
    if (insertError) throw insertError;
  }

  res.json({ ok: true, account_id: accountId, saved_count: rows.length });
}));

// Endpoint para o widget perguntar: este movimento pode?
// Body esperado:
// {
//   "account_id": "123",
//   "from_pipeline_id": "10436067",
//   "from_status_id": "111",
//   "to_pipeline_id": "10436067",
//   "to_status_id": "222"
// }
rulesRouter.post('/check', asyncHandler(async (req, res) => {
  const {
    account_id,
    from_pipeline_id,
    from_status_id,
    to_pipeline_id,
    to_status_id
  } = req.body || {};

  if (!account_id || !from_pipeline_id || !from_status_id || !to_pipeline_id || !to_status_id) {
    return res.status(400).json({ ok: false, error: 'Dados incompletos para checar a regra.' });
  }

  const accountId = String(account_id);
  const settings = await getAccountSettings(accountId);

  const { data: sourceRules, error } = await supabase
    .from('kommo_status_transition_rules')
    .select('*')
    .eq('account_id', accountId)
    .eq('from_pipeline_id', String(from_pipeline_id))
    .eq('from_status_id', String(from_status_id))
    .eq('active', true);

  if (error) throw error;

  // Modo permissivo: sem regra = liberado.
  if (!sourceRules || sourceRules.length === 0) {
    return res.json({
      ok: true,
      account_id: accountId,
      allowed: Boolean(settings.permissive_mode),
      reason: settings.permissive_mode ? 'Sem regra configurada; modo permissivo liberou.' : 'Sem regra configurada; modo restritivo bloqueou.',
      allowed_destinations: []
    });
  }

  const allowed = sourceRules.some((rule) =>
    String(rule.to_pipeline_id) === String(to_pipeline_id) &&
    String(rule.to_status_id) === String(to_status_id)
  );

  res.json({
    ok: true,
    account_id: accountId,
    allowed,
    reason: allowed ? 'Movimentação permitida pela regra.' : 'Movimentação bloqueada pela regra.',
    allowed_destinations: sourceRules.map((rule) => ({
      pipeline_id: rule.to_pipeline_id,
      status_id: rule.to_status_id
    }))
  });
}));
