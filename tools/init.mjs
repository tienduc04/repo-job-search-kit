// Tạo các file dữ liệu trống cho người dùng mới. Chạy lại an toàn: file đã có thì giữ nguyên.
// Dùng: node tools/init.mjs   (/setup tự chạy)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
for (const d of ['profile', 'jobs', 'applications', 'import']) fs.mkdirSync(path.join(ROOT, d), { recursive: true });

const INBOX = `<!--
Dán tin bên dưới khối này. Mỗi tin gồm:
Nguồn: LinkedIn | Indeed | Glassdoor | khác
URL: ...
Tiêu đề / Công ty / Địa điểm
Mô tả (phần nhiệm vụ + yêu cầu)
Ngăn cách các tin bằng một dòng chỉ có ---
Chạy /inbox để xử lý. /inbox giữ nguyên khối chú thích này.
-->
`;
const example = (f) => fs.readFileSync(path.join(ROOT, 'templates', f), 'utf8');
const FILES = {
  'inbox.md': () => INBOX,
  'tracker.csv': () => 'id,date_added,company,role,location,source,url,score,verdict,status,applied_on,follow_up,notes\n',
  'profile/form_memory.json': () => example('form_memory.example.json'),
  // Token Apify là tùy chọn; để trống thì chỉ cào nguồn miễn phí.
  'tools/apify_mcp/.env': () => 'APIFY_API_TOKEN=\nAPIFY_API_TOKEN_2=\n',
};
const made = [];
for (const [rel, content] of Object.entries(FILES)) {
  const f = path.join(ROOT, rel);
  if (fs.existsSync(f)) continue;
  fs.writeFileSync(f, content());
  made.push(rel);
}
console.log(made.length ? `Đã tạo: ${made.join(', ')}` : 'Đã có đủ file dữ liệu, không đổi gì.');
