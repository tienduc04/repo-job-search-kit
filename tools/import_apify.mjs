// Import an Apify jobs export (LinkedIn Jobs Scraper, Glassdoor Jobs Scraper) into inbox.md.
// Usage: node tools/import_apify.mjs [file.json]   (no file: newest .json in import/)
// Filters in code first, so /inbox (Haiku) only reads relevant postings.
// Field mapping and URL keys follow the n8n "Map New Jobs" node; Glassdoor actors differ, hence the long fallback lists.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---- Settings: keep in line with profile/profile.md ----------------------
const MAX_NEW = 15;    // postings added per run; run again after /inbox for the next batch
const MAX_DESC = 6000; // characters of description kept per posting
const INCLUDE_TITLE = /werkstud|werktsud|werkstund|working student|student/i;
const EXCLUDE_TITLE = /\bsenior\b|\bsr\.\s|\blead\b|\bhead of\b|\bprincipal\b|\bdirector\b|vollzeit|full[- ]?time|ausbildung|duales/i;
const FIELD_TITLE = /data|daten|analy|\bbi\b|business intelligence|power ?bi|sql|report|controlling|financ|finanz|insight|strateg|steering|risk|risiko|kpi|pricing|category management|business (analyst|management|operations)/i;
const PREFERRED_COMPANY = /hapag-lloyd|lufthansa|airbus|beiersdorf|k(ö|oe)rber/i; // these skip FIELD_TITLE
const LOCATION_OK = /hamburg|norderstedt|remote|hybrid|^(germany|deutschland)$/i; // empty location passes

const FIELDS = {
  url: ['url', 'jobUrl', 'link', 'job_url', 'jobLink', 'job_link', 'jobViewUrl', 'seoJobLink', 'listingUrl', 'listing_url'],
  title: ['title', 'jobTitle', 'job_title', 'jobTitleText', 'position', 'header.jobTitleText'],
  company: ['company', 'companyName', 'company.name', 'company_name', 'hiringOrganization.name',
    'employerName', 'employer_name', 'employer.name', 'employer.shortName', 'header.employerNameFromSearch'],
  location: ['location', 'jobLocation', 'formattedLocation', 'location.name', 'place',
    'locationName', 'location_name', 'job_location', 'header.locationName'],
  description: ['descriptionText', 'description_text', 'description', 'descriptionHtml', 'jobDescription',
    'job_description', 'jobDescriptionText', 'job.description'],
  posted: ['postedAt', 'publishedAt', 'postedDate', 'posted_date', 'datePosted', 'date_posted', 'age'],
  salary: ['salary', 'salaryInfo', 'salaryText', 'salary_text', 'salaryEstimate', 'pay', 'compensation'],
  rating: ['rating', 'companyRating', 'company_rating', 'employerRating', 'employer.rating', 'overallRating'],
};
const TRACKING_PARAM = /^(utm_|trk|refid|trackingid|lipi|ebp|gclid|fbclid|mc_|ref$|src$|source$|origin$|position$|pagenum$)/i;

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INBOX = path.join(ROOT, 'inbox.md');
const TRACKER = path.join(ROOT, 'tracker.csv');

function fail(msg) {
  console.log(`Lỗi: ${msg}`);
  process.exit(0); // exit 0: a failing !`command` aborts /import silently, so the message would never show
}

function pick(obj, paths) {
  for (const p of paths) {
    const v = p.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return '';
}

// Canonical link used as the duplicate key: LinkedIn job id, or the URL without tracking params.
function jobKey(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  if (u.hostname.includes('linkedin.')) {
    const id = u.searchParams.get('currentJobId')?.match(/^\d+$/)?.[0]
      || u.pathname.match(/\/jobs\/view\/(?:[^/]*?-)?(\d{6,})/)?.[1];
    return id ? `https://www.linkedin.com/jobs/view/${id}/` : null;
  }
  if (u.hostname.includes('glassdoor.')) {
    const id = (u.searchParams.get('jl') || u.searchParams.get('jobListingId'))?.match(/^\d+$/)?.[0];
    if (id) return `https://www.glassdoor.de/job-listing/?jl=${id}`;
  }
  for (const k of [...u.searchParams.keys()]) if (TRACKING_PARAM.test(k)) u.searchParams.delete(k);
  u.hash = '';
  return u.toString();
}

const norm = (s) => s.toLowerCase()
  .replace(/\([^)]*\)/g, ' ')
  .replace(/\b(gmbh|ag|se|kg|kgaa|mbh|co)\b/g, ' ')
  .replace(/[^a-z0-9äöüß]+/g, ' ').trim();
const ctKey = (company, title) => `${norm(company)}|${norm(title)}`;

const htmlToText = (s) => s
  .replace(/<li\b[^>]*>/gi, '\n• ')
  .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol|h[1-6])>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();

function newestJson(dir) {
  if (!fs.existsSync(dir)) fail(`chưa có thư mục ${dir}. Lưu file JSON từ Apify vào đó, hoặc truyền đường dẫn file.`);
  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.json'))
    .map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  if (!files.length) fail(`không có file .json nào trong ${dir}.`);
  return files[0];
}

