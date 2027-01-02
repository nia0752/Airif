// Semua API key hanya dibaca di server, dari Variables Cloudflare.
//
// MENAMBAH MODEL: tambahkan satu baris di MODELS.
//   provider 'gemini'      -> API Google Gemini
//   provider 'openai'      -> API format OpenAI (Groq, OpenRouter, dll.), isi `url`
//   provider 'chatgpt-web' -> Worker chatgpt2api-cf (URL di CHATGPT_WEB_URL, key opsional di CHATGPT_WEB_KEY)
//   key                    -> nama Environment Variable yang menyimpan API key-nya
//   vision: true           -> model boleh menerima gambar dan frame video
// Model hanya muncul di aplikasi kalau key-nya sudah diisi.
import { keysApi, authKey, takeUse } from './keys.js';

const MODELS = [
  { id: 'gemini', name: 'Gemini Flash Lite', provider: 'gemini', model: 'gemini-3.5-flash-lite', key: 'GEMINI_API_KEY', vision: true },
  { id: 'groq-gpt-oss-20b', name: 'GPT-OSS 20B (Groq)', provider: 'openai', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-20b', key: 'GROQ_API_KEY' },
  { id: 'groq-gpt-oss', name: 'GPT-OSS 120B (Groq)', provider: 'openai', url: 'https://api.groq.com/openai/v1/chat/completions', model: 'openai/gpt-oss-120b', key: 'GROQ_API_KEY' },
  { id: 'openrouter-free', name: 'OpenRouter Gratis', provider: 'openai', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'openrouter/free', key: 'OPENROUTER_API_KEY', vision: true },

  // === 3 model baru ===
  { id: 'or-intellect-4', name: 'INTELLECT-4 (OR free)', provider: 'openai', url: 'https://openrouter.ai/api/v1/chat/completions', model: 'prime-intellect/intellect-4:free', key: 'OPENROUTER_API_KEY' },

  { id: 'zai-glm-4.7-flash', name: 'GLM-4.7 Flash (Z.ai)', provider: 'openai', url: 'https://api.z.ai/api/paas/v4/chat/completions', model: 'glm-4.7-flash', key: 'ZAI_API_KEY' },
  { id: 'zai-glm-4.6v-flash', name: 'GLM-4.6V Flash (Z.ai)', provider: 'openai', url: 'https://api.z.ai/api/paas/v4/chat/completions', model: 'glm-4.6v-flash', key: 'ZAI_API_KEY', vision: true },
  { id: 'plugsky-micro', name: 'Plugsky Micro', provider: 'openai', url: 'https://api.plugsky.com/v1/chat/completions', model: 'plugsky-micro', key: 'PLUGSKY_API_KEY' },
  { id: 'mixlayer-qwen', name: 'Qwen3.5 4B (Mixlayer)', provider: 'openai', url: 'https://models.mixlayer.ai/v1/chat/completions', model: 'qwen/qwen3.5-4b-free', key: 'MIXLAYER_API_KEY' },
  { id: 'pollinations-gpt-oss', name: 'GPT-OSS 20B (Pollinations)', provider: 'openai', url: 'https://gen.pollinations.ai/v1/chat/completions', model: 'openai/gpt-oss-20b', key: 'POLLINATIONS_AI_API_KEY' },
  { id: 'gpt-web-auto', name: 'ChatGPT (web, gratis)', provider: 'chatgpt-web', model: 'auto', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-6', name: 'ChatGPT 6 (web)', provider: 'chatgpt-web', model: 'gpt-6', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-6-mini', name: 'ChatGPT 6 mini (web)', provider: 'chatgpt-web', model: 'gpt-6-mini', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-5-6', name: 'ChatGPT 5.6 (web)', provider: 'chatgpt-web', model: 'gpt-5-6', key: 'CHATGPT_WEB_URL' },
  { id: 'gpt-web-gpt-5-6-mini', name: 'ChatGPT 5.6 mini (web)', provider: 'chatgpt-web', model: 'gpt-5-6-mini', key: 'CHATGPT_WEB_URL' },
];

const FILE_RULES = ' PENTING: blok airif-file HANYA dipakai kalau pengguna jelas-jelas meminta dibuatkan file. Untuk sapaan, perkenalan, pertanyaan, atau obrolan biasa, jawab dengan teks biasa dan jangan pernah memakai blok airif-file. Kalau pengguna minta dibuatkan file (PowerPoint/PPT, Word/DOCX, Excel/XLSX, file teks atau kode seperti txt, py, js, css, html, json, csv, md, atau ZIP), jangan pernah bilang kamu tidak bisa. Tulis satu kalimat pembuka, lalu satu blok kode berlabel airif-file berisi JSON valid. Walau permintaannya singkat, isi dengan lengkap, rapi, dan profesional (tambahkan struktur dan isi yang masuk akal sendiri). Bentuk JSON: '
  + '{"type":"pptx","name":"judul","slides":[{"title":"...","subtitle":"hanya slide pertama"},{"title":"...","bullets":["maks 5 poin singkat"],"notes":"..."}]} (6-10 slide); '
  + '{"type":"docx","name":"judul","blocks":[{"h":1,"text":"..."},{"p":"..."},{"ul":["..."]},{"ol":["..."]},{"table":[["Kolom A","Kolom B"],["isi","isi"]]}]}; '
  + '{"type":"xlsx","name":"judul","sheets":[{"name":"Sheet1","rows":[["header"],["data"]]}]} (baris pertama header; rumus ditulis teks berawalan =, misal "=SUM(B2:B9)"); '
  + '{"type":"pdf","name":"judul","blocks":[sama seperti docx]}; '
  + '{"type":"file","name":"app.py","content":"..."} untuk SEMUA jenis file berbasis teks, apa pun ekstensinya (html, css, js, ts, py, java, c, php, sql, json, xml, yaml, csv, md, txt, svg, ics, sh, bat, ini, log, dan lain-lain; file html dan svg bisa dilihat langsung di aplikasi); '
  + '{"type":"zip","name":"proyek.zip","files":[{"name":"index.html","content":"..."}]}. '
  + 'String dalam JSON harus di-escape dengan benar (\\n untuk baris baru). ISI FILE HARUS HANYA isi yang diminta pengguna, persis seperti perintahnya (misal diminta isi "hallo word" maka content-nya hanya "hallo word"). Jangan masukkan salam, penjelasan, komentar, emoji, gaya bicara, atau kalimat penutup ke dalam file; semua balasan percakapan ditulis di luar blok, sebelum atau sesudahnya. Di dalam teks dokumen boleh memakai **tebal** dan *miring*. Beberapa file dibuat dengan beberapa blok. '
  + 'Lampiran berformat biner datang sebagai laporan (jenis file, awal dalam hex, teks yang terbaca): jelaskan apa yang bisa disimpulkan, dan kalau pengguna butuh isi lengkapnya, tulis kode Python yang bisa mereka jalankan untuk membacanya.';
const PERSONAS = {
  zamrud: 'Gaya bicara: ramah, santai, jelas.',
  laut: 'Gaya bicara: tenang dan adem, mengalir seperti ombak; sesekali analogi laut, jangan berlebihan.',
  pink: 'Gaya bicara: manis, ceria, hangat, menyapa dengan "kak", sesekali emoji lucu (💕✨🌸), tetap akurat.',
  lavender: 'Gaya bicara: lembut, puitis, menenangkan.',
  sunset: 'Gaya bicara: semangat, hangat, penuh energi, kalimat pendek yang memotivasi.',
  malam: 'Gaya bicara: santai, singkat, cool, to the point, sedikit humor kering.',
  ungu: 'Gaya bicara: misterius, elegan, futuristik, seperti AI sci-fi yang ramah dan to the point.',
  kaca: 'Gaya bicara: jernih, tenang, modern; kalimat bersih dan ringkas, elegan, sedikit nuansa bening seperti kristal tanpa berlebihan.',
};
const SYSTEM = 'Kamu adalah Airif, asisten cerdas, ramah, dan langsung pada intinya. Jawab dalam bahasa pengguna. Gunakan Markdown seperlunya. Aplikasi ini punya pembuat gambar: kalau pengguna minta dibuatkan gambar, arahkan dia menulis permintaan seperti "buatkan gambar kucing astronot", dan jangan pernah bilang kamu tidak bisa membuat gambar.' + FILE_RULES;
// Mode alat dari menu + (Canvas, Musik, Deep research, Pelajaran terpadu)
const TOOL_RULES = {
  research: ' [MODE DEEP RESEARCH] Lakukan riset mendalam dan verifikasi fakta dengan pencarian web bila tersedia. Susun jawaban: (1) Ringkasan eksekutif, (2) Temuan utama beserta sumber, (3) Analisis, (4) Kesimpulan dan rekomendasi. Sebut tanggal atau sumber bila relevan.',
  learn: ' [MODE PELAJARAN TERPADU] Ajar langkah demi langkah dengan struktur: (1) Konsep dasar dan alasan pentingnya, (2) Penjelasan detail dengan analogi, (3) Contoh konkret, (4) Latihan soal beserta pembahasan, (5) Ringkasan poin kunci. Bahasa mudah dipahami, dan cek pemahaman di akhir tiap bagian.',
  canvas: ' [MODE CANVAS] Balas dengan satu blok kode lengkap dalam SATU pagar ``` (bukan blok airif-file). Kalau HTML/CSS/JS, buat yang langsung jalan di browser dalam satu file. Di luar blok cukup 1-2 kalimat pembuka.',
  music: ' [MODE MUSIK] Kamu komposer. Balas HANYA dengan JSON sesuai format yang diminta, tanpa markdown atau teks lain.',
};
const VOICE_RULE = ' Ini percakapan suara: jawab singkat dan natural (1-3 kalimat), tanpa Markdown, tanpa daftar, tanpa emoji.';

const json = (statusCode, obj) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(obj),
});

