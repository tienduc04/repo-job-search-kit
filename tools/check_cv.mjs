// ATS check for an /apply application: prints applications/<id>/cv.html and cover_letter.html to PDF with
// headless Chrome/Edge, counts pages and words, and flags what ATS parsers choke on.
// PDF name comes from <meta name="pdf-name"> (e.g. Anna_Schmidt_CV_Muster_Marketing), else cv.pdf.
// Usage: node tools/check_cv.mjs <id>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// set CHROME_PATH if the browser lives elsewhere
const BROWSERS = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];
const CHECKS = [
  [/<table/i, 'có bảng'],
  [/<img(?![^>]*class="photo")|<(svg|canvas|picture)\b/i, 'có ảnh/icon/biểu đồ (ngoài ảnh chân dung)'],
  [/<img[^>]*class="photo"[\s\S]*<h2/i, 'ảnh chân dung phải nằm sau phần chữ trong file'],
  [/columns\s*:|grid-template/i, 'bố cục nhiều cột'],
  [/\{\{/, 'sót {{...}}'],
  [/<!--/, 'sót chú thích của mẫu'],
  [/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u25A0-\u25FF\u2B50]/u, 'emoji hoặc ký hiệu lạ'],
];

function fail(msg) {
  console.log(`Lỗi: ${msg}`);
  process.exit(1);
}

// Newest first in every CV section. Entry = a <div class="row"> (date in its last <span>) plus the lines after it.
// Sort key: end date (Present = now and ongoing, a bare year = 12/YYYY), then start date; ties keep their order.
const ym = (s, isEnd) => {
  const m = s.match(/(?:(\d{2})\/)?(\d{4})/);
  return m ? Number(m[2]) * 100 + Number(m[1] || (isEnd ? 12 : 1)) : null;
};
function dateKey(d) {
  const parts = d.replace(/&ndash;|–|—/g, '-').split(/\s+-\s+|(?<=\d)-(?=\d)/);
  const start = ym(parts[0], parts.length === 1);
  const end = /present/i.test(d) ? 999999 : ym(parts[parts.length - 1], true);
  return start == null || end == null ? null : [end, start];
}
function sortSections(src) {
  const notes = [];
  const out = src.replace(/(<h2>([^<]*)<\/h2>)([\s\S]*?)(?=<h2>|<img[^>]*class="photo"|<\/body>|$)/g, (all, h2, title, body) => {
    const starts = [...body.matchAll(/<div class="row">/g)].map((m) => m.index);
    if (starts.length < 2) return all;
    const tail = body.match(/\s*$/)[0];
    const core = body.slice(0, body.length - tail.length);
    const blocks = starts.map((s, i) => core.slice(s, starts[i + 1] ?? core.length).replace(/\s+$/, ''));
    const keys = blocks.map((b) => dateKey(b.match(/<span>([^<]*)<\/span><\/div>/)?.[1] || ''));
    const name = title.replace(/&amp;/g, '&');
    if (keys.some((k) => !k)) {  // e.g. old two-row layout (location in the date column) or a missing date
      if (keys.some(Boolean)) notes.push(`mục "${name}": có dòng thiếu ngày, chưa xếp được theo thời gian`);
      return all;
    }
    const order = blocks.map((b, i) => i).sort((a, b) => keys[b][0] - keys[a][0] || keys[b][1] - keys[a][1] || a - b);
    if (order.every((o, i) => o === i)) return all;
    notes.push(`đã xếp lại mục "${name}" từ gần nhất đến xa nhất`);
    const sep = core.slice(starts[0]).match(/\n\s*(?=<div class="row">)/)?.[0] || '\n';
    return h2 + core.slice(0, starts[0]) + order.map((i) => blocks[i]).join(sep) + tail;
  });
  return { out, notes };
}

if (process.argv[2] === '--self-test') {  // node tools/check_cv.mjs --self-test
  const row = (d, t) => `<div class="row"><span><b>${t}</b></span><span>${d}</span></div>\n<p class="item">• ${t} bullet</p>`;
  const cv = `<h2>Projects</h2>\n${['2023', '11/2024', '2026 &ndash; Present', '12/2025', '2025', '2026'].map((d, i) => row(d, 'P' + i)).join('\n')}\n\n<h2>Experience</h2>\n${row('09/2024 &ndash; 11/2024', 'AAA')}\n${row('12/2025 &ndash; 03/2026', 'BBB')}\n\n<h2>Skills</h2>\n<p>x</p>\n`;
  const { out, notes } = sortSections(cv);
  const seq = [...out.matchAll(/<b>(\w+)<\/b>/g)].map((m) => m[1]).join(' ');
  if (seq !== 'P2 P5 P3 P4 P1 P0 BBB AAA') fail(`self-test: thứ tự sai: ${seq}`);
  if (!out.includes('P5 bullet</p>\n<div class="row">') || !out.includes('AAA bullet</p>\n\n<h2>Skills')) fail('self-test: mất định dạng xuống dòng');
  if (notes.length !== 2 || sortSections(out).notes.length) fail('self-test: ghi chú sai');
  const noDate = cv.replace('<span>2023</span>', '<span></span>');
  if (sortSections(noDate).out.indexOf('P0') > sortSections(noDate).out.indexOf('P1')) fail('self-test: xếp mục thiếu ngày');
  console.log('self-test OK');
  process.exit(0);
}

const id = (process.argv[2] || '').trim();
if (!id || /[\\/]|\.\./.test(id)) fail('cần đúng 1 id, vd. node tools/check_cv.mjs otto_werkstudent-bi-analyst');
const dir = path.join(ROOT, 'applications', id);
const docs = ['cv', 'cover_letter'].filter((d) => fs.existsSync(path.join(dir, `${d}.html`)));
if (!docs.includes('cv')) fail(`không thấy applications/${id}/cv.html`);
const browser = BROWSERS.find((p) => p && fs.existsSync(p));
if (!browser) fail('không thấy Chrome hoặc Edge; đặt biến môi trường CHROME_PATH tới file chạy của trình duyệt');

for (const doc of docs) {
  const html = path.join(dir, `${doc}.html`);
  let src = fs.readFileSync(html, 'utf8');
  let orderNotes = [];
  if (doc === 'cv') {  // fix the order before printing, so the PDF always matches
    const sorted = sortSections(src);
    orderNotes = sorted.notes;
    if (sorted.out !== src) fs.writeFileSync(html, (src = sorted.out));
  }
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
  // date column = last <span> of each .row (CV only); bullets like "FY2025–FY2034" are not checked
  const badDates = [...src.matchAll(/<span>([^<]*\d{4}[^<]*)<\/span><\/div>/g)].map((m) => m[1].replace(/&ndash;/g, '–'))
    .filter((d) => !/^\d{2}\/\d{4}( – (\d{2}\/\d{4}|Present))?( \(expected\))?$/.test(d));
  if (badDates.length) issues.push(`ngày chưa đúng dạng MM/YYYY – MM/YYYY: ${badDates.join('; ')} (chỉ có năm thì hỏi tôi tháng)`);
  const photo = src.match(/<img[^>]*class="photo"[^>]*src="([^"]+)"/i)?.[1];
  if (photo && !fs.existsSync(path.resolve(dir, photo))) issues.push(`không thấy file ảnh ${photo}`);
  if (pages !== 1) issues.push(`${pages} trang (cần đúng 1)`);
  const marks = text.match(/\[CẦN[^\]]*\]/g) || [];

  console.log(`${doc}: applications/${id}/${name}.pdf · ${pages} trang · ${words} từ`);
  for (const n of orderNotes) console.log(`  Thứ tự: ${n}`);
  console.log(issues.length ? `  ATS: ✗ ${issues.join(' · ✗ ')}` : '  ATS: ✓ không lỗi định dạng máy đọc');
  console.log(marks.length ? `  Còn ${marks.length} nhãn: ${marks.join(' ')}` : '  Không còn nhãn [CẦN ...]');
}
