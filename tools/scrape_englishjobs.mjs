// Bộ đọc englishjobs.de (tin tiếng Anh ở Đức). Không cần Apify.
// Dùng: node tools/scrape_englishjobs.mjs [số_trang=2]
// Ghi import/englishjobs_<ngày>.json; sau đó chạy node tools/import_apify.mjs để lọc.
// Lưu ý: phần lớn tin ở đây là link chuyển hướng sang StepStone/Talent/...; bộ đọc cố lấy link đích,
// nhưng thường KHÔNG có mô tả đầy đủ (chỉ tiêu đề, công ty, nơi làm việc). /eval sẽ phải mở link để đọc.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, loadTitles } from './config.mjs';

const CONFIG = loadConfig();
const PAGES = Number(process.argv[2]) || 2;
const BASE = 'https://englishjobs.de';
// Trang tiếng Anh: thêm bản dịch Werkstudent -> working student, Praktikum -> internship, kèm thành phố
const english = (t) => t.replace(/werkstudent(in)?/i, 'working student').replace(/praktikum|praktikant(in)?/i, 'internship');
const PLACES = CONFIG.cities.length ? CONFIG.cities : [''];
const QUERIES = [...new Set(loadTitles().flatMap((t) => [t, english(t)]).flatMap((t) => PLACES.map((p) => `${t} ${p}`.trim().toLowerCase())))];
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36', 'Accept-Language': 'en' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const decode = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function isoDate(text) { // "December 2" -> 2026-12-02 (năm hiện tại, hoặc năm trước nếu rơi vào tương lai)
  const m = text.toLowerCase().match(/^([a-z]+)\s+(\d{1,2})$/);
  const mi = m ? MONTHS.indexOf(m[1]) : -1;
  if (mi < 0) return '';
  const now = new Date();
  let y = now.getFullYear();
  if (new Date(y, mi, Number(m[2])) > now) y--;
  return `${y}-${String(mi + 1).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
}

async function get(url, opts = {}) {
  for (let i = 1; i <= 3; i++) {
    try {
      const res = await fetch(url, { headers: HEADERS, ...opts });
      if (res.status === 403 || res.status === 429) { await sleep(2000 * i); continue; }
      return res;
    } catch { await sleep(1000 * i); }
  }
  return null;
}

function parseCards(html) {
  const cards = [];
  const parts = html.split(/<div id="([^"]+)" class="job js-job/).slice(1);
  for (let i = 0; i < parts.length; i += 2) {
    const id = parts[i], body = parts[i + 1].split('<!-- end result -->')[0];
    const href = body.match(/<a href="([^"]+)"[^>]*class="[^"]*js-joblink/) || body.match(/<a[^>]*js-joblink[^>]*href="([^"]+)"/);
    const title = body.match(/itemprop="title"[^>]*>([\s\S]*?)<\/h3>/);
    const lis = [...body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => decode(m[1])).filter(Boolean);
    if (!href || !title) continue;
    cards.push({
      id, href: decode(href[1]).replace(/&amp;/g, '&'), title: decode(title[1]),
      company: lis[0] || '', location: lis[1] || '', date: lis[2] || '', tags: lis.slice(3).join(', '),
    });
  }
  return cards;
}

const found = new Map();
for (const q of QUERIES) {
  for (let p = 1; p <= PAGES; p++) {
    const res = await get(`${BASE}/search?q=${encodeURIComponent(q)}${p > 1 ? `&page=${p}` : ''}`);
    if (!res?.ok) { console.log(`"${q}" trang ${p}: lỗi ${res?.status ?? 'mạng'}`); break; }
    const cards = parseCards(await res.text());
    let fresh = 0;
    for (const c of cards) if (!found.has(c.id)) { found.set(c.id, c); fresh++; }
    console.log(`"${q}" trang ${p}: ${cards.length} tin, ${fresh} mới`);
    if (!cards.length) break;
    await sleep(500);
  }
}

// Link đích: tin nội bộ (/job/...) dùng luôn; link /clickout/ thì đọc header Location (không tải trang đích).
async function finalUrl(c) {
  const abs = c.href.startsWith('http') ? c.href : BASE + c.href;
  if (!c.href.includes('/clickout/')) return { url: abs.replace(/[?&]ql=.*$/, ''), internal: true };
  const res = await get(abs, { redirect: 'manual' });
  const loc = res?.headers?.get('location');
  return { url: loc || abs, internal: false };
}

const out = [];
for (const c of found.values()) {
  const { url, internal } = await finalUrl(c);
  let description = `${c.title} – ${c.company} – ${c.location}. ${c.tags}`.trim();
  if (internal) { // trang chi tiết nội bộ có mô tả đầy đủ
    const res = await get(url);
    if (res?.ok) {
      const html = await res.text();
      const d = html.match(/itemprop="description"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/);
      if (d) description = decode(d[1]);
    }
    await sleep(300);
  } else await sleep(150);
  out.push({ url, title: c.title, company: c.company, location: c.location, description, postedAt: isoDate(c.date), source: 'englishjobs.de' });
}

const dir = path.join(ROOT, 'import');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `englishjobs_${new Date().toISOString().slice(0, 10)}.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Xong: ${out.length} tin -> ${file}`);
