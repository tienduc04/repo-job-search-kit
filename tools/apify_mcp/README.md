# MCP server `linkedin-jobs` (tùy chọn)

Làm 2 việc: cào LinkedIn qua [Apify](https://apify.com), và chạy các nút trên bảng tracker trong app Claude Desktop. Không cài thì mọi lệnh khác vẫn chạy; `/cao` dùng 4 nguồn miễn phí.

**Cần biết trước khi bật**
- Cào LinkedIn trái điều khoản của LinkedIn. Server đọc trang công khai từ máy chủ Apify, không dùng tài khoản LinkedIn của bạn. Nên dùng vừa phải, 1 lần/ngày.
- Apify là dịch vụ riêng, tính phí theo số tin cào được. Gói miễn phí có một ít credit mỗi tháng.
- Nút "Soạn hồ sơ" trên bảng chạy `/apply` ở nền bằng lệnh `claude` (cần cài Claude Code CLI và đã đăng nhập), tính vào hạn mức Claude của bạn. Nút phải bấm 2 lần mới chạy.

## Cài
1. Cài [Python](https://www.python.org/downloads/) 3.10 trở lên.
2. Trong thư mục dự án chạy `node tools/install_mcp.mjs`. Script tạo môi trường Python, cài thư viện, tự kiểm tra và ghi `.mcp.json`.
3. Tạo tài khoản Apify → Settings → API & Integrations → copy Personal API token.
4. Mở `tools/apify_mcp/.env` (do `/setup` tạo) bằng Notepad, điền rồi lưu:
   ```
   APIFY_API_TOKEN=apify_api_...
   APIFY_API_TOKEN_2=
   ```
   Dòng thứ hai là tùy chọn. Không dán token vào chat, không đưa file này lên Git (đã nằm trong `.gitignore`).
5. Mở phiên Claude Code mới, cho phép server `linkedin-jobs`, rồi hỏi "còn bao nhiêu credit Apify" để kiểm tra. Câu này miễn phí.

## Nút trên bảng tracker
1. Claude Desktop → Settings → Developer → Edit Config, thêm khối JSON mà script cài in ra, rồi thoát hẳn và mở lại app.
2. Trong Claude Code, bảo Claude đăng bảng tracker và cho phép bảng dùng server `linkedin-jobs`.
3. Chưa làm bước này thì bảng chỉ để xem; đổi trạng thái bằng `/tracker <id> <trạng thái>`.

## Ghi chú
- Chức danh lấy từ `profile/search_titles.json` (tối đa 10), địa điểm từ `linkedin_location` trong `profile/config.json`. Mặc định tối đa 30 tin mỗi chức danh, đăng trong 2 ngày. Một lần cào mất 10–30 phút.
- Tài khoản còn dưới $0.50 thì bị bỏ qua; có token thứ hai thì chuyển sang đó.
- Đổi Actor: đặt biến môi trường `APIFY_ACTOR_ID`. Mặc định `curious_coder/linkedin-jobs-scraper`.
- Chuyển thư mục dự án sang chỗ khác thì chạy lại `node tools/install_mcp.mjs`.
