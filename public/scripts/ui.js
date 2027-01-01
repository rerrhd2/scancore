import { t } from './i18n.js';

export const byId = id => document.getElementById(id);

export function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

export function label(tag, className, text) {
  const node = element(tag, className, t(text));
  node.dataset.i18n = text;
  return node;
}

export async function requestJson(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  let data;
  try { data = await response.json(); }
  catch { throw new Error('Сервер вернул некорректный ответ. Попробуйте ещё раз.'); }
  if (!response.ok) {
    const error = data?.error;
    const message = typeof error === 'string' ? error : error?.message;
    throw Object.assign(new Error(message || 'Не удалось получить ответ. Попробуйте позже.'), { status: response.status });
  }
  return data;
}

export function postJson(url, data, signal) {
  return requestJson(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal });
}

export function scanRequest(mode, params = {}, options) {
  const query = new URLSearchParams({ mode, ...params, t: Date.now() });
  return requestJson('/api/scan?' + query, options);
}
