// Builds tracker.html (the "Job Tracker" artifact page) from tracker.csv + templates/tracker_page.html.
// No tokens: /inbox and /tracker run this, then publish tracker.html with the Artifact tool.
// Usage: node tools/tracker_html.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const COLS = ['id', 'date_added', 'company', 'role', 'location', 'source', 'url', 'score', 'verdict', 'status', 'applied_on', 'follow_up', 'notes'];

try {
  const lines = fs.readFileSync(path.join(ROOT, 'tracker.csv'), 'utf8').split(/\r?\n/).filter((l) => l.trim());
  // Cells never contain commas (CLAUDE.md rule), so a plain split is a full parser here.
  const rows = lines.slice(1).map((line) => {
    const c = line.split(',');
    return Object.fromEntries(COLS.map((k, i) => [k, (c[i] ?? '').trim()]));
  }).filter((r) => r.id);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const generated = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  // < keeps a "</script>" inside job data from closing the script tag.
  const json = JSON.stringify({ generated, rows }).replace(/</g, '\\u003c');
  const page = fs.readFileSync(path.join(ROOT, 'templates', 'tracker_page.html'), 'utf8').replace('/*__DATA__*/null', () => json);
  fs.writeFileSync(path.join(ROOT, 'tracker.html'), page);
  const by = rows.reduce((m, r) => ((m[r.status] = (m[r.status] || 0) + 1), m), {});
  console.log(`tracker.html: ${rows.length} tin (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')})`);
} catch (err) {
  console.log(`Lỗi tạo tracker.html: ${err.message}`); // stdout + exit 0, so a `!` line in a command still shows it
}
