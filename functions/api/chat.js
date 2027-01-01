import { handleChatRequest } from '../../lib/ai-verdict.js';

export function onRequest({ request, env }) {
  return handleChatRequest(request, env);
}