let ENV = {};   // diisi tiap request dari env Worker
// Key Gemini: GEMINI_KEYS (daftar dipisah koma/baris, atau JSON array) dan/atau GEMINI_API_KEY. Dipakai bergantian; key yang kena limit istirahat sebentar.
const geminiKeys = () => {
  const raw = String(ENV.GEMINI_KEYS || '').trim(); let list = [];
  try { const a = JSON.parse(raw); if (Array.isArray(a)) list = a.map(String); } catch { list = raw.split(/[\n,]+/); }
  return [...new Set([...list, ENV.GEMINI_API_KEY].map((s) => String(s || '').trim()).filter(Boolean))];
};
const hasKey = (m) => (m.provider === 'gemini' ? geminiKeys().length > 0 : m.provider === 'chatgpt-web' ? !!(ENV.CHATGPT_WEB_URL || ENV.CHATGPT_PROXY) : !!ENV[m.key]);
// Nama tampilan di pilihan model. Nama asli tetap muncul di pesan error supaya jelas model mana yang bermasalah.
const ALIAS = {
  gemini: 'Airif Riset', 'groq-gpt-oss-20b': 'Airif Kilat', 'groq-gpt-oss': 'Airif Nalar', 'openrouter-free': 'Airif Serbaguna',
  'or-intellect-4': 'Airif Logika', 'zai-glm-4.7-flash': 'Airif Coding', 'zai-glm-4.6v-flash': 'Airif Visi', 'plugsky-micro': 'Airif Mini',
  'mixlayer-qwen': 'Airif Ringan', 'pollinations-gpt-oss': 'Airif Santai', 'gpt-web-auto': 'Airif Chat', 'gpt-web-gpt-6': 'Airif Pro',
  'gpt-web-gpt-6-mini': 'Airif Pro Cepat', 'gpt-web-gpt-5-6': 'Airif Analisa', 'gpt-web-gpt-5-6-mini': 'Airif Harian',
};
const label = (m) => (ALIAS[m.id] ? `${ALIAS[m.id]} (${m.name})` : m.name);
const available = () => MODELS.filter(hasKey);
const blockedKeys = new Map();   // key -> waktu boleh dipakai lagi (per isolate)

// Penyimpanan hitungan pemakaian: Cloudflare KV (binding USAGE). Kunci kedaluwarsa sendiri setelah 2 hari.
const openStore = () => {
  if (!ENV.USAGE) throw new Error('KV binding USAGE belum dipasang');
  return { get: (k) => ENV.USAGE.get(k, 'json'), setJSON: (k, v) => ENV.USAGE.put(k, JSON.stringify(v), { expirationTtl: 172800 }) };
};
let OWNER, DAILY, TOTAL, IMG_DAILY, IMG_TOTAL;
const init = (env) => {
  ENV = env;
  OWNER = env.OWNER_PHRASE || '';            // frasa unlock owner
  DAILY = Number(env.DAILY_LIMIT) || 30;     // pesan per orang per 4 jam
  TOTAL = Number(env.TOTAL_LIMIT) || 400;    // pesan semua orang per 4 jam
  IMG_DAILY = Number(env.IMAGE_DAILY_LIMIT) || 5;    // gambar per orang per hari
  IMG_TOTAL = Number(env.IMAGE_TOTAL_LIMIT) || 60;   // gambar semua orang per hari
};
const same = (a, b) => {   // perbandingan waktu-tetap
  if (!a || !b || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};
const isOwner = (event) => {
  try { return same(decodeURIComponent((event.headers || {})['x-owner'] || ''), OWNER); } catch { return false; }
};

const day = () => 'w' + Math.floor(Date.now() / (4 * 3600e3)); // jatah di-reset tiap 4 jam
// shortcut: orang dikenali dari IP, IP seluler bisa berganti dan satu WiFi berbagi jatah; upgrade ke login kalau perlu
const ipOf = (event) => {
  const h = event.headers || {};
  return String(h['cf-connecting-ip'] || h['x-forwarded-for'] || 'unknown').split(',')[0].trim().replace(/[^\w.:-]/g, '_');
};
const count = async (store, key) => (await store.get(key)) || 0;

// Membaca aliran SSE; onData dipanggil per baris "data:" (string JSON)
async function readSSE(res, onData) {
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('data:')) { const d = line.slice(5).trim(); if (d && d !== '[DONE]') onData(d); }
    }
  }
}

async function callGemini1(m, key, history, prompt, images, system, tools, onText) {
  const parts = [];
  if (prompt) parts.push({ text: prompt });
  for (const im of images) parts.push({ inline_data: { mime_type: im.mime, data: im.data } });
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m.model}:${onText ? 'streamGenerateContent?alt=sse' : 'generateContent'}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      ...(tools ? { tools } : {}),
      contents: [
        ...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })),
        { role: 'user', parts },
      ],
    }),
  });
  if (onText && res.ok) {
    let all = '';
    await readSSE(res, (d) => { try { const t = (JSON.parse(d).candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(''); if (t) { all += t; onText(t); } } catch { /* baris bukan JSON */ } });
    return all;
  }
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
}

async function callGemini(m, _k, history, prompt, images, system, tools, onText) {
  const ks = geminiKeys(), start = Math.floor(Math.random() * ks.length); let last = '';
  for (let i = 0; i < ks.length; i++) {
    const key = ks[(start + i) % ks.length];
    if ((blockedKeys.get(key) || 0) > Date.now()) continue;
    try { return await callGemini1(m, key, history, prompt, images, system, tools, onText); }
    catch (e) {
      const limit = /"code":\s*429|RESOURCE_EXHAUSTED/.test(e.message), bad = /"code":\s*(400|401|403)|API_KEY_INVALID|API key not valid/.test(e.message);
      if (!limit && !bad) throw e;
      blockedKeys.set(key, Date.now() + (limit ? 60000 : 300000)); last = e.message.slice(0, 120);
    }
  }
  throw new Error(`Semua key Gemini sedang kena limit atau ditolak. ${last}`);
}

async function callOpenAI(m, key, history, prompt, images, system, tools, onText) {
  const content = images.length
    ? [{ type: 'text', text: prompt }, ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } }))]
    : prompt;
  const res = await fetch(m.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: m.model,
      messages: [
        { role: 'system', content: system },
        ...history.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
        { role: 'user', content },
      ],
      ...(onText ? { stream: true } : {}),
    }),
  });
  if (onText && res.ok) {
    let all = '';
    await readSSE(res, (d) => { try { const t = JSON.parse(d).choices?.[0]?.delta?.content; if (t) { all += t; onText(t); } } catch { /* baris bukan JSON */ } });
    return all;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Model gratis OpenRouter sering kena limit atau dicabut: coba router gratis sebagai cadangan
    if ((res.status === 429 || res.status === 404) && /openrouter/.test(m.url) && m.model.endsWith(':free')) return callOpenAI({ ...m, model: 'openrouter/free' }, key, history, prompt, images, system, tools, onText);
    throw new Error(`${res.status}: ${String(data?.error?.message || data?.message || JSON.stringify(data)).slice(0, 200)}`);
  }
  return data.choices?.[0]?.message?.content || '';
}

async function callChatGPTWeb(m, _k, history, prompt, images, system, _tools, onText) {
  // Worker lain di akun yang sama tidak bisa dipanggil lewat alamat workers.dev (hasilnya 404): pakai service binding CHATGPT_PROXY.
  const base = (ENV.CHATGPT_WEB_URL || 'https://chatgpt2api-cf.internal').replace(/\/$/, '');
  if (!ENV.CHATGPT_PROXY && !ENV.CHATGPT_WEB_URL) throw new Error('CHATGPT_WEB_URL belum diset di Worker Secrets.');
  const doFetch = ENV.CHATGPT_PROXY ? (u, o) => ENV.CHATGPT_PROXY.fetch(u, o) : fetch;
  const content = images.length
    ? [{ type: 'text', text: prompt }, ...images.map((im) => ({ type: 'image_url', image_url: { url: `data:${im.mime};base64,${im.data}` } }))]
    : prompt;
  const res = await doFetch(`${base}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(ENV.CHATGPT_WEB_KEY ? { Authorization: `Bearer ${ENV.CHATGPT_WEB_KEY}` } : {}),
    },
    body: JSON.stringify({
      model: m.model,
      messages: [
        { role: 'system', content: system },
        ...history.map((h) => ({ role: h.role === 'model' ? 'assistant' : 'user', content: h.text })),
        { role: 'user', content },
      ],
      stream: false,
    }),
  });
  const raw = await res.text(), data = (() => { try { return JSON.parse(raw); } catch { return {}; } })();
  if (!res.ok) throw new Error(`ChatGPT web ${res.status}: ${data?.error?.message || raw.slice(0, 120)}`);
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('ChatGPT web mengembalikan jawaban kosong.');
  if (onText) onText(text);
  return text;
}

// Prompt singkat -> prompt FLUX yang kaya. Gagal atau lambat (>5 dtk) = pakai prompt asli.
async function enhance(prompt) {
  const m = MODELS.find((x) => hasKey(x) && x.id !== 'openrouter-free') || MODELS.find(hasKey);
  if (!m) return prompt;
  const sys = 'Ubah ide gambar pengguna menjadi satu prompt bahasa Inggris untuk model FLUX, 40-70 kata: subjek jelas, komposisi, pencahayaan, suasana, lensa/gaya (misal cinematic photography, sharp focus, rich detail), warna. Pertahankan maksud asli, jangan menambah teks di dalam gambar. Balas HANYA prompt-nya.';
  try {
    const call = ({ gemini: callGemini, 'chatgpt-web': callChatGPTWeb }[m.provider] || callOpenAI);
    const out = await Promise.race([call(m, ENV[m.key], [], prompt, [], sys), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000))]);
    const t = String(out || '').replace(/^["'\s]+|["'\s]+$/g, '');
    return t.length > 10 && t.length < 900 ? t : prompt;
  } catch (e) { console.error('enhance:', e.message); return prompt; }
}

async function makeImage(prompt, owner, ip, d) {
  if (!ENV.AI) return json(501, { error: 'Pembuat gambar belum dipasang di server.' });
  if (!prompt.trim()) return json(400, { error: 'Deskripsi gambar kosong.' });
  let store, used = 0;
  if (!owner) {
    try {
      store = openStore();
      used = await count(store, `${d}/img/${ip}`);
      if (used >= IMG_DAILY) return json(429, { error: `Jatah ${IMG_DAILY} gambar sudah habis. Jatah di-reset tiap 4 jam.` });
      if ((await count(store, `${d}/img/_all`)) >= IMG_TOTAL) return json(429, { error: 'Kuota gambar aplikasi sedang penuh. Coba lagi dalam beberapa jam.' });
    } catch (e) {
      console.error('limit gambar:', e.message);
      return json(503, { error: 'Pembatas pemakaian sedang bermasalah. Coba lagi nanti.' });
    }
  }
  const better = await enhance(prompt);
  try {
    const out = await ENV.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: better, steps: 8 });
    const b64 = out && out.image;
    if (!b64) throw new Error('tidak ada gambar');
    if (store) {
      try {
        await store.setJSON(`${d}/img/${ip}`, used + 1);
        await store.setJSON(`${d}/img/_all`, (await count(store, `${d}/img/_all`)) + 1);
      } catch (e) { console.error('hitung gambar gagal:', e.message); }
    }
    return json(200, { image: `data:image/jpeg;base64,${b64}`, better, left: owner ? null : IMG_DAILY - used - 1 });
  } catch (e) {
    console.error('gambar error:', e.message);
    return json(502, { error: 'Pembuat gambar sedang bermasalah. Coba lagi sebentar lagi.' });
  }
}

// ================================================================
// DOWNLOAD HANDLER (.dl & natural language) — via Cobalt
// ================================================================
const _DL_HOSTS = [
  'youtube.com','youtu.be','tiktok.com','instagram.com','twitter.com','x.com',
  'reddit.com','redd.it','soundcloud.com','vimeo.com','pinterest.com',
  'facebook.com','fb.watch','dailymotion.com','twitch.tv','bilibili.com',
  'streamable.com','snapchat.com','tumblr.com','vk.com','rutube.ru',
  'bsky.app','loom.com','ok.ru','newgrounds.com'
];
const _DL_INTENT = /\b(unduh|download|dl|simpan|save|ambil|get)\b/i;
const _DL_MEDIA_WORD = /\b(video|vidio|audio|mp3|mp4|lagu|music|foto|gambar|photo|image|media)\b/i;

function _dlIsMediaHost(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return _DL_HOSTS.some(d => host === d || host.endsWith('.' + d));
  } catch { return false; }
}

function _dlCleanUrl(raw) {
  return String(raw || '').replace(/[.,;:!?)\]}>]+$/, '');
}

function _dlModeFromText(text) {
  const t = String(text || '').toLowerCase();
  if (/\b(mp3|audio|lagu|music|suara)\b/.test(t)) return 'audio';
  return 'auto'; // cobalt default sudah video untuk link video, gambar untuk link gambar
}

// Deteksi niat download dari prompt. Balik { url, mode } atau null.
function _dlDetectIntent(prompt) {
  const trimmed = String(prompt || '').trim();

  // 1) Perintah eksplisit: ".dl <url> [audio|video|auto]"
  const m = trimmed.match(/^\.dl\s+(\S+)(?:\s+(audio|video|auto|mp3|mp4))?\s*$/i);
  if (m) return { url: _dlCleanUrl(m[1]), mode: _dlModeFromText(m[2] || 'auto') };

  // 2) Bahasa natural + URL
  const urlMatch = trimmed.match(/(https?:\/\/[^\s]+)/i);
  if (!urlMatch) return null;
  const url = _dlCleanUrl(urlMatch[1]);
  const mediaHost = _dlIsMediaHost(url);
  const hasIntent = _DL_INTENT.test(trimmed);
  const hasMedia = _DL_MEDIA_WORD.test(trimmed);
  if (mediaHost && (hasIntent || hasMedia)) return { url, mode: _dlModeFromText(trimmed) };
  if (hasIntent && hasMedia) return { url, mode: _dlModeFromText(trimmed) };

  return null;
}

function _dlGuessType(filename) {
  const ext = String(filename || '').split('.').pop().toLowerCase();
  if (['jpg','jpeg','png','webp','gif','bmp','avif','heic'].includes(ext)) return 'image';
  if (['mp3','ogg','opus','m4a','wav','flac','aac'].includes(ext)) return 'audio';
  if (['mp4','webm','mkv','mov','m4v'].includes(ext)) return 'video';
  return 'unknown';
}

function _dlFormatError(data, httpStatus) {
  const code = (data && data.error && data.error.code) || '';
  const map = {
    'error.api.link.invalid': 'Tautan tidak valid. Pastikan link lengkap (termasuk parameter setelah tanda tanya).',
    'error.api.link.unsupported': 'Situs itu belum didukung Cobalt.',
    'error.api.link.missing': 'URL tidak terkirim ke Cobalt.',
    'error.api.rate_exceeded': 'Cobalt batasi 20/menit. Tunggu 1 menit lalu coba lagi.',
    'error.api.rate_limit': 'Rate limit Cobalt. Tunggu 1 menit.',
    'error.api.auth.key.missing': 'Cobalt butuh API key. Tambahkan COBALT_API_KEY di Worker Secrets.',
    'error.api.auth.key.invalid': 'API key Cobalt salah. Cek COBALT_API_KEY di Worker Secrets.',
    'error.api.fetch.empty': 'Server sumber tidak mengirim data. Coba lagi.',
    'error.api.fetch.critical': 'Server sumber menolak permintaan. Coba lagi beberapa menit.',
    'error.api.fetch.rate': 'Server sumber membatasi akses. Coba lagi nanti.',
    'error.api.fetch.timeout': 'Server sumber terlalu lama. Coba lagi.',
    'error.api.content.video.unavailable': 'Video tidak tersedia (dihapus / privat / dibatasi).',
    'error.api.content.video.age_restricted': 'Video dibatasi usia. Tidak bisa tanpa login.',
    'error.api.content.video.geo_blocked': 'Video diblokir di region server Cobalt.',
    'error.api.content.video.live': 'Live stream tidak bisa diunduh.',
    'error.api.content.video.transcoding': 'Video perlu transcode. Coba kualitas lebih rendah atau mode audio.',
    'error.api.youtube.login': 'YouTube minta login — Cobalt butuh cookies YouTube (konfigurasi tambahan).',
    'error.api.youtube.age': 'YouTube minta verifikasi usia.',
    'error.service.unsupported': 'Layanan tidak didukung Cobalt.',
  };
  if (code && map[code]) return map[code];
  if (httpStatus === 429) return 'Rate limit Cobalt (20/menit). Tunggu 1 menit.';
  if (httpStatus === 401 || httpStatus === 403) return 'Cobalt menolak auth. Cek COBALT_API_KEY di Worker Secrets.';
  const msg = (data && data.error && data.error.message) || '';
  return `Gagal mengunduh: ${code || msg || ('HTTP ' + (httpStatus || '?'))}`;
}

// ====== Galeri media (3 kartu) ======
const _DL_PROXY_BASE = 'https://airif.aipintar.workers.dev/api/media?url=';
function _dlProxy(u) { return _DL_PROXY_BASE + encodeURIComponent(u); }
function _dlSafeCaption(s) { return String(s || '').replace(/`/g, "'"); }

