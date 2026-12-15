// Cào các nguồn miễn phí (Arbeitsagentur, Arbeitnow, englishjobs.de, workingstudentjobs.de) bằng từ khóa
// trong profile/search_titles.json, rồi lọc từng file vào inbox.md. Dùng: node tools/scrape_free.mjs [số_ngày=14]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadConfig, loadTitles } from './config.mjs';

loadConfig(); loadTitles(); // chưa /setup thì dừng ở đây với 1 thông báo
const DAYS = process.argv[2] || '14';
const run = (script, ...args) => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', script), ...args], { cwd: ROOT, encoding: 'utf8' });
  process.stdout.write(r.stdout || '');
  if (r.stderr) process.stdout.write(r.stderr);
};
const importDir = path.join(ROOT, 'import');

// Thứ tự = thứ tự lọc vào inbox: nguồn có mô tả đầy đủ trước, để bản đầy đủ thắng khi trùng công ty + vị trí.
const SOURCES = [
  ['Arbeitsagentur', 'scrape_arbeitsagentur.mjs', 'arbeitsagentur', [DAYS]],
  ['Arbeitnow', 'scrape_arbeitnow.mjs', 'arbeitnow', [DAYS]],
  ['englishjobs.de', 'scrape_englishjobs.mjs', 'englishjobs', []], // không lọc theo ngày
  ['workingstudentjobs.de', 'scrape_workingstudentjobs.mjs', 'workingstudentjobs', [DAYS]], // không có mô tả đầy đủ
];
for (const [name, script, , args] of SOURCES) { console.log(`\n== ${name} ==`); run(script, ...args); }

const today = new Date().toISOString().slice(0, 10);
for (const [, , prefix] of SOURCES) {
  const f = `${prefix}_${today}.json`;
  if (!fs.existsSync(path.join(importDir, f))) continue;
  console.log(`\n== Lọc ${f} ==`);
  run('import_apify.mjs', path.join(importDir, f));
}
console.log('\nTiếp: /inbox');
