import { handleChatRequest } from '../../server/lib/ai-verdict.js';

export function onRequest({ request, env }) {
  return handleChatRequest(request, env);
}
