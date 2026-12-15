---
description: Cào tin miễn phí (Arbeitsagentur, Arbeitnow, englishjobs.de, workingstudentjobs.de) rồi LinkedIn qua Apify nếu đã cài và còn đủ credit, lọc và đưa tin mới vào inbox.md
argument-hint: [số ngày gần đây, mặc định 14]
model: haiku
disable-model-invocation: true
allowed-tools: Bash(node tools/scrape_free.mjs *), mcp__linkedin-jobs__apify_accounts, mcp__linkedin-jobs__auto_scrape_linkedin
---
Tham số: $ARGUMENTS

1. Chạy Bash đúng 1 lần: `node tools/scrape_free.mjs $ARGUMENTS` (bỏ trống tham số thì mặc định 14 ngày). Chờ script chạy xong (vài phút), không chạy lại khi lỗi.
   Script báo chưa có cấu hình thì bảo tôi chạy /setup và dừng.
2. Không có MCP tool `apify_accounts` trong phiên này: bỏ qua LinkedIn, ghi 1 dòng `LinkedIn: chưa cài (tùy chọn), chỉ cào nguồn miễn phí`, sang phần báo cáo. Có thì gọi `apify_accounts` (miễn phí, không in token).
   - Chưa có token nào: KHÔNG gọi `auto_scrape_linkedin`, báo 1 dòng `LinkedIn: chưa có token Apify`.
   - Có ít nhất 1 tài khoản "dùng được" (còn ≥ $0.50): gọi `auto_scrape_linkedin` đúng 1 lần, không truyền `job_titles`; có tham số số ngày thì truyền `posted_within_days` = số đó, không thì để mặc định. Không gọi lại khi lỗi.
   - Không tài khoản nào dùng được: KHÔNG gọi `auto_scrape_linkedin`, báo 1 dòng `⚠ Hết credit Apify (TK1 $x, TK2 $y), lần này chỉ cào nguồn miễn phí`.

Không đọc file JSON trong `import/`. Trả lời ≤120 từ, tiếng Việt:
- Số tin cào được theo từng nguồn (kể cả LinkedIn), nguồn nào lỗi (kèm nguyên nhân ngắn).
- Số tin đã thêm vào inbox.md, số bị bỏ theo từng lý do, số còn lại cho lần sau.
- LinkedIn: tài khoản Apify nào đã dùng và credit còn lại, hoặc dòng ⚠ hết credit.
- Thấy 0 tin từ một nguồn thì nói rõ nguồn đó có thể đã đổi cấu trúc.
- Tin từ workingstudentjobs.de không có mô tả đầy đủ (chỉ kỹ năng, ngôn ngữ, giờ); nhắc 1 dòng nếu có tin loại này vào inbox.
Dòng cuối: "Tiếp: /inbox".
