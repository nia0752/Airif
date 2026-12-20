# GoRif AI

Chat AI dengan banyak model gratis. Backend: Netlify Function. API key hanya ada di Environment variables Netlify.

## Fitur

- Chat dengan beberapa model (pilih di pojok atas)
- Tombol **+**: lampirkan file, buat gambar, ngobrol suara
- Lampiran: gambar, video (dibaca per frame, maks 8), PDF, Word (.docx), Excel (.xlsx/.xls/.ods), PowerPoint (.pptx), ZIP, teks dan kode. Yang tidak didukung: format lama seperti .doc dan .ppt, PDF hasil scan, suara dalam video.
- Buat gambar: ketik "buatkan gambar ..." di chat. Memakai Cloudflare Workers AI kalau terpasang, kalau tidak memakai Pollinations
- Batas pemakaian per orang dan total per hari

## Environment variables

| Nama | Fungsi |
|---|---|
| `GEMINI_API_KEY` | Model Gemini (aistudio.google.com/apikey) |
| `GROQ_API_KEY` | Llama dan GPT-OSS (console.groq.com/keys) |
| `OPENROUTER_API_KEY` | OpenRouter Gratis (openrouter.ai/keys) |
| `CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_API_TOKEN` | Pembuat gambar (Cloudflare Workers AI, FLUX). Tanpa ini dipakai Pollinations dengan jeda 45 detik |
| `IMAGE_DAILY_LIMIT` / `IMAGE_TOTAL_LIMIT` | Gambar per orang (bawaan 5) dan total (bawaan 60) per hari |
| `OWNER_PHRASE` | Frasa rahasia: kalau diketik di chat, batas pemakaian hilang di perangkat itu |
| `DAILY_LIMIT` | Pesan per orang per hari (bawaan 15) |
| `TOTAL_LIMIT` | Pesan semua orang per hari (bawaan 100) |

Isi minimal satu key model. Isi nilainya di kolom **Live app (Production)** dan centang **Contains secret values**.

## Menambah model

Buka `netlify/functions/chat.js`, salin satu baris di daftar `MODELS`, lalu ubah `id`, `name`, `model`, dan `key`.
Tambahkan `vision: true` hanya kalau modelnya bisa membaca gambar.

## Deploy di Cloudflare (Workers + aset statis)

File: `wrangler.jsonc`, `src/worker.js`. (Versi Netlify lama masih ada di `netlify/` dan `netlify.toml`.)

1. Buat KV: `npx wrangler kv namespace create USAGE`, lalu tulis `"id"` yang keluar ke `kv_namespaces` di `wrangler.jsonc`.
2. Buat R2: `npx wrangler r2 bucket create gorif-assets`.
3. Unggah mesin video (sekali saja), file ada di `node_modules/@ffmpeg/core/dist/umd/` setelah `npm install`:
   `npx wrangler r2 object put gorif-assets/ffmpeg-core.wasm --file node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.wasm --content-type application/wasm --remote`
4. Di dashboard: Workers & Pages, Create, Import repo. Build command `npm run build`, deploy command `npx wrangler deploy`.
5. Settings, Variables and Secrets: isi `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `OWNER_PHRASE`, dan opsional `DAILY_LIMIT`, `TOTAL_LIMIT`, `IMAGE_DAILY_LIMIT`, `IMAGE_TOTAL_LIMIT`. Pembuat gambar memakai binding Workers AI, tidak perlu `CLOUDFLARE_API_TOKEN`.
