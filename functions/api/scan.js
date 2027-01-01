import { readUploadForm } from '../../server/lib/file-upload.js';

export async function onRequest({ request, env }) {
  const key = env.VT_API_KEY;
  if (!key) {
    return Response.json({ error: 'Не задан VT_API_KEY' }, { status: 500 });
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get('mode');
  const headers = { 'x-apikey': key };

  try {
    if (mode === 'search' && request.method === 'GET') {
      const query = url.searchParams.get('query') || '';
      const res = await fetch(
        'https://www.virustotal.com/api/v3/search?query=' + encodeURIComponent(query),
        { headers }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    if (mode === 'analysis' && request.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const res = await fetch(
        'https://www.virustotal.com/api/v3/analyses/' + encodeURIComponent(id),
        { headers }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    if (mode === 'file-report' && request.method === 'GET') {
      const hash = url.searchParams.get('hash') || '';
      const res = await fetch(
        'https://www.virustotal.com/api/v3/files/' + encodeURIComponent(hash),
        { headers }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    if ((mode === 'url-report' || mode === 'domain-report' || mode === 'ip-report') && request.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const map = { 'url-report': 'urls', 'domain-report': 'domains', 'ip-report': 'ip_addresses' };
      const res = await fetch(
        'https://www.virustotal.com/api/v3/' + map[mode] + '/' + encodeURIComponent(id),
        { headers }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    if (mode === 'url' && request.method === 'POST') {
      const { query } = await request.json();
      const res = await fetch('https://www.virustotal.com/api/v3/urls', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ url: query || '' })
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    if (mode === 'file' && request.method === 'POST') {
      const form = await readUploadForm(request);
      const res = await fetch('https://www.virustotal.com/api/v3/files', {
        method: 'POST',
        headers,
        body: form
      });
      return new Response(res.body, {
        status: res.status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }

    return Response.json({ error: 'Неверный запрос' }, { status: 400 });
  } catch (err) {
    return Response.json({ error: String(err.message || err) }, { status: err.status || 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
