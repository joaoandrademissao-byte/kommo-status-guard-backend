import express from 'express';
import { asyncHandler } from '../middleware.js';
import { getLeadById } from '../services/kommo.js';

export const leadsRouter = express.Router();

// Retorna o contexto atual do lead para o widget conseguir bloquear mudanças no cartão.
// GET /api/leads/:leadId?account_id=default
leadsRouter.get('/:leadId', asyncHandler(async (req, res) => {
  const accountId = String(req.query.account_id || 'default');
  const leadId = String(req.params.leadId || '');

  if (!leadId) {
    return res.status(400).json({
      ok: false,
      error: 'leadId é obrigatório.'
    });
  }

  const lead = await getLeadById(accountId, leadId);

  res.json({
    ok: true,
    account_id: accountId,
    lead: {
      id: String(lead.id),
      name: lead.name || '',
      pipeline_id: String(lead.pipeline_id || ''),
      status_id: String(lead.status_id || ''),
      responsible_user_id: lead.responsible_user_id ? String(lead.responsible_user_id) : '',
      updated_at: lead.updated_at || null
    }
  });
}));