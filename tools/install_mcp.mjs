// Cài MCP server "linkedin-jobs" (cào LinkedIn qua Apify + các nút trên bảng tracker). Tùy chọn. Cần Python 3.10 trở lên.
// Dùng: node tools/install_mcp.mjs
// Làm 4 việc: tạo .venv, cài thư viện, tự kiểm tra offline (không tốn credit), ghi .mcp.json cho Claude Code.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.mjs';

const DIR = path.join(ROOT, 'tools', 'apify_mcp');
const win = process.platform === 'win32';
const VENV_PY = path.join(DIR, '.venv', ...(win ? ['Scripts', 'python.exe'] : ['bin', 'python']));
const run = (cmd, args) => spawnSync(cmd, args, { cwd: DIR, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
const fail = (msg) => { console.log(`Lỗi: ${msg}`); process.exit(1); };

if (!fs.existsSync(VENV_PY)) {
  const version = ['-c', 'import sys; print(sys.version_info >= (3, 10))'];
  const python = [['py', '-3'], ['python3'], ['python']].find(([cmd, ...pre]) => run(cmd, [...pre, ...version]).stdout?.trim() === 'True');
  if (!python) fail('không thấy Python 3.10 trở lên. Cài ở https://www.python.org/downloads/ (Windows: chọn "Add python.exe to PATH"), mở lại terminal rồi chạy lại.');
  console.log('1/4 Tạo môi trường Python…');
  const r = run(python[0], [...python.slice(1), '-m', 'venv', '.venv']);
  if (r.status !== 0) fail(`không tạo được .venv. ${r.stderr || ''}`);
} else console.log('1/4 Đã có môi trường Python.');

console.log('2/4 Cài thư viện (khoảng 1 phút)…');
const pip = run(VENV_PY, ['-m', 'pip', 'install', '--quiet', '--disable-pip-version-check', '-r', 'requirements.txt']);
if (pip.status !== 0) fail(`pip không cài được thư viện. ${(pip.stderr || '').slice(-600)}`);

console.log('3/4 Tự kiểm tra offline…');
const test = run(VENV_PY, ['test_server.py']);
if (test.status !== 0) fail(`test_server.py báo lỗi:\n${(test.stderr || test.stdout || '').slice(-1200)}`);

const entry = { command: VENV_PY, args: [path.join(DIR, 'server.py')], env: { PYTHONIOENCODING: 'utf-8' } };
const file = path.join(ROOT, '.mcp.json');
let mcp = {};
if (fs.existsSync(file)) {
  try { mcp = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { fail('.mcp.json đang có không phải JSON hợp lệ; sửa file đó rồi chạy lại.'); }
}
mcp.mcpServers = { ...mcp.mcpServers, 'linkedin-jobs': entry };
fs.writeFileSync(file, `${JSON.stringify(mcp, null, 2)}\n`);
console.log(`4/4 Đã ghi .mcp.json.

Xong. Còn lại:
1. Mở file ${path.join(DIR, '.env')} bằng Notepad, dán token Apify sau dấu = của APIFY_API_TOKEN, rồi lưu. Không dán token vào chat.
2. Mở phiên Claude Code mới trong thư mục này và cho phép server "linkedin-jobs" khi được hỏi.
3. Tùy chọn, để các nút trên bảng tracker hoạt động trong app Claude Desktop: Settings → Developer → Edit Config,
   thêm khối sau, rồi thoát hẳn và mở lại app:
${JSON.stringify({ mcpServers: { 'linkedin-jobs': entry } }, null, 2)}`);