function loadItems(file) {
  if (!fs.existsSync(file)) fail(`không tìm thấy file ${file}.`);
  if (!file.toLowerCase().endsWith('.json') && !file.toLowerCase().endsWith('.jsonl')) {
    fail('chỉ đọc được JSON. Trên Apify chọn Export → JSON.');
  }
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  try {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) fail('file JSON phải là một danh sách tin (Apify → Export → JSON).');
    return data;
  } catch (e) {
    if (e instanceof SyntaxError) {
      try { return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l)); } catch { /* fall through */ }
      fail('file không phải JSON hợp lệ.');
    }
    throw e;
  }
}

// ---- What we already have -------------------------------------------------
const seen = new Set();
const inbox = fs.existsSync(INBOX) ? fs.readFileSync(INBOX, 'utf8') : '';
for (const m of inbox.matchAll(/^URL:\s*(\S+)/gmi)) {
  const k = jobKey(m[1]);
  if (k) seen.add(k);
}
if (fs.existsSync(TRACKER)) {
  for (const line of fs.readFileSync(TRACKER, 'utf8').split(/\r?\n/).slice(1)) {
    const c = line.split(','); // tracker cells never contain commas (CLAUDE.md rule)
    if (c.length < 7) continue;
    const k = jobKey(c[6]);
    if (k) seen.add(k);
    if (c[2] && c[3]) seen.add(ctKey(c[2], c[3]));
  }
}

// ---- Filter the export ----------------------------------------------------
const file = process.argv[2]?.trim() ? path.resolve(process.argv[2].trim()) : newestJson(path.join(ROOT, 'import'));
const items = loadItems(file);
const stats = { total: items.length, noUrl: 0, notWerkstudent: 0, location: 0, field: 0, duplicate: 0, added: 0, later: 0 };
const blocks = [];
const added = [];

for (const job of items) {
  const url = jobKey(pick(job, FIELDS.url));
  if (!url) { stats.noUrl++; continue; }
  const title = pick(job, FIELDS.title);
  const company = pick(job, FIELDS.company);
  const location = pick(job, FIELDS.location);

  if (!INCLUDE_TITLE.test(title) || EXCLUDE_TITLE.test(title)) { stats.notWerkstudent++; continue; }
  if (location && !LOCATION_OK.test(location)) { stats.location++; continue; }
  if (!FIELD_TITLE.test(title) && !PREFERRED_COMPANY.test(company)) { stats.field++; continue; }

  const ct = ctKey(company, title);
  if (seen.has(url) || (company && title && seen.has(ct))) { stats.duplicate++; continue; }
  seen.add(url);
  if (company && title) seen.add(ct);
  if (blocks.length >= MAX_NEW) { stats.later++; continue; }

  const posted = pick(job, FIELDS.posted);
  const applicants = pick(job, ['applicantsCount']);
  const rating = pick(job, FIELDS.rating);
  const meta = [
    posted && `Đăng ${posted}`,
    pick(job, ['employmentType']),
    pick(job, ['seniorityLevel']),
    pick(job, FIELDS.salary),
    applicants && `${applicants} applicants`,
    rating && `Glassdoor ★ ${rating}`,
  ].filter(Boolean).join(' · ');
  const host = new URL(url).hostname;
  const source = host.includes('linkedin.') ? 'LinkedIn' : host.includes('glassdoor.') ? 'Glassdoor' : host.replace(/^www\./, '');
  const desc = htmlToText(pick(job, FIELDS.description))
    .replace(/^-{3,}\s*$/gm, '—') // a "---" line inside a description would split the posting in /inbox
    .slice(0, MAX_DESC);
  blocks.push([
    `Nguồn: ${source} (Apify)`,
    `URL: ${url}`,
    `${title} – ${company} – ${location}`,
    meta,
    desc,
  ].filter(Boolean).join('\n'));
  added.push(`${company} – ${title}`);
  stats.added++;
}

// ---- Append to inbox.md ---------------------------------------------------
if (blocks.length) {
  let out = inbox && !inbox.endsWith('\n') ? `${inbox}\n` : inbox;
  const hasPosts = out.replace(/^\s*<!--[\s\S]*?-->/, '').trim().length > 0;
  if (hasPosts && !/\n---\s*$/.test(out)) out += '---\n';
  fs.writeFileSync(INBOX, `${out}${blocks.join('\n---\n')}\n`);
}

console.log(`File: ${file}`);
console.log(`Đọc ${stats.total} tin. Bỏ: ${stats.notWerkstudent} không phải Werkstudent · ${stats.location} sai địa điểm · `
  + `${stats.field} ngoài mảng data/finance · ${stats.noUrl} thiếu URL · ${stats.duplicate} đã có (tracker/inbox/lặp).`);
console.log(`Đã thêm ${stats.added} tin vào inbox.md.${stats.later ? ` Còn ${stats.later} tin đạt lọc cho lần sau (tối đa ${MAX_NEW}/lần): chạy /inbox rồi chạy lại lệnh này.` : ''}`);
for (const a of added) console.log(`- ${a}`);
// An unknown actor's field names show up as mostly missing URLs or titles: print its keys so FIELDS can be extended.
if (items.length && (stats.noUrl + stats.notWerkstudent) / items.length > 0.8 && items[0] && typeof items[0] === 'object') {
  console.log(`Cảnh báo: hầu hết tin thiếu URL hoặc tiêu đề, có thể actor dùng tên trường khác. Trường của tin đầu: ${Object.keys(items[0]).join(', ')}`);
}
