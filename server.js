import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleVerdictRequest, handleChatRequest } from './lib/ai-verdict.js';
import { readUploadForm } from './lib/file-upload.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json'
};

function sendJson(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function handleAiApi(req, res, handler) {
  const controller = new AbortController();
  const disconnected = () => { if (!res.writableEnded) controller.abort(); };
  req.once('aborted', disconnected);
  res.once('close', disconnected);
  try {
    const body = req.method === 'POST' ? await readBody(req, 64 * 1024) : undefined;
    const request = new Request('http://' + (req.headers.host || 'localhost') + req.url, { method: req.method, headers: req.headers, body, signal: controller.signal });
    const response = await handler(request, process.env);
    if (res.destroyed) return;
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  } catch (error) {
    if (res.destroyed) return;
    sendJson(res, error.status || 400, { error: { code: 'INVALID_REQUEST', message: error.status === 413 ? 'Слишком много данных для запроса вердикта.' : 'Не удалось прочитать запрос вердикта.' } });
  } finally {
    req.off('aborted', disconnected);
    res.off('close', disconnected);
  }
}

async function handleApi(req, res, url) {
  if (!VT_API_KEY) return sendJson(res, 500, { error: 'Не задан VT_API_KEY в .env' });

  const mode = url.searchParams.get('mode');
  const headers = { 'x-apikey': VT_API_KEY };

  try {
    if (mode === 'search' && req.method === 'GET') {
      const query = url.searchParams.get('query') || '';
      const vtRes = await fetch(
        'https://www.virustotal.com/api/v3/search?query=' + encodeURIComponent(query),
        { headers }
      );
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    if (mode === 'analysis' && req.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const vtRes = await fetch(
        'https://www.virustotal.com/api/v3/analyses/' + encodeURIComponent(id),
        { headers }
      );
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    if (mode === 'file-report' && req.method === 'GET') {
      const hash = url.searchParams.get('hash') || '';
      const vtRes = await fetch(
        'https://www.virustotal.com/api/v3/files/' + encodeURIComponent(hash),
        { headers }
      );
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    if ((mode === 'url-report' || mode === 'domain-report' || mode === 'ip-report') && req.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const map = { 'url-report': 'urls', 'domain-report': 'domains', 'ip-report': 'ip_addresses' };
      const vtRes = await fetch(
        'https://www.virustotal.com/api/v3/' + map[mode] + '/' + encodeURIComponent(id),
        { headers }
      );
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    if (mode === 'url' && req.method === 'POST') {
      const body = await readBody(req, 16 * 1024);
      let data;
      try { data = JSON.parse(body.toString('utf8')); }
      catch { return sendJson(res, 400, { error: 'Некорректный JSON' }); }
      const query = normalizeUrl(data?.query);
      if (!query) return sendJson(res, 400, { error: 'Введите HTTP или HTTPS адрес' });
      const vtRes = await fetch('https://www.virustotal.com/api/v3/urls', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ url: query || '' })
      });
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    if (mode === 'file' && req.method === 'POST') {
      if (!/^multipart\/form-data;.*boundary=/i.test(req.headers['content-type'] || '')) {
        return sendJson(res, 400, { error: 'Ожидается файл в FormData' });
      }
      const body = await readBody(req, 33 * 1024 * 1024);
      const form = await readUploadForm(new Request(url.href, { method: 'POST', headers: req.headers, body }));
      const vtRes = await fetch('https://www.virustotal.com/api/v3/files', {
        method: 'POST',
        headers,
        body: form
      });
      return sendJson(res, vtRes.status, await vtRes.json());
    }

    return sendJson(res, 400, { error: 'Неверный запрос' });
  } catch (err) {
    return sendJson(res, err.status || 502, { error: String(err.message || err) });
  }
}

const server = http.createServer((req, res) => {
  let url;
  let pathname;
  try {
    url = new URL(req.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendJson(res, 400, { error: 'Некорректный адрес' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (url.pathname === '/api/verdict' || url.pathname === '/api/chat') {
    handleAiApi(req, res, url.pathname === '/api/chat' ? handleChatRequest : handleVerdictRequest);
    return;
  }

  if (url.pathname === '/api/scan') {
    handleApi(req, res, url);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'Метод не поддерживается' });
  }
  const filePath = publicFile(pathname);
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' });
  if (req.method === 'HEAD') return res.end();
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
});

function publicFile(pathname) {
  if (pathname === '/' || pathname.startsWith('/gui/')) return path.join(root, 'index.html');
  if (['/index.html', '/style.css', '/script.js', '/verdict.js', '/file-types.js', '/ui.js', '/i18n.js', '/assistant.css', '/glass.css', '/glass.js', '/background.gif', '/background.png'].includes(pathname)) return path.join(root, pathname);
  if (/^\/Icons\/[a-zA-Z0-9_-]+\.(svg|png|jpg|ico|webp)$/i.test(pathname)) return path.join(root, pathname);
  return null;
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) {
    req.resume();
    throw Object.assign(new Error('Слишком большой запрос'), { status: 413 });
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) {
      req.resume();
      throw Object.assign(new Error('Слишком большой запрос'), { status: 413 });
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function normalizeUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.includes('://') ? value.trim() : 'https://' + value.trim());
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

const fileSettings = {};
for (const envPath of [path.join(root, '..', '.env'), path.join(root, '.env')]) {
  if (!fs.existsSync(envPath)) continue;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const separator = line.indexOf('=');
    if (separator > 0 && !line.trim().startsWith('#')) {
      const setting = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim();
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(setting)) fileSettings[setting] = value.replace(/^(["'])(.*)\1$/, '$2');
    }
  }
}
for (const [setting, value] of Object.entries(fileSettings)) {
  if (process.env[setting] === undefined) process.env[setting] = value;
}

const PORT = process.env.PORT || 3001;
const VT_API_KEY = process.env.VT_API_KEY || '';

server.listen(PORT, '127.0.0.1', () => {
  console.log(`http://localhost:${PORT}`);
});
