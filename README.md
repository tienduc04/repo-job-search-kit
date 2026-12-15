# Hệ thống tìm việc cá nhân (Claude Code)

Cào tin → lọc và chấm điểm → soạn CV và thư cho tin phù hợp → theo dõi đơn. Chạy trên máy bạn, bằng tài khoản Claude của bạn. Dùng cho thị trường việc làm ở **Đức**, mọi ngành.

Bộ này chưa có thông tin cá nhân nào. Lệnh `/setup` hỏi bạn rồi tự điền hồ sơ, mục tiêu nghề nghiệp và bộ lọc.

## Cài đặt (một lần)
1. Cài [Claude Desktop](https://claude.ai/download) và đăng nhập gói có Claude Code. Cài [Node.js](https://nodejs.org) bản LTS (từ 20 trở lên). Có sẵn Chrome hoặc Edge để xuất PDF.
2. Tải bộ này về một thư mục cố định, vd. trong `Documents`:
   ```
   git clone https://github.com/tienduc04/repo-job-search-kit.git job-search
   ```
   Chưa có Git thì bấm **Code → Download ZIP** trên trang GitHub rồi giải nén.
3. Trong Claude Desktop mở tab **Code**, chọn đúng thư mục đó. Lệnh `/` chỉ hiện khi mở đúng thư mục.
4. Chọn model Sonnet, rồi gõ `/setup` kèm đường dẫn CV, vd. `/setup C:/Users/ban/Documents/CV.pdf`. Trả lời tối đa 2 lượt câu hỏi.
5. Mở `profile/cv_master.md`, đọc lại và sửa mọi chỗ `[CẦN XÁC NHẬN]`. Đây là nguồn sự thật duy nhất cho mọi CV.
6. Muốn CV có ảnh: chép ảnh 3x4 vào `profile/photo.jpg`. Không có ảnh thì CV tự bỏ phần ảnh.

## Dùng hằng ngày
| Việc | Lệnh |
|---|---|
| Cào tin mới từ 4 nguồn miễn phí | `/cao` (hoặc `/cao 7` = 7 ngày gần đây) |
| Chấm các tin trong inbox | `/inbox` |
| Chấm 1 tin lẻ | `/eval <URL hoặc dán văn bản>` |
| Soạn CV và thư | `/apply <id>` (nên dùng khi điểm ≥3.8) |
| Đánh dấu trạng thái | `/tracker <id> applied` · `interview` · `rejected` · `offer` · `skipped` |
| Xem tổng hợp | `/tracker` |
| Bổ sung cv_master từ bài làm, dự án cũ | `/harvest` (cần khai `project_dirs`) |
| Điền form ứng tuyển | Bảo Claude "điền form <id>": dừng trước nút Submit để hỏi bạn. Cần tiện ích Claude in Chrome |

Nhịp thường dùng: `/cao` → `/inbox` → `/apply` cho 1–3 tin tốt nhất → tự nộp → `/tracker <id> applied`. Gõ `/clear` sau mỗi lệnh để đỡ tốn hạn mức.

LinkedIn, Indeed, Glassdoor (không cần cài thêm gì): mở tin trong trình duyệt, dán nội dung vào `inbox.md` (các tin cách nhau bằng `---`) rồi `/inbox`.

**Trước khi `/apply`, mở link tin để chắc tin còn nhận hồ sơ.** Các trang tổng hợp đôi khi vẫn hiện tin đã đóng.

## Thêm LinkedIn tự động (tùy chọn)
Cần Python và tài khoản Apify của riêng bạn. Chạy `node tools/install_mcp.mjs`, rồi điền token vào `tools/apify_mcp/.env`. Các bước và lưu ý: [tools/apify_mcp/README.md](tools/apify_mcp/README.md). Cài xong, `/cao` tự cào thêm LinkedIn khi tài khoản còn credit.

## Cập nhật bản mới
`git pull` trong thư mục này. Hồ sơ và dữ liệu của bạn không bị đụng tới.

## Đổi mục tiêu, ngành, thành phố
Gõ `/setup` rồi chọn "cập nhật", hoặc sửa tay:
- `profile/search_titles.json`: chức danh để tìm (tối đa 10).
- `profile/config.json`: thành phố, loại việc, từ khóa ngành. Sửa xong chạy `node tools/config.mjs --check`.
- `profile/profile.md`: điều kiện loại tin và cách chấm. Ngưỡng điểm chung nằm ở `rubric.md`.

Inbox ra toàn tin không liên quan: bớt từ quá chung trong `field_keywords`. Ra quá ít tin: thêm từ khóa, hoặc tăng số ngày, vd. `/cao 30`.

## Cấu trúc
```
CLAUDE.md              quy tắc chung (Claude đọc mỗi phiên)
rubric.md              điều kiện loại, thang điểm, mẫu tóm tắt tin
SOURCES.md             cách tạo alert và dán tin thủ công
.claude/commands/      các lệnh /setup /cao /import /inbox /eval /apply /tracker /harvest
.claude/skills/        job-form-filler (điền form ứng tuyển)
tools/                 script cào, lọc, kiểm tra CV, tạo bảng
tools/apify_mcp/       MCP server LinkedIn (tùy chọn)
templates/             mẫu CV, thư, bảng tracker
profile/               hồ sơ của bạn (do /setup tạo)
jobs/ applications/    tóm tắt tin; CV, thư và review của từng đơn
inbox.md tracker.csv   tin chờ chấm; danh sách mọi tin
```

## Riêng tư và chi phí
- `profile/`, `jobs/`, `applications/`, `import/`, `inbox.md`, `tracker.csv` nằm trong `.gitignore`. **Muốn chia sẻ tiếp bộ này thì gửi link GitHub, đừng nén thư mục bạn đang dùng.**
- Claude đọc hồ sơ của bạn để soạn CV, nên nội dung đó được gửi tới Anthropic như mọi cuộc trò chuyện Claude.
- Lệnh chạy bằng hạn mức gói Claude của bạn. `/apply` tốn nhất; `/cao`, `/inbox`, `/eval` dùng model rẻ (Haiku).
