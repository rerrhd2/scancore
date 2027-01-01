import { handleVerdictRequest } from '../../lib/ai-verdict.js';

export function onRequest({ request, env }) {
  return handleVerdictRequest(request, env);
}
