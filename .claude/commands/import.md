---
description: Không tham số - cào LinkedIn qua Apify (cần cài thêm), lọc thô và đưa tin mới vào inbox.md. Có tham số - nhập 1 file JSON Apify tải tay
argument-hint: [bỏ trống = cào mới | đường dẫn file .json trong import/]
model: haiku
disable-model-invocation: true
allowed-tools: mcp__linkedin-jobs__auto_scrape_linkedin, Bash(node tools/import_apify.mjs *)
---
Tham số: $ARGUMENTS

**A. Tham số trống: cào mới.** Không có MCP tool `auto_scrape_linkedin` trong phiên này thì nói phần LinkedIn chưa cài, gợi ý /cao (nguồn miễn phí), rồi dừng. Có thì gọi MCP tool `auto_scrape_linkedin` đúng 1 lần, KHÔNG truyền `job_titles` (tool tự dùng danh sách trong `profile/search_titles.json`), giữ mọi tham số mặc định. Tool chạy 10–30 phút; chờ, không gọi lại. Tool báo lỗi token hoặc không cào được gì thì báo tôi nguyên nhân và dừng, không thử lại.

**B. Có tham số: nhập file tải tay.** Chạy Bash `node tools/import_apify.mjs "<tham số>"`.

Không Read file JSON trong `import/` (rất dài) và không đọc thêm file nào. Trả lời ≤80 từ, tiếng Việt:
- A: số công việc vừa cào (tổng và theo từng chức danh có lỗi, nếu có).
- Số tin đã thêm vào inbox.md, số bị bỏ theo từng lý do, số còn lại cho lần sau (chạy `/import import/<file vừa lưu>` sau /inbox để lấy tiếp, không cào lại).
- Script cảnh báo tên trường thì nói ngắn cách sửa (thêm tên trường vào `FIELDS` trong `tools/import_apify.mjs`).
Dòng cuối: "Tiếp: /inbox".
