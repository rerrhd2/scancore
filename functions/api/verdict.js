import { handleVerdictRequest } from '../../server/lib/ai-verdict.js';

export function onRequest({ request, env }) {
  return handleVerdictRequest(request, env);
}
