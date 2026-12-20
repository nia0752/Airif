// Menyalin library pembuat/pembaca file ke public/lib agar dimuat dari situs sendiri (tidak bergantung CDN yang bisa diblokir).
const fs = require('fs'), path = require('path');
const FILES = ['jszip/dist/jszip.min.js', 'pdfjs-dist/build/pdf.min.js', 'pdfjs-dist/build/pdf.worker.min.js', 'mammoth/mammoth.browser.min.js',
  'xlsx/dist/xlsx.full.min.js', 'pptxgenjs/dist/pptxgen.bundle.js', 'docx/build/index.js', 'jspdf/dist/jspdf.umd.min.js'];
for (const f of FILES) {
  try { const to = path.join('public/lib', f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join('node_modules', f), to); }
  catch (e) { console.warn('lewati', f, e.message); }
}
// Mesin video: file kecil ke aset statis; ffmpeg-core.wasm (>25 MB) sengaja dilewati, disimpan di R2.
for (const dir of ['@ffmpeg/ffmpeg/dist/umd', '@ffmpeg/core/dist/umd']) {
  try { for (const f of fs.readdirSync(path.join('node_modules', dir))) { if (f.endsWith('.wasm')) continue; fs.mkdirSync('public/ffmpeg', { recursive: true }); fs.copyFileSync(path.join('node_modules', dir, f), path.join('public/ffmpeg', f)); } }
  catch (e) { console.warn('lewati', dir, e.message); }
}
