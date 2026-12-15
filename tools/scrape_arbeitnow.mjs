// Bộ đọc Arbeitnow qua API công khai (miễn phí, không cần khóa): https://www.arbeitnow.com/api/job-board-api
// Ghi nguồn: tin lấy từ Arbeitnow (https://www.arbeitnow.com) — điều khoản API mong được dẫn link về trang.
// API không tìm theo từ khóa: tải các trang mới nhất (sắp theo created_at) rồi lọc phía client
// theo loại việc + thành phố trong profile/config.json. import_apify.mjs lọc tiếp theo ngành.
// Dùng: node tools/scrape_arbeitnow.mjs [số_ngày=14]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, makeFilter } from './config.mjs';

const FILTER = makeFilter(loadConfig());
const DAYS = Number(process.argv[2]) || 14;
const BASE = 'https://www.arbeitnow.com/api/job-board-api';
const MAX_PAGES = 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (res.status === 429) { await sleep((Number(res.headers.get('retry-after')) || 30) * 1000); continue; }
      if (res.ok) return await res.json();
      console.log(`  ! HTTP ${res.status} ${url}`);
      if (res.status < 500) return null;
    } catch (e) {
      if (i === 3) { console.log(`  ! ${e.message}`); return null; }
    }
    await sleep(2000 * i);
  }
  return null;
}

const cutoff = Date.now() / 1000 - DAYS * 86400;
const out = [];
let url = `${BASE}?page=1`, pages = 0, total = 0, tooOld = false;
while (url && pages < MAX_PAGES && !tooOld) {
  const data = await getJson(url);
  if (!data) break;
  pages++;
  for (const j of data.data || []) {
    total++;
    if (j.created_at < cutoff) { tooOld = true; continue; }
    const text = [j.title, ...(j.tags || []), ...(j.job_types || [])].join(' ');
    if (!FILTER.includeText(text) || !FILTER.locationOk(j.location || (j.remote ? 'Remote' : ''))) continue;
    out.push({
      url: j.url,
      title: j.title || '',
      company: j.company_name || '',
      location: j.location || '',
      description: [j.description || '', `Tags: ${(j.tags || []).join(', ')}`, `Job types: ${(j.job_types || []).join(', ')}`, j.remote ? 'Remote: yes' : ''].join('\n'),
      postedAt: new Date(j.created_at * 1000).toISOString().slice(0, 10),
      source: 'Arbeitnow',
    });
  }
  url = data.links?.next || null;
  await sleep(1000);
}
console.log(`Arbeitnow: ${pages} trang, ${total} tin, ${out.length} tin đúng loại việc và địa điểm (trong ${DAYS} ngày)`);

const dir = path.join(ROOT, 'import');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `arbeitnow_${new Date().toISOString().slice(0, 10)}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Xong: ${out.length} tin -> ${file}`);
