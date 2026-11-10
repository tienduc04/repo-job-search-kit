// ATS check for an /apply application: prints applications/<id>/cv.html and cover_letter.html to PDF with
// headless Chrome/Edge, counts pages and words, and flags what ATS parsers choke on.
// PDF name comes from <meta name="pdf-name"> (e.g. Tien_Duc_Nguyen_CV_tesa_Investment_Controlling), else cv.pdf.
// Usage: node tools/check_cv.mjs <id>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// shortcut: Windows install paths only; set CHROME_PATH if the browser lives elsewhere
const BROWSERS = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const CHECKS = [
  [/<table/i, 'có bảng'],
  [/<(img|svg|canvas|picture)\b/i, 'có ảnh/icon/biểu đồ'],
  [/columns\s*:|grid-template/i, 'bố cục nhiều cột'],
  [/\{\{/, 'sót {{...}}'],
  [/<!--/, 'sót chú thích của mẫu'],
  [/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u25A0-\u25FF\u2B50]/u, 'emoji hoặc ký hiệu lạ'],
];

function fail(msg) {
  console.log(`Lỗi: ${msg}`);
  process.exit(1);
}

const id = (process.argv[2] || '').trim();
if (!id || /[\\/]|\.\./.test(id)) fail('cần đúng 1 id, vd. node tools/check_cv.mjs otto_werkstudent-bi-analyst');
const dir = path.join(ROOT, 'applications', id);
const docs = ['cv', 'cover_letter'].filter((d) => fs.existsSync(path.join(dir, `${d}.html`)));
if (!docs.includes('cv')) fail(`không thấy applications/${id}/cv.html`);
const browser = BROWSERS.find((p) => p && fs.existsSync(p));
if (!browser) fail('không thấy Chrome hoặc Edge; đặt biến CHROME_PATH tới chrome.exe');

for (const doc of docs) {
  const html = path.join(dir, `${doc}.html`);
  const src = fs.readFileSync(html, 'utf8');
  const name = src.match(/<meta\s+name="pdf-name"\s+content="([\w.-]+)"/i)?.[1] || doc;
  const pdf = path.join(dir, `${name}.pdf`);
  fs.rmSync(pdf, { force: true });
  try {
    execFileSync(browser, ['--headless', '--disable-gpu', '--no-pdf-header-footer', '--print-to-pdf-no-header',
      `--print-to-pdf=${pdf}`, pathToFileURL(html).href], { stdio: 'ignore', timeout: 60000 });
  } catch { /* Chrome can exit non-zero after writing the PDF; checked below */ }
  if (!fs.existsSync(pdf)) fail('trình duyệt không tạo được PDF (đóng cửa sổ Chrome đang treo rồi thử lại)');
  const pages = (fs.readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page\b/g) || []).length;

  const text = src.slice(src.search(/<body/i)).replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ');
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  const issues = CHECKS.filter(([re]) => re.test(src)).map(([, msg]) => msg);
  if (!/@/.test(text)) issues.push('không thấy email dạng chữ');
  if (pages !== 1) issues.push(`${pages} trang (cần đúng 1)`);
  const marks = text.match(/\[CẦN[^\]]*\]/g) || [];

  console.log(`${doc}: applications/${id}/${name}.pdf · ${pages} trang · ${words} từ`);
  console.log(issues.length ? `  ATS: ✗ ${issues.join(' · ✗ ')}` : '  ATS: ✓ không lỗi định dạng máy đọc');
  console.log(marks.length ? `  Còn ${marks.length} nhãn: ${marks.join(' ')}` : '  Không còn nhãn [CẦN ...]');
}
