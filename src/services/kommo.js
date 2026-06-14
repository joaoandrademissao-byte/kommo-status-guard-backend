import { config } from '../config.js';
import { supabase } from './supabase.js';

function normalizeAccountId(accountId) {
  return String(accountId || 'default');
}

async function getStoredToken(accountId) {
  const normalized = normalizeAccountId(accountId);

  const { data, error } = await supabase
    .from('kommo_oauth_tokens')
    .select('*')
    .eq('account_id', normalized)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
}

async function saveStoredToken(accountId, tokenPayload) {
  const normalized = normalizeAccountId(accountId);

  const expiresIn = Number(tokenPayload.expires_in || 86400);
  const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  const row = {
    account_id: normalized,
    access_token: tokenPayload.access_token,
    refresh_token: tokenPayload.refresh_token,
    token_type: tokenPayload.token_type || 'Bearer',
    expires_at: expiresAt,
    raw_response: tokenPayload,
    updated_at: new Date().toISOString()
  };

  const { data, error } = await supabase
    .from('kommo_oauth_tokens')
    .upsert(row, { onConflict: 'account_id' })
    .select('*')
    .single();

  if (error) throw error;
  return data;
}

async function exchangeToken(body) {
  const response = await fetch(`${config.kommo.baseUrl}/oauth2/access_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify(body)
  });

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    throw new Error(`Erro OAuth Kommo ${response.status}: ${JSON.stringify(data)}`);
  }

  return data;
}

export async function exchangeAuthorizationCode({ accountId, code }) {
  if (!config.kommo.clientId || !config.kommo.clientSecret || !config.kommo.redirectUri) {
    throw new Error('Preencha KOMMO_CLIENT_ID, KOMMO_CLIENT_SECRET e KOMMO_REDIRECT_URI no .env para usar OAuth.');
  }

  const data = await exchangeToken({
    client_id: config.kommo.clientId,
    client_secret: config.kommo.clientSecret,
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.kommo.redirectUri
  });

  return saveStoredToken(accountId, data);
}

async function refreshAccessToken(accountId) {
  if (!config.kommo.clientId || !config.kommo.clientSecret) {
    throw new Error('Para renovar token, preencha KOMMO_CLIENT_ID e KOMMO_CLIENT_SECRET no .env.');
  }

  const stored = await getStoredToken(accountId);
  const refreshToken = stored?.refresh_token || config.kommo.refreshToken;

  if (!refreshToken) {
    throw new Error('Não existe refresh token salvo. Use /api/oauth/exchange primeiro ou preencha KOMMO_REFRESH_TOKEN.');
  }

  const data = await exchangeToken({
    client_id: config.kommo.clientId,
    client_secret: config.kommo.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    redirect_uri: config.kommo.redirectUri || undefined
  });

  return saveStoredToken(accountId, data);
}

async function getAccessToken(accountId) {
  if (config.kommo.longLivedToken) return config.kommo.longLivedToken;

  const stored = await getStoredToken(accountId);
  if (stored?.access_token) {
    const expiresAtMs = stored.expires_at ? new Date(stored.expires_at).getTime() : 0;
    const expiresSoon = expiresAtMs && expiresAtMs < Date.now() + 5 * 60 * 1000;
    if (!expiresSoon) return stored.access_token;
  }

  const refreshed = await refreshAccessToken(accountId);
  return refreshed.access_token;
}

export async function kommoRequest(path, { method = 'GET', body, accountId = 'default', retry = true } = {}) {
  const token = await getAccessToken(accountId);

  const response = await fetch(`${config.kommo.baseUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: body ? JSON.stringify(body) : undefined
  });

  if (response.status === 401 && retry && !config.kommo.longLivedToken) {
    await refreshAccessToken(accountId);
    return kommoRequest(path, { method, body, accountId, retry: false });
  }

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!response.ok) {
    throw new Error(`Erro Kommo ${response.status} em ${path}: ${JSON.stringify(data)}`);
  }

  return data;
}

export async function listPipelines(accountId) {
  const data = await kommoRequest('/api/v4/leads/pipelines', { accountId });
  return data?._embedded?.pipelines || [];
}

export async function listStatuses(accountId, pipelineId) {
  const data = await kommoRequest(`/api/v4/leads/pipelines/${pipelineId}/statuses`, { accountId });
  return data?._embedded?.statuses || [];
}

export async function syncPipelinesAndStatuses(accountId) {
  const pipelines = await listPipelines(accountId);
  const rows = [];

  for (let pipelineIndex = 0; pipelineIndex < pipelines.length; pipelineIndex++) {
    const pipeline = pipelines[pipelineIndex];

    let statuses = pipeline?._embedded?.statuses;
    if (!Array.isArray(statuses)) {
      statuses = await listStatuses(accountId, pipeline.id);
    }

    for (let statusIndex = 0; statusIndex < statuses.length; statusIndex++) {
      const status = statuses[statusIndex];

      rows.push({
        account_id: String(accountId),
        pipeline_id: String(pipeline.id),
        pipeline_name: pipeline.name || String(pipeline.id),

        // Usa o sort oficial da Kommo quando existir.
        // Se a Kommo não enviar sort, usa a posição em que veio da API.
        // Isso evita cair em ordem alfabética no widget.
        pipeline_sort: typeof pipeline.sort === 'number' ? pipeline.sort : pipelineIndex,

        pipeline_is_active: pipeline.is_archive ? false : true,
        status_id: String(status.id),
        status_name: status.name || String(status.id),

        // Usa o sort oficial da Kommo quando existir.
        // Se não existir, usa a posição do status dentro do funil.
        status_sort: typeof status.sort === 'number' ? status.sort : statusIndex,

        status_color: status.color || null,
        status_is_active: true,
        synced_at: new Date().toISOString()
      });
    }
  }

  if (rows.length) {
    const { error } = await supabase
      .from('kommo_pipeline_status_cache')
      .upsert(rows, { onConflict: 'account_id,pipeline_id,status_id' });

    if (error) throw error;
  }

  const { error: settingsError } = await supabase
    .from('kommo_status_guard_settings')
    .upsert({
      account_id: String(accountId),
      permissive_mode: true,
      enforce_admins: true,
      block_external_api: false,
      last_sync_at: new Date().toISOString(),
      last_sync_error: null,
      updated_at: new Date().toISOString()
    }, { onConflict: 'account_id' });

  if (settingsError) throw settingsError;

  return { pipelines_count: pipelines.length, statuses_count: rows.length, rows };
}


export async function getLeadById(accountId, leadId) {
  const data = await kommoRequest(`/api/v4/leads/${leadId}`, { accountId });
  return data || null;
}
