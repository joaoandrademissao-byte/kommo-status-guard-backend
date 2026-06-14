import dotenv from 'dotenv';
dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Variável de ambiente ausente: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  widgetApiKey: process.env.WIDGET_API_KEY || '',

  kommo: {
    baseUrl: required('KOMMO_BASE_URL').replace(/\/$/, ''),
    longLivedToken: process.env.KOMMO_LONG_LIVED_TOKEN || '',
    clientId: process.env.KOMMO_CLIENT_ID || '',
    clientSecret: process.env.KOMMO_CLIENT_SECRET || '',
    redirectUri: process.env.KOMMO_REDIRECT_URI || '',
    refreshToken: process.env.KOMMO_REFRESH_TOKEN || ''
  },

  supabase: {
    url: required('SUPABASE_URL'),
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY')
  }
};
