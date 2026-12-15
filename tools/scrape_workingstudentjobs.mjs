// Bộ đọc workingstudentjobs.de qua API chính thức /api/v1/jobs (miễn phí, không cần khóa).
// Tài liệu: https://www.workingstudentjobs.de/developers — 60 yêu cầu/phút/IP; 429 thì chờ Retry-After.
// Trang web chính bị Cloudflare chặn: chỉ dùng endpoint API, không cào HTML.
// Dùng: node tools/scrape_workingstudentjobs.mjs [số_ngày=14]
// Ghi import/workingstudentjobs_<ngày>.json cùng định dạng import_apify.mjs đọc được.
// API không trả mô tả tin: mô tả ở đây được ghép từ các trường cấu trúc (kỹ năng, ngôn ngữ, giờ, lương...).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, loadTitles } from './config.mjs';

const CONFIG = loadConfig();
const DAYS = Number(process.argv[2]) || 14;
const BASE = 'https://www.workingstudentjobs.de/api/v1/jobs';
const REF = 'jobsearch-personal';
const MAX_PAGES = 10; // mỗi lượt; limit=300 nên tối đa 3.000 tin
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Từ khóa từ profile/search_titles.json, bỏ chữ Werkstudent/Praktikum. Một tin khớp khi mọi từ của một cụm
// xuất hiện (so 5 chữ đầu) trong tiêu đề/ngành/kỹ năng, vd. "data analyst" khớp "Data Analytics".
function loadKeywords() {
  return loadTitles().map((t) => t.toLowerCase().replace(/werkstudent(in)?|working student|praktikum|praktikant(in)?|internship/g, '').trim().split(/\s+/).filter(Boolean))
    .filter((w) => w.length);
}
const KEYWORDS = loadKeywords();
const words = (s) => s.toLowerCase().split(/[^a-z0-9&äöüß]+/).filter(Boolean);
function matches(text) {
  if (!KEYWORDS.length) return true;
  const ws = words(text);
  return KEYWORDS.some((phrase) => phrase.every((k) => ws.some((w) => w.startsWith(k.slice(0, 5)))));
}

async function getJson(url) {
  for (let i = 1; i <= 4; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.status === 429) { // theo tài liệu: chờ Retry-After giây rồi gọi lại đúng URL đó
        const wait = Number(res.headers.get('retry-after')) || 60;
        console.log(`  429: chờ ${wait}s`);
        await sleep(wait * 1000);
        continue;
      }
      if (res.ok) return await res.json();
      const body = await res.json().catch(() => ({}));
      console.log(`  ! HTTP ${res.status} ${body?.error?.code || ''} ${body?.error?.message || ''}`);
      if (res.status < 500) return null;
    } catch (e) {
      if (i === 4) { console.log(`  ! ${e.message}`); return null; }
    }
    await sleep(2000 * i);
  }
  return null;
}

const since = new Date(Date.now() - DAYS * 864e5).toISOString().slice(0, 10);
// Trang này chỉ có việc sinh viên và thực tập; loại việc khác thì bỏ qua nguồn này.
const API_TYPE = { werkstudent: 'working_student', praktikum: 'internship' };
const TYPES = [...new Set(CONFIG.job_types.map((t) => API_TYPE[t.toLowerCase()]).filter(Boolean))];
if (!TYPES.length) {
  console.log('workingstudentjobs.de: bỏ qua (chỉ có Werkstudent và Praktikum, hồ sơ của bạn tìm loại khác).');
  process.exit(0);
}
const PASSES = TYPES.flatMap((type) => [
  ...CONFIG.cities.map((city) => ({ name: `${type}, city=${city}`, params: { city, type } })),
  { name: `${type}, language=en`, params: { language: 'en', type } }, // cả nước; import_apify lọc thành phố
]);

const found = new Map(); // id -> tin
for (const pass of PASSES) {
  let url = `${BASE}?${new URLSearchParams({ ...pass.params, since, limit: '300', ref: REF })}`;
  let total = 0, kept = 0, pages = 0;
  while (url && pages < MAX_PAGES) {
    const data = await getJson(url);
    if (!data) break;
    pages++;
    for (const j of data.data || []) {
      total++;
      if (found.has(j.id)) continue;
      if (!matches([j.title, j.field, j.sub_field, ...(j.skills || [])].join(' '))) continue;
      found.set(j.id, j);
      kept++;
    }
    url = data.links?.next || null;
    await sleep(1100); // dưới 60 yêu cầu/phút
  }
  console.log(`"${pass.name}" (từ ${since}): ${total} tin, ${kept} khớp từ khóa`);
}

const range = (r, unit) => (r && (r.min || r.max) ? `${[...new Set([r.min, r.max].filter((v) => v != null))].join('–')} ${unit}` : '');
const lvl = (l) => (l ? [l.level, l.cefr].filter(Boolean).join(' ') || '-' : '-'); // { level: "fluent", cefr: "C1" }
function describe(j) {
  const d = j.details || {};
  const s = j.salary;
  const lines = [
    `Field: ${[j.field, j.sub_field].filter(Boolean).join(' / ')}`,
    j.skills?.length && `Skills: ${j.skills.join(', ')}`,
    j.languages && `Languages: German ${j.languages.german}; English ${j.languages.english}`,
    (d.german_level || d.english_level) && `Language levels: German ${lvl(d.german_level)}; English ${lvl(d.english_level)}`,
    range(d.hours_per_week, 'h/week') && `Hours: ${range(d.hours_per_week, 'h/week')}`,
    (d.start?.asap || d.start?.date) && `Start: ${d.start.asap ? 'asap' : d.start.date}`,
    range(d.duration_months, 'months') && `Duration: ${range(d.duration_months, 'months')}`,
    j.working_mode && `Working mode: ${j.working_mode}${d.remote_days_max ? ` (max ${d.remote_days_max} remote days)` : ''}`,
    s && `Salary: ${[s.min, s.max].filter((v) => v != null).join('–')} ${s.currency || ''}/${s.period || ''}`,
    d.study_fields?.length && `Study fields: ${d.study_fields.join(', ')}`,
    d.benefits?.length && `Benefits: ${d.benefits.join(', ')}`,
    'Note: the API gives no full description; open the URL to read the posting.',
  ];
  return lines.filter(Boolean).join('\n');
}

const out = [...found.values()].map((j) => ({
  url: j.url, // ghi nguồn: luôn dẫn về trang tin của workingstudentjobs.de (yêu cầu của API)
  title: j.title || '',
  company: j.company?.name || '',
  location: [j.location?.postal_code, j.location?.city].filter(Boolean).join(' ') || (j.working_mode === 'remote' ? 'Remote' : ''),
  description: describe(j),
  postedAt: (j.posted_at || j.first_seen_at || '').slice(0, 10),
  source: 'workingstudentjobs.de',
}));

const dir = path.join(ROOT, 'import');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `workingstudentjobs_${new Date().toISOString().slice(0, 10)}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Xong: ${out.length} tin -> ${file}`);
if (!out.length) console.log('Không có tin nào: kiểm tra mạng hoặc https://status.workingstudentjobs.de/status/api');