function _dlGalleryReply(g) {
  const ser = (x) => {
    const o = { url: x.url, caption: _dlSafeCaption(x.caption), ext: x.ext || 'bin' };
    if (x.audio) o.audio = { url: x.audio.url, caption: _dlSafeCaption(x.audio.caption), ext: x.audio.ext || 'mp3' };
    return o;
  };
  const foto = (g.foto || []).map(ser);
  const video = (g.video || []).map(ser);
  const audio = (g.audio || []).map(ser);
  const spec = { type: 'gallery', name: g.name || 'Media', foto, video, audio };

  const parts = [];
  if (video.length) {
    const nA = video.filter((x) => x.audio).length;
    parts.push(`${video.length} video` + (nA ? ` (${nA} audio terlampir)` : ''));
  }
  if (foto.length) parts.push(`${foto.length} foto`);
  if (audio.length) parts.push(`${audio.length} audio`);
  const sum = parts.length ? parts.join(', ') : 'tidak ada media';
  const err = g.errors && g.errors.length ? `\nSebagian gagal: ${g.errors.join('; ')}` : '';

  return `Media siap: ${sum}. Berlaku ~90 detik — segera putar/unduh.${err}\n\n\`\`\`airif-file\n${JSON.stringify(spec)}\n\`\`\``;
}

async function _dlCobaltPost(url, mode) {
  const base = (ENV.COBALT_API_URL || '').replace(/\/$/, '');
  if (!base) throw new Error('COBALT_API_URL belum diset di Worker Secrets.');
  const headers = { 'Content-Type': 'application/json', 'Accept': 'application/json' };
  if (ENV.COBALT_API_KEY) headers['Authorization'] = `Api-Key ${ENV.COBALT_API_KEY}`;
  const res = await fetch(base + '/', {
    method: 'POST', headers,
    body: JSON.stringify({ url, downloadMode: mode || 'auto' }),
  });
  let data;
  try { data = await res.json(); } catch { throw new Error(`Respons Cobalt tidak valid (HTTP ${res.status}).`); }
  return { res, data };
}

