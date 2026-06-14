import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';

export const supabase = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

export async function getAccountSettings(accountId) {
  const { data, error } = await supabase
    .from('kommo_status_guard_settings')
    .select('*')
    .eq('account_id', String(accountId))
    .maybeSingle();

  if (error) throw error;

  if (data) return data;

  const defaults = {
    account_id: String(accountId),
    permissive_mode: true,
    enforce_admins: true,
    block_external_api: false
  };

  const { data: inserted, error: insertError } = await supabase
    .from('kommo_status_guard_settings')
    .insert(defaults)
    .select('*')
    .single();

  if (insertError) throw insertError;
  return inserted;
}
