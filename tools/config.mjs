// Cấu hình cá nhân dùng chung cho mọi script: đọc profile/config.json (do /setup tạo).
// Kiểm tra: node tools/config.mjs --check     Tự kiểm tra bộ khớp từ: node tools/config.mjs --self-test
//
// Cách khớp từ khóa (không phân biệt hoa thường):
//   "finanz"  từ 4 ký tự trở lên: khớp cả khi nằm trong từ dài hơn (Finanzanalyse)
//   "bi"      tối đa 3 ký tự: chỉ khớp nguyên từ (không khớp "mobil")
//   "=lead"   có dấu = ở đầu: luôn khớp nguyên từ (không khớp "leadership")
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FILE = path.join(ROOT, 'profile', 'config.json');
const TITLES = path.join(ROOT, 'profile', 'search_titles.json');
const LISTS = ['job_types', 'cities', 'city_aliases', 'title_include', 'title_exclude', 'field_keywords', 'preferred_companies', 'project_dirs'];
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));

function stop(msg) { // stdout + exit 0: lỗi trong dòng !`lệnh` của Claude Code vẫn phải hiện ra
  console.log(`Lỗi: ${msg}`);
  process.exit(0);
}

export function loadConfig() {
  if (!fs.existsSync(FILE)) stop('chưa có profile/config.json. Mở Claude Code trong thư mục này và gõ /setup trước.');
  let c;
  try { c = readJson(FILE); } catch (e) { stop(`profile/config.json không phải JSON hợp lệ (${e.message}).`); }
  for (const k of LISTS) {
    c[k] ??= [];
    if (!Array.isArray(c[k]) || c[k].some((x) => typeof x !== 'string')) stop(`"${k}" trong profile/config.json phải là danh sách chuỗi.`);
    c[k] = c[k].map((x) => x.trim()).filter(Boolean);
  }
  c.remote_ok = c.remote_ok === true;
  c.radius_km = Number(c.radius_km) || 25;
  return c;
}

export function loadTitles() {
  let t;
  try { t = readJson(TITLES); } catch { stop('chưa có profile/search_titles.json (hoặc JSON hỏng). Chạy /setup.'); }
  if (!Array.isArray(t) || !t.length || t.some((x) => typeof x !== 'string')) stop('profile/search_titles.json phải là danh sách chức danh, ít nhất 1.');
  return t;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function matcher(list) { // danh sách rỗng -> null ("không lọc")
  if (!list.length) return null;
  const parts = list.map((raw) => {
    const whole = raw.startsWith('=');
    const word = whole ? raw.slice(1) : raw;
    const body = esc(word).replace(/ +/g, '[\\s-]+'); // "full time" khớp cả "full-time"
    return whole || word.length <= 3 ? `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])` : body;
  });
  const re = new RegExp(parts.join('|'), 'iu');
  return (text) => re.test(String(text || '').normalize('NFC'));
}

export function makeFilter(c) {
  const include = matcher(c.title_include), exclude = matcher(c.title_exclude), field = matcher(c.field_keywords);
  const preferred = matcher(c.preferred_companies), city = matcher([...c.cities, ...c.city_aliases]);
  return {
    typeOk: (title) => (!include || include(title)) && !(exclude && exclude(title)),
    includeText: (text) => !include || include(text),
    fieldOk: (title, company) => !field || field(title) || !!(preferred && preferred(company)),
    // địa điểm trống thì cho qua: gate địa điểm ở /eval và /inbox kiểm tra lại theo mô tả
    locationOk: (loc) => !loc || !city || city(loc) || (c.remote_ok && /remote|homeoffice/i.test(loc)),
  };
}

function check() {
  const c = loadConfig(), titles = loadTitles(), f = makeFilter(c);
  const bad = [], warn = [];
  if (!c.name) bad.push('thiếu "name"');
  if (!/^[A-Za-z0-9_]+$/.test(c.file_prefix || '')) bad.push('"file_prefix" chỉ gồm chữ không dấu, số, gạch dưới (vd. Anna_Schmidt)');
  if (!c.job_types.length) bad.push('thiếu "job_types"');
  if (!c.cities.length) warn.push('"cities" trống: lấy tin trên cả nước Đức');
  if (!c.field_keywords.length) warn.push('"field_keywords" trống: không lọc theo ngành, inbox sẽ có nhiều tin không liên quan');
  if (titles.length > 10) bad.push(`search_titles.json có ${titles.length} chức danh, tối đa 10`);
  for (const t of titles) { // chức danh tự chọn mà trượt bộ lọc của chính mình thì cào về cũng bị bỏ
    if (!f.typeOk(t)) bad.push(`chức danh "${t}" bị title_include/title_exclude loại`);
    else if (!f.fieldOk(t, '')) bad.push(`chức danh "${t}" không khớp field_keywords nào`);
  }
  for (const d of c.project_dirs) if (!fs.existsSync(d)) warn.push(`không thấy thư mục dự án: ${d}`);
  console.log(`Cấu hình: ${c.job_types.join(', ') || '?'} · ${c.cities.join(', ') || 'cả nước Đức'}${c.remote_ok ? ' + remote' : ''} · ${titles.length} chức danh · ${c.field_keywords.length} từ khóa ngành`);
  for (const w of warn) console.log(`  Lưu ý: ${w}`);
  for (const b of bad) console.log(`  ✗ ${b}`);
  console.log(bad.length ? 'Chưa đạt: sửa các dòng ✗ rồi chạy lại.' : 'Cấu hình hợp lệ.');
}

function selfTest() {
  const ok = (cond, name) => { if (!cond) { console.log(`self-test LỖI: ${name}`); process.exit(1); } };
  const m = matcher(['bi', 'finanz', '=lead', 'full time', 'm&a', 'münchen']);
  ok(m('Werkstudent BI (m/w/d)') && !m('Mobile Developer'), 'từ ngắn khớp nguyên từ');
  ok(m('Junior Finanzanalyst'), 'từ dài khớp trong từ ghép');
  ok(m('Team Lead') && !m('Leadership Program'), 'dấu =');
  ok(m('Full-Time Role') && m('Analyst M&A'), 'gạch nối và ký tự đặc biệt');
  ok(m('80331 Mu\u0308nchen'), 'umlaut dạng tách rời');
  ok(matcher([]) === null, 'danh sách rỗng');
  const f = makeFilter({ title_include: [], title_exclude: ['praktik'], field_keywords: ['pflege'], preferred_companies: ['Charité'], cities: ['Berlin'], city_aliases: [], remote_ok: true });
  ok(f.typeOk('Pflegefachkraft') && !f.typeOk('Praktikum Pflege'), 'loại việc');
  ok(f.fieldOk('Koch', 'Charité Berlin') && !f.fieldOk('Koch', 'Hotel'), 'công ty ưu tiên');
  ok(f.locationOk('10115 Berlin') && f.locationOk('Remote') && f.locationOk('') && !f.locationOk('Köln'), 'địa điểm');
  console.log('self-test OK');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === '--self-test') selfTest(); else check();
}
