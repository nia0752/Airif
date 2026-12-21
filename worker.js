worker.js
// Airif Worker — Gemini Edition
// Cloudflare Workers (ES modules)

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

const MODELS = [
  { id: 'gemini-2.5-flash',      name: 'Gemini 2.5 Flash',      vision: true },
  { id: 'gemini-2.5-pro',        name: 'Gemini 2.5 Pro',        vision: true },
  { id: 'gemini-2.0-flash',      name: 'Gemini 2.0 Flash',      vision: true },
  { id: 'gemini-2.0-flash-lite', name: 'Gemini 2.0 Flash Lite', vision: true },
];

const DAILY_LIMIT = 50;
const blockedKeys = new Map(); // key -> unblock timestamp (per isolate)

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });

function keys(env) {
  const raw = (env.GEMINI_KEYS || '').trim();
  if (!raw) return [];
  try {
    const a = JSON.parse(raw);
    if (Array.isArray(a)) return a.map(String).filter(Boolean);
  } catch {}
  return raw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
}

function systemPrompt(persona, voice) {
  let s = 'Kamu adalah Airif, asisten AI berbahasa Indonesia yang cerdas, jujur, dan ramah. '
        + 'Jawab dengan jelas dan akurat. Gunakan markdown bila membantu (judul, daftar, tabel, blok kode).';
  if (voice) s += ' Pengguna sedang dalam mode suara. Jawab singkat dan natural seperti percakapan, tanpa format markdown yang rumit.';
  return s;
}

async function gemini(env, model, contents, sys) {
  const ks = keys(env);
  if (!ks.length) throw new Error('Belum ada API key Gemini. Tambahkan GEMINI_KEYS di Variables and Secrets Cloudflare.');

  const start = Date.now() % ks.length;
  let last = 'tidak diketahui';

  for (let i = 0; i < ks.length; i++) {
    const idx = (start + i) % ks.length;
    const key = ks[idx];
    if ((blockedKeys.get(key) || 0) > Date.now()) continue;

    const body = { contents, generationConfig: { temperature: 0.9, maxOutputTokens: 8192 } };
    if (sys) body.systemInstruction = { parts: [{ text: sys }] };

    try {
      const res = await fetch(`${GEMINI_BASE}/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.status === 429) {
        blockedKeys.set(key, Date.now() + 60000); // kena limit → istirahat 60 detik
        last = `key #${idx + 1} kena limit`;
        continue;
      }

      if (!res.ok) {
        const txt = await res.text();
        let msg = txt;
        try { msg = JSON.parse(txt).error?.message || txt; } catch {}

        if (res.status === 401 || res.status === 403 || /api key|key not valid|invalid/i.test(msg)) {
          blockedKeys.set(key, Date.now() + 30000); // key ditolak → istirahat 30 detik
          last = `key #${idx + 1} ditolak: ${msg.slice(0, 80)}`;
          continue;
        }
        if (/token|too long|exceed/i.test(msg)) {
          throw new Error('Percakapan terlalu panjang. Mulai chat baru lalu coba lagi.');
        }
        throw new Error(`Gemini ${res.status}: ${msg.slice(0, 200)}`);
      }

      const data = await res.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const text = parts.map(p => p.text || '').join('').trim();
      if (!text) {
        const reason = data.candidates?.[0]?.finishReason;
        if (reason === 'SAFETY') throw new Error('Jawaban diblokir oleh filter keamanan Gemini. Coba ubah pertanyaan.');
        throw new Error('Gemini mengembalikan jawaban kosong.');
      }
      return text;
    } catch (e) {
      if (e.message.includes('terlalu panjang') || e.message.includes('diblokir')) throw e;
      last = e.message;
    }
  }

  throw new Error(`Semua API key Gemini gagal (${ks.length} key dicoba). Terakhir: ${last}`);
}

// ——— Kuota harian (butuh KV binding USAGE) ———
async function usage(env, ip) {
  if (!env.USAGE) return { used: 0, limit: DAILY_LIMIT };
  const key = `u:${ip}:${new Date().toISOString().slice(0, 10)}`;
  return { used: parseInt(await env.USAGE.get(key) || '0', 10), limit: DAILY_LIMIT };
}
async function bump(env, ip) {
  if (!env.USAGE) return;
  const key = `u:${ip}:${new Date().toISOString().slice(0, 10)}`;
  const n = parseInt(await env.USAGE.get(key) || '0', 10) + 1;
  await env.USAGE.put(key, String(n), { expirationTtl: 86400 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/chat') {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    }

    const ownerHdr = request.headers.get('x-owner') || '';
    const ownerKey = ownerHdr ? decodeURIComponent(ownerHdr) : '';
    const isOwner = !!(env.OWNER_KEY && ownerKey === env.OWNER_KEY);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';

    if (request.method === 'GET') {
      const u = isOwner ? { used: 0, limit: null } : await usage(env, ip);
      return json({ models: MODELS, imageGen: !!env.AI, imageMissing: [], limit: u.limit, used: u.used });
    }

    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'Body tidak valid.' }, 400); }

    // ——— Buat gambar (Cloudflare Workers AI) ———
    if (body.imageGen) {
      if (!env.AI) return json({ error: 'Pembuat gambar belum terpasang di server (binding AI).' }, 503);
      if (!isOwner) {
        const u = await usage(env, ip);
        if (u.used >= u.limit) return json({ error: 'Batas harian tercapai.' }, 429);
      }
      try {
        const out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: body.prompt });
        const bytes = new Uint8Array(await new Response(out).arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        if (!isOwner) await bump(env, ip);
        const u = isOwner ? { used: 0, limit: null } : await usage(env, ip);
        return json({
          image: `data:image/png;base64,${btoa(bin)}`,
          left: u.limit === null ? null : Math.max(0, u.limit - u.used),
          better: null,
        });
      } catch (e) {
        return json({ error: 'Pembuat gambar gagal: ' + (e.message || e) }, 500);
      }
    }

    // ——— Unlock owner: kirim kunci owner sebagai prompt ———
    if (!isOwner && env.OWNER_KEY && body.prompt === env.OWNER_KEY) {
      return json({ unlocked: true, reply: 'Mode owner aktif. Batas harian dilepas.' });
    }

    if (!isOwner) {
      const u = await usage(env, ip);
      if (u.used >= u.limit) return json({ error: `Batas harian tercapai (${u.limit} pesan). Coba lagi besok.` }, 429);
    }

    const { model, history = [], prompt = '', voice = false, persona = 'zamrud', images = [] } = body;
    if (!model) return json({ error: 'Model belum dipilih.' }, 400);

    // ——— Susun contents untuk Gemini ———
    const contents = [];
    for (const h of history) {
      if (!h.text) continue;
      contents.push({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: h.text }] });
    }

    const parts = [];
    for (const img of images) {
      if (img.data && img.mime) parts.push({ inlineData: { mimeType: img.mime, data: img.data } });
    }
    parts.push({ text: prompt || 'Jelaskan isi lampiran ini.' });
    contents.push({ role: 'user', parts });

    try {
      const reply = await gemini(env, model, contents, systemPrompt(persona, voice));
      if (!isOwner) await bump(env, ip);
      const u = isOwner ? { used: 0, limit: null } : await usage(env, ip);
      return json({ reply, used: u.used, limit: u.limit });
    } catch (e) {
      return json({ error: e.message }, 500);
    }
  },
};