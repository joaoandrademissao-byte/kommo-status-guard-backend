import { config } from './config.js';

export function requireApiKey(req, res, next) {
  // Em desenvolvimento, se WIDGET_API_KEY estiver vazio, não bloqueia.
  // Em produção, preencha sempre.
  if (!config.widgetApiKey && config.nodeEnv === 'development') return next();

  const provided = req.header('x-api-key');
  if (!provided || provided !== config.widgetApiKey) {
    return res.status(401).json({ ok: false, error: 'Não autorizado. Header x-api-key inválido ou ausente.' });
  }

  next();
}

export function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
