// Helper for /harvest: find the user's own project deliverables in the folders listed as "project_dirs"
// in profile/config.json, and extract their text.
//   node tools/harvest.mjs list [keyword]      compact list of candidate files (lectures, datasets, archives skipped)
//   node tools/harvest.mjs text <file> [chars] plain text of .docx / .pptx / .ipynb / code / text files (PDF: use Read)
// No dependencies: .docx/.pptx are zip files, read with a minimal zip reader + zlib.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { loadConfig } from './config.mjs';

const KEEP_EXT = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.ipynb', '.py', '.sql', '.jl', '.r', '.rmd', '.md', '.txt']);
const SKIP_DIR = /^(node_modules|\.git|__macosx|\.venv|venv|\.ipynb_checkpoints|data|datasets?|raw)$/i;
// Course material and other people's work, not the user's deliverables.
// Earlier CVs/letters are outputs, already merged into cv_master.
const SKIP_NAME = /lecture|slides?\b|session\s?\d|tutorial|week\s?\d|workshop|reading|textbook|syllabus|chapter|guide|handout|case study|sample|template|\bexam|quiz|handbook|rubric|marking|_CV_|cover_?letter|\bIT_/i;
const MAX_PER_ROOT = 130; // per folder, so the last folder is never cut off

function walk(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIR.test(e.name)) walk(p, out); continue; }
    if (!KEEP_EXT.has(path.extname(e.name).toLowerCase()) || SKIP_NAME.test(e.name) || e.name.startsWith('~$')) continue;
    out.push(p);
  }
}

function list(keyword) {
  const kw = (keyword || '').trim().toLowerCase();
  const ROOTS = loadConfig().project_dirs;
  if (!ROOTS.length) return console.log('Chưa khai thư mục dự án. Thêm đường dẫn vào "project_dirs" trong profile/config.json (vd. ["C:/Users/ban/Documents/Uni"]).');
  const hits = [], shown = [];
  for (const r of ROOTS) {
    const files = [];
    walk(r, files);
    const match = files.filter((f) => !kw || f.toLowerCase().includes(kw));
    hits.push(...match);
    shown.push(...match.slice(0, MAX_PER_ROOT));
  }
  const byDir = new Map();
  for (const f of shown) {
    const st = fs.statSync(f);
    const dir = path.dirname(f);
    const kb = Math.max(1, Math.round(st.size / 1024));
    if (!byDir.has(dir)) byDir.set(dir, []);
    byDir.get(dir).push(`${path.basename(f)} (${kb}KB, ${st.mtime.toISOString().slice(0, 7)})`);
  }
  console.log(`${hits.length} file ứng viên${kw ? ` khớp "${kw}"` : ''}${shown.length < hits.length ? `, hiện ${shown.length} (tối đa ${MAX_PER_ROOT}/thư mục; thêm từ khóa để thu hẹp)` : ''}. Ngày trong ngoặc = ngày sửa file, không phải ngày làm dự án.`);
  for (const [dir, names] of byDir) console.log(`${dir}${path.sep} ${names.join(' | ')}`);
}

// Minimal zip reader: central directory -> entries -> inflate.
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('không phải file zip hợp lệ');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count && buf.readUInt32LE(p) === 0x02014b50; n++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), extraLen = buf.readUInt16LE(p + 30), commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    files.set(name, () => { const raw = buf.subarray(start, start + size); return method === 8 ? zlib.inflateRawSync(raw) : raw; });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

function text(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.pdf') return 'PDF: dùng công cụ Read với pages (vd. "1-6").';
  if (ext === '.docx') {
    const xml = unzip(fs.readFileSync(file)).get('word/document.xml')?.().toString('utf8') || '';
    // only <w:t> runs: other text nodes are drawing offsets and field codes
    return decode(xml.split('</w:p>').map((para) => (para.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || [])
      .map((t) => t.replace(/<[^>]+>/g, '')).join('')).filter(Boolean).join('\n'));
  }
  if (ext === '.pptx') {
    const zip = unzip(fs.readFileSync(file));
    const slides = [...zip.keys()].filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
      .sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
    return slides.map((k, i) => `[Slide ${i + 1}] ` + decode((zip.get(k)().toString('utf8').match(/<a:t>[^<]*<\/a:t>/g) || [])
      .map((t) => t.slice(5, -6)).join(' '))).join('\n');
  }
  if (ext === '.xlsx') {
    const zip = unzip(fs.readFileSync(file));
    const sheets = [...zip.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).length;
    const strings = (zip.get('xl/sharedStrings.xml')?.().toString('utf8').match(/<t[^>]*>[^<]*<\/t>/g) || []).map((t) => decode(t.replace(/<[^>]+>/g, '')));
    return `${sheets} sheet. Nhãn/chữ trong file (không có số liệu ô): ${strings.join(' | ')}`;
  }
  if (ext === '.ipynb') {
    const nb = JSON.parse(fs.readFileSync(file, 'utf8'));
    return (nb.cells || []).map((c) => `[${c.cell_type}] ${[].concat(c.source || []).join('')}`).join('\n');
  }
  return fs.readFileSync(file, 'utf8');
}

const [cmd, arg, max] = process.argv.slice(2);
try {
  if (cmd === 'list') list(arg);
  else if (cmd === 'text' && arg) {
    const out = text(arg).replace(/\n{3,}/g, '\n\n').trim();
    const limit = Number(max) || 8000;
    console.log(out.length > limit ? `${out.slice(0, limit)}\n… (cắt ở ${limit}/${out.length} ký tự; thêm số ký tự ở tham số thứ 3 để đọc tiếp)` : out);
  } else console.log('Dùng: node tools/harvest.mjs list [từ khóa] | text <file> [số ký tự]');
} catch (err) {
  console.log(`Lỗi: ${err.message}`); // stdout + exit 0 so a `!` line still shows it
}