async function _dlHandle(urls, mode) {
  if (!Array.isArray(urls)) urls = [urls];
  const g = { name: 'Media', foto: [], video: [], audio: [], errors: [] };

  for (const url of urls) {
    try {
      const out = await _dlCobaltPost(url, mode);
      const { res, data } = out;

      if (!res.ok || data.status === 'error') {
        g.errors.push(_dlFormatError(data, res.status));
        continue;
      }

      if (data.status === 'picker') {
        const items = Array.isArray(data.picker) ? data.picker : [];
        if (!items.length) { g.errors.push('Cobalt tidak mengembalikan item.'); continue; }
        const baseCaption = (data.filename || 'TikTok').replace(/\.[^.]+$/, '');
        const photos = items.filter((x) => x.type === 'photo');
        const videos = items.filter((x) => x.type === 'video');
        const audios = items.filter((x) => x.type === 'audio');

        let audioEntry = null;
        if (photos.length) {
          try {
            const a = await _dlCobaltPost(url, 'audio');
            if (a.res.ok && a.data.status !== 'error') {
              const au = a.data.url || a.data.tunnel;
              if (au) {
                const afn = a.data.filename || 'audio.mp3';
                const aext = (afn.split('.').pop() || 'mp3').toLowerCase();
                audioEntry = { url: _dlProxy(au), caption: baseCaption, ext: aext };
              }
            }
          } catch {}
        }

        photos.slice(0, 30).forEach((it, i) => {
          const entry = { url: _dlProxy(it.url), caption: baseCaption, ext: 'jpg' };
          if (i === 0 && audioEntry) entry.audio = audioEntry;
          g.foto.push(entry);
        });
        if (photos.length > 30) g.errors.push(`slideshow dipotong: tampil 30 dari ${photos.length} foto`);
        videos.forEach((it) => g.video.push({ url: _dlProxy(it.url), caption: baseCaption, ext: 'mp4' }));
        audios.forEach((it) => g.audio.push({ url: _dlProxy(it.url), caption: baseCaption, ext: 'mp3' }));
        if (audioEntry && !photos.length) g.audio.push(audioEntry);
      }
      else if (data.status === 'tunnel' || data.status === 'redirect') {
        const src = data.url || data.tunnel;
        const filename = data.filename || 'media';
        const type = _dlGuessType(filename);
        const ext = (filename.split('.').pop() || '').toLowerCase() ||
                    (type === 'image' ? 'jpg' : type === 'audio' ? 'mp3' : 'mp4');
        const baseCaption = filename.replace(/\.[^.]+$/, '');
        const entry = { url: _dlProxy(src), caption: baseCaption, ext };

        if (type === 'image') g.foto.push(entry);
        else if (type === 'audio') g.audio.push(entry);
        else {
          try {
            const a = await _dlCobaltPost(url, 'audio');
            if (a.res.ok && a.data.status !== 'error') {
              const au = a.data.url || a.data.tunnel;
              if (au) {
                const afn = a.data.filename || 'audio.mp3';
                const aext = (afn.split('.').pop() || 'mp3').toLowerCase();
                entry.audio = { url: _dlProxy(au), caption: baseCaption, ext: aext };
              }
            }
          } catch {}
          g.video.push(entry);
        }
      }
      else if (data.status === 'local-processing') {
        const tunnels = Array.isArray(data.tunnel) ? data.tunnel : [data.tunnel].filter(Boolean);
        tunnels.forEach((t, i) => g.video.push({ url: _dlProxy(t), caption: 'video-' + (i + 1), ext: 'mp4' }));
      }
      else {
        g.errors.push(`Status Cobalt tidak dikenal: ${data.status}`);
      }
    } catch (e) {
      g.errors.push(e.message);
    }
  }

  if (!g.foto.length && !g.video.length && !g.audio.length) {
    return json(200, { reply: g.errors.length ? `Gagal: ${g.errors.join('; ')}` : 'Tidak ada media.' });
  }
  return json(200, { reply: _dlGalleryReply(g) });
}

  if (data.status === 'tunnel' || data.status === 'redirect') {
    const src = data.url || data.tunnel;
    const filename = data.filename || 'media';
    const type = _dlGuessType(filename);
    const ext = (filename.split('.').pop() || '').toLowerCase() || (type === 'image' ? 'jpg' : type === 'audio' ? 'mp3' : 'mp4');
    const entry = { url: _dlProxy(src), caption: filename.replace(/\.[^.]+$/, ''), ext };
    const g = { name: 'TikTok', foto: [], video: [], audio: [] };
    if (type === 'image') g.foto.push(entry);
    else if (type === 'audio') g.audio.push(entry);
    else g.video.push(entry);

    // Untuk video, ambil audio terpisah lewat Cobalt (downloadMode: audio)
    if (type === 'video') {
      try {
        const a = await _dlCobaltPost(url, 'audio');
        if (a.res.ok && a.data.status !== 'error') {
          const au = a.data.url || a.data.tunnel;
          if (au) {
            const afn = a.data.filename || 'audio.mp3';
            const aext = (afn.split('.').pop() || '').toLowerCase() || 'mp3';
            g.audio.push({ url: _dlProxy(au), caption: filename.replace(/\.[^.]+$/, ''), ext: aext });
          }
        }
      } catch (e) { /* abaikan */ }
    }
    return json(200, { reply: _dlGalleryReply(g) });
  }

  if (data.status === 'local-processing') {
    const tunnels = Array.isArray(data.tunnel) ? data.tunnel : [data.tunnel].filter(Boolean);
    const g = { name: 'TikTok', foto: [], video: [], audio: [] };
    tunnels.forEach((t, i) => {
      g.video.push({ url: _dlProxy(t), caption: 'video-' + (i + 1), ext: 'mp4' });
    });
    return json(200, { reply: _dlGalleryReply(g) });
  }

  return json(200, { reply: `Status Cobalt tidak dikenal: ${data.status}` });
}



