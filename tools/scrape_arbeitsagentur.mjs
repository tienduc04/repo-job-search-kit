// Bộ đọc Arbeitsagentur Jobbörse (API công khai, miễn phí, không cần Apify).
// Dùng: node tools/scrape_arbeitsagentur.mjs [số_ngày=14]   (thành phố, bán kính, loại việc: profile/config.json)
// Ghi import/arbeitsagentur_<ngày>.json cùng định dạng import_apify.mjs đọc được,
// rồi chạy: node tools/import_apify.mjs   (hoặc /import) để lọc + thêm vào inbox.md.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, loadTitles, makeFilter } from './config.mjs';

const CONFIG = loadConfig();
const FILTER = makeFilter(CONFIG);
const DAYS = Number(process.argv[2]) || 14;
const PLACES = CONFIG.cities.length ? CONFIG.cities : ['']; // trống = cả nước

// Cụm từ khóa dài cho rất ít kết quả, nên việc sinh viên/thực tập có thêm lượt quét rộng.
const BROAD = { werkstudent: ['Werkstudent', 'Working Student'], praktikum: ['Praktikum', 'Praktikant'] };
const QUERIES = [...new Set([...loadTitles(), ...CONFIG.job_types.flatMap((t) => BROAD[t.toLowerCase()] || [])])];
const MAX_DETAILS = 300; // mỗi tin 1 lần gọi mô tả; chặn khi từ khóa quá rộng
const SERVICE = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc';
const SEARCH = `${SERVICE}/v6/jobs`; // theo README bundesAPI/jobsuche-api; v4 trả 403 (12/2026)
const BASE = `${SERVICE}/v4`; // jobdetails vẫn ở v4
const HEADERS = { 'X-API-Key': 'jobboerse-jobsuche', Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (personal job search)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
      if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (i === tries) { console.log(`  ! ${url.slice(0, 90)}… ${e.message}`); return null; }
    }
    await sleep(1500 * i);
  }
  return null;
}

const found = new Map(); // refnr -> tin
// Không lọc angebotsart: Werkstudent hay nằm ở nhóm 34 (Praktikum/Trainee/Werkstudent), không phải 1.
for (const where of PLACES) for (const q of QUERIES) {
  let total = 0, fresh = 0;
  for (let page = 1; page <= 5; page++) {
    const params = new URLSearchParams({
      was: q, ...(where && { wo: where, umkreis: String(CONFIG.radius_km) }),
      veroeffentlichtseit: String(DAYS), size: '100', page: String(page),
    });
    const data = await getJson(`${SEARCH}?${params}`);
    const list = data?.ergebnisliste || data?.stellenangebote || []; // v6 | v4
    total += list.length;
    for (const j of list) {
      const refnr = j.referenznummer || j.refnr;
      const title = j.stellenangebotsTitel || j.titel || '';
      // bỏ sớm tin sai loại việc hoặc ngành để đỡ gọi chi tiết
      if (!refnr || found.has(refnr) || !FILTER.typeOk(title) || !FILTER.fieldOk(title, j.firma || j.arbeitgeber || '')) continue;
      found.set(refnr, j);
      fresh++;
    }
    await sleep(400);
    if (list.length < 100) break;
  }
  console.log(`"${q}"${where ? ` (${where})` : ''}: ${total} tin, ${fresh} mới`);
}

const out = [];
if (found.size > MAX_DETAILS) console.log(`Có ${found.size} tin, chỉ lấy ${MAX_DETAILS} tin đầu. Thu hẹp field_keywords hoặc số ngày.`);
for (const [refnr, j] of [...found].slice(0, MAX_DETAILS)) {
  const detail = await getJson(`${BASE}/jobdetails/${Buffer.from(refnr).toString('base64')}`);
  const ort = j.stellenlokationen?.[0]?.adresse || j.arbeitsort || {};
  out.push({
    url: `https://www.arbeitsagentur.de/jobsuche/jobdetail/${refnr}`,
    title: j.stellenangebotsTitel || j.titel || '',
    company: j.firma || j.arbeitgeber || detail?.firma || '',
    location: [ort.plz, ort.ort].filter(Boolean).join(' '),
    description: detail?.stellenangebotsBeschreibung || '',
    postedAt: j.datumErsteVeroeffentlichung || j.aktuelleVeroeffentlichungsdatum || '',
    source: 'Arbeitsagentur',
  });
  await sleep(250);
}

const dir = path.join(ROOT, 'import');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `arbeitsagentur_${new Date().toISOString().slice(0, 10)}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
const noDesc = out.filter((o) => !o.description).length;
console.log(`Xong: ${out.length} tin (${noDesc} thiếu mô tả) -> ${file}`);
if (out.length === 0) console.log('Không có tin nào: kiểm tra mạng, hoặc API đổi (thử mở https://arbeitsagentur.de/jobsuche).');