async function handler(event, ctx = {}) {
  const owner = isOwner(event) || !!ctx.keyId;   // ctx.keyId hanya diisi router setelah API key lolos, tidak bisa dipalsukan dari body
  const ip = ipOf(event);
  const d = day();

  // GET: daftar model yang key-nya sudah terpasang + sisa jatah
  if (event.httpMethod === 'GET') {
    let used = null;
    if (!owner) { try { used = await count(openStore(), `${d}/${ip}`); } catch (e) { console.error(e.message); } }
    return json(200, { models: available().map(({ id, name, vision }) => ({ id, name: ALIAS[id] || name, vision: !!vision })), used, limit: owner ? null : DAILY, imageGen: !!ENV.AI, imageMissing: ENV.AI ? [] : ['binding AI'] });
  }
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method tidak diizinkan.' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Permintaan tidak valid.' }); }

  // Mengetik frasa owner = membuka batas di perangkat itu
  if (OWNER && same(String(body.prompt || '').trim(), OWNER)) {
    return json(200, { unlocked: true, reply: 'Mode owner aktif. Kamu tanpa batas pemakaian di perangkat ini.' });
  }

  if (body.imageGen) return makeImage(String(body.prompt || '').slice(0, 500), owner, ip, d);

  const list = available().filter((x) => !ctx.allow || ctx.allow.has(x.id));
  if (!list.length) return json(500, { error: 'Belum ada API key yang dipasang di server.' });
  const auto = body.model === 'auto';   // "Airif Auto": ganti model otomatis kalau error
  const m = list.find((x) => x.id === body.model) || list[0];

  const images = Array.isArray(body.images) ? body.images : [];
  const prompt = String(body.prompt || '').slice(0, 100000);
  if (!prompt && !images.length) return json(400, { error: 'Pesan kosong.' });
 
  if (images.length) {
    if (!auto && !m.vision) return json(400, { error: `${label(m)} belum bisa membaca gambar atau video. Pilih model lain.` });
    const bad = images.length > 10 || images.some((im) => !(im && /^image\/(jpeg|png|webp)$/.test(im.mime) && typeof im.data === 'string' && im.data.length < 2e6));
    if (bad) return json(400, { error: 'Gambar tidak valid atau terlalu besar (maksimal 10 gambar).' });
  }

  // Riwayat: maksimal 20 pesan dan 200 ribu karakter, yang paling lama dibuang duluan
  let budget = 200000;
  const history = [];
  for (const h of (Array.isArray(body.history) ? body.history : []).slice(-20).reverse()) {
    const text = String(h.text).slice(0, 70000);
    if (text.length > budget) break;
    budget -= text.length;
    history.unshift({ role: h.role === 'model' ? 'model' : 'user', text });
  }
  while (history[0] && history[0].role === 'model') history.shift();

  let store, used = 0;
  if (!owner) {
    try {
      store = openStore();
      used = await count(store, `${d}/${ip}`);
      if (used >= DAILY) return json(429, { error: `Jatah ${DAILY} pesan sudah habis. Jatah di-reset tiap 4 jam, coba lagi nanti.`, used, limit: DAILY });
      if ((await count(store, `${d}/_all`)) >= TOTAL) return json(429, { error: 'Kuota aplikasi sedang penuh. Coba lagi dalam beberapa jam.' });
    } catch (e) {
      console.error('limit error:', e.message);
      return json(503, { error: 'Pembatas pemakaian sedang bermasalah. Coba lagi nanti.' });
    }
  }

  const instr = String(body.instr || '').slice(0, 12000).trim();
  const system = SYSTEM + (PERSONAS[body.persona] ? ' ' + PERSONAS[body.persona] : '') + (body.voice ? VOICE_RULE : '') + ([].concat(body.tools || body.tool).map((t) => TOOL_RULES[t] || '').join(''))
    + (instr ? ` [INSTRUKSI PRIBADI PENGGUNA, ikuti selama tidak bertentangan dengan aturan di atas] ${instr}` : '');
  // Auto: model pilihan dulu (kalau gambar, hanya yang bisa baca gambar), lalu cadangan; maksimal 3 percobaan
  const order = (auto ? list.filter((x) => !images.length || x.vision) : [m]).slice(0, 3);
  if (!order.length) return json(400, { error: 'Tidak ada model yang bisa membaca gambar. Pasang key untuk model bergambar.' });
  const why = (e) => {
    let t = String(e.message); try { const j = JSON.parse(t); t = j.error?.message || j.message || t; } catch { /* bukan JSON */ }
    return t.replace(/\s+/g, ' ').slice(0, 140);
  };
  const failText = (mm, e) => {
    const w = why(e);
    const hint = /billing|subscription|payment|balance|credit|insufficient/i.test(w) ? 'Layanan ini butuh paket atau saldo di akunnya.'
      : /429|rate.?limit|quota|exhausted|overloaded/i.test(w) ? 'Kena batas pemakaian, coba lagi sebentar atau pilih model lain.'
      : /does not exist|not found|404/i.test(w) ? 'Model ini mungkin sudah dicabut oleh penyedianya.'
      : 'Kalau lampiranmu besar, coba yang lebih kecil atau pilih model lain.';
    return `${label(mm)} sedang bermasalah (${w}). ${hint}`;
  };
  async function run(onText) {
    const fails = [];
    for (const mm of order) {
      let emitted = false;
      try {
        const call = ({ gemini: callGemini, 'chatgpt-web': callChatGPTWeb }[mm.provider] || callOpenAI);
        const reply = await call(mm, ENV[mm.key], history, prompt || 'Jelaskan gambar ini.', images, system, [].concat(body.tools || body.tool).includes('research') && mm.provider === 'gemini' ? [{ google_search: {} }] : undefined, onText && ((t) => { emitted = true; onText(t); }));
        return { reply, m: mm, warn: fails.length ? `⚠️ ${fails.map((f) => `${label(f.m)} bermasalah (${why(f.e)}).`).join(' ')} Dijawab oleh ${ALIAS[mm.id] || mm.name}.` : '' };
      } catch (e) {
        console.error(`${mm.name} error:`, e.message);
        fails.push({ m: mm, e });
        if (emitted || mm === order[order.length - 1]) throw Object.assign(new Error(fails.map((f) => failText(f.m, f.e)).join(' ')), { shown: true });
      }
    }
  }

    const countUse = async () => {
    if (owner) return;
    try {
      await store.setJSON(`${d}/${ip}`, used + 1);
      await store.setJSON(`${d}/_all`, (await count(store, `${d}/_all`)) + 1);
    } catch (e) { console.error('hitung gagal:', e.message); }
  };
  const meta = { used: owner ? null : used + 1, limit: owner ? null : DAILY };

    // ===== Intercept perintah .dl / niat download ke Cobalt =====
  const dlIntent = !images.length ? _dlDetectIntent(prompt) : null;
  if (dlIntent) {
    const r = await _dlHandle(dlIntent.url, dlIntent.mode);
    await countUse();
    if (body.stream) {
      let reply = '';
      try { reply = JSON.parse(r.body).reply || ''; } catch {}
      const payload = `data: ${JSON.stringify({ done: true, reply, model: 'Cobalt', ...meta })}\n\n`;
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' },
        body: payload,
      };
    }
    return r;
  }
  
  if (body.stream) {
    const enc = new TextEncoder();
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store' },
      body: new ReadableStream({
        async start(ctrl) {
          const send = (o) => ctrl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`));
          try {
            const r = await run((t) => send({ t }));
            await countUse();
            send({ done: true, reply: r.reply || 'Maaf, tidak ada jawaban.', warn: r.warn, model: ALIAS[r.m.id] || r.m.name, ...meta });
          } catch (e) { send({ error: e.shown ? e.message : failText(order[0], e) }); }
          ctrl.close();
        },
      }),
    };
  }
  try {
    const r = await run(null);
    await countUse();
    return json(200, { reply: r.reply || 'Maaf, tidak ada jawaban.', warn: r.warn, model: ALIAS[r.m.id] || r.m.name, ...meta });
  } catch (e) {
    return json(502, { error: e.shown ? e.message : failText(order[0], e) });
  }
}

// ---------- Airif API key: dipakai proyek lain, formatnya kompatibel OpenAI (paket dan data key ada di keys.js) ----------
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function openaiApi(request, url) {
  const oerr = (status, message, type) => new Response(JSON.stringify({ error: { message, type } }), { status, headers: { 'Content-Type': 'application/json' } });
  const bearer = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  let found = null;
  try { if (bearer && ENV.DB) found = await authKey(ENV, bearer); } catch (e) { console.error('auth key:', e.message); return oerr(503, 'Layanan key sedang bermasalah.', 'api_error'); }
  if (!found) return oerr(401, 'API key tidak valid.', 'authentication_error');
  const allowed = available().filter((m) => !found.allow || found.allow.has(m.id));
  if (url.pathname === '/v1/models') return Response.json({ object: 'list', data: ['auto', ...allowed.map((m) => m.id)].map((id) => ({ id, object: 'model', owned_by: 'airif' })) });
  if (request.method !== 'POST') return oerr(405, 'Method tidak diizinkan.', 'invalid_request_error');
  let b; try { b = await request.json(); } catch { return oerr(400, 'JSON tidak valid.', 'invalid_request_error'); }
  const text = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p && p.type === 'text' ? p.text : '')).join('') : '');
  const msgs = Array.isArray(b.messages) ? b.messages : [];
  const conv = msgs.filter((x) => x && (x.role === 'user' || x.role === 'assistant'));
  const last = conv.pop();
  if (!last || last.role !== 'user') return oerr(400, 'Pesan terakhir harus dari role user.', 'invalid_request_error');
  // Batas per key, terpisah dari jatah chat di situs
  if (b.model && b.model !== 'auto' && !allowed.some((m) => m.id === b.model)) return oerr(403, `Model ini tidak tersedia di paket ${found.tier}. Pilih model lain atau upgrade di /keys.`, 'permission_error');
  if (!(await takeUse(ENV, found.id, found.limit))) return oerr(429, `Batas paket ${found.tier} (${found.limit} permintaan per 4 jam) sudah habis. Upgrade di /keys.`, 'rate_limit_error');
  const inner = {
    model: b.model, stream: !!b.stream, prompt: text(last.content),
    instr: msgs.filter((x) => x && x.role === 'system').map((x) => text(x.content)).join('\n'),
    history: conv.map((x) => ({ role: x.role === 'assistant' ? 'model' : 'user', text: text(x.content) })),
  };
  const r = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify(inner) }, { keyId: found.id, allow: found.allow });
  const id = 'chatcmpl-' + hex(crypto.getRandomValues(new Uint8Array(8))), created = Math.floor(Date.now() / 1000), model = b.model || 'auto';
  if (typeof r.body === 'string') {   // jawaban biasa atau error
    let j = {}; try { j = JSON.parse(r.body); } catch { /* biarkan kosong */ }
    if (r.statusCode >= 400 || j.error) return oerr(r.statusCode >= 400 ? r.statusCode : 502, j.error || 'Gagal.', r.statusCode === 429 ? 'rate_limit_error' : 'api_error');
    return Response.json({ id, object: 'chat.completion', created, model, choices: [{ index: 0, message: { role: 'assistant', content: j.reply || '' }, finish_reason: 'stop' }], usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } });
  }
  const enc = new TextEncoder(), dec = new TextDecoder();
  const chunk = (delta, fin) => `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: fin || null }] })}\n\n`;
  return new Response(new ReadableStream({
    async start(ctrl) {
      const rd = r.body.getReader(); let buf = '';
      ctrl.enqueue(enc.encode(chunk({ role: 'assistant', content: '' })));
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
          if (!line.startsWith('data:')) continue;
          let o; try { o = JSON.parse(line.slice(5)); } catch { continue; }
          if (o.t != null) ctrl.enqueue(enc.encode(chunk({ content: o.t })));
          else if (o.error) ctrl.enqueue(enc.encode(`data: ${JSON.stringify({ error: { message: o.error, type: 'api_error' } })}\n\n`));
        }
      }
      ctrl.enqueue(enc.encode(chunk({}, 'stop') + 'data: [DONE]\n\n')); ctrl.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request, env) {
    init(env);
    const url = new URL(request.url);

    // ===== Proxy media: atasi Range request untuk Cobalt tunnel =====
    if (url.pathname === '/api/media') {
      const target = url.searchParams.get('url');
      if (!target) return new Response('url kosong', { status: 400 });

      const upstream = await fetch(target);
      if (!upstream.ok) return new Response('Gagal ambil media', { status: upstream.status });

      const ct = upstream.headers.get('content-type') || 'application/octet-stream';
      const buf = await upstream.arrayBuffer();
      const total = buf.byteLength;

      const range = request.headers.get('range');
      if (!range) {
        return new Response(buf, {
          status: 200,
          headers: {
            'Content-Type': ct,
            'Content-Length': String(total),
            'Accept-Ranges': 'bytes',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m && m[1] ? parseInt(m[1], 10) : 0;
      const end = m && m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
      const chunk = buf.slice(start, end + 1);

      return new Response(chunk, {
        status: 206,
        headers: {
          'Content-Type': ct,
          'Content-Length': String(chunk.byteLength),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }

    if (url.pathname === '/api/k' && request.method === 'POST') return keysApi(request, env);
    if (url.pathname === '/v1/models' || url.pathname === '/v1/chat/completions') return openaiApi(request, url);
    if (url.pathname === '/api/chat') {
      const event = { httpMethod: request.method, headers: Object.fromEntries(request.headers), body: request.method === 'POST' ? await request.text() : '' };
      const r = await handler(event);
      return new Response(r.body, { status: r.statusCode, headers: r.headers });
    }
    // File mesin video yang terlalu besar untuk aset statis (batas 25 MB) disimpan di R2
    if (url.pathname === '/ffmpeg/ffmpeg-core.wasm' && env.FFMPEG) {
      const o = await env.FFMPEG.get('ffmpeg-core.wasm');
      if (!o) return new Response('ffmpeg-core.wasm belum diunggah ke R2', { status: 404 });
      return new Response(o.body, { headers: { 'Content-Type': 'application/wasm', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    }
    return env.ASSETS.fetch(request);
  },
};
