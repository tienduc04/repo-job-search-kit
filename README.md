# Hệ thống tìm việc cá nhân (Claude Code)

Quy trình: thu tin → lọc/chấm điểm rẻ (Haiku) → chỉ soạn hồ sơ cho tin phù hợp (Sonnet) → theo dõi đơn. Không server, không thư viện; mọi thứ là file Markdown/CSV/HTML sửa được bằng tay.

## Cấu trúc
```
CLAUDE.md              quy tắc chung (Claude đọc mỗi phiên)
rubric.md              hard gates, thang điểm, mẫu tóm tắt tin  ← sửa ngưỡng ở đây
SOURCES.md             cách tạo nguồn tin và alert
inbox.md               chỗ dán tin để /inbox xử lý
tracker.csv            1 dòng / tin, mới nhất ở trên
.claude/commands/      /setup /import /eval /inbox /apply /tracker
tools/import_apify.mjs lọc file JSON từ Apify rồi thêm vào inbox.md  ← sửa bộ lọc ở đầu file
tools/check_cv.mjs     kiểm tra ATS: in CV và thư ra PDF, đếm trang, tìm lỗi máy đọc
import/                nơi lưu file JSON tải từ Apify
.claude/settings.json  chặn đọc .env, ~/.ssh, ~/.aws; chặn curl, wget, rm -rf; tắt plugin ponytail
templates/             cv.html, cover_letter.html (kiểu Resume Fixxing, tiếng Anh)
profile/               (tạo bởi /setup) profile.md, cv_master.md
jobs/                  (tự tạo) tóm tắt từng tin
applications/<id>/     (tự tạo) cv.html, cover_letter.html, 2 file PDF, review.md
```
`profile/`, `jobs/`, `applications/`, `import/`, `inbox.md`, `tracker.csv`, `.env` đã nằm trong `.gitignore`.

## Bắt đầu
1. Mở Claude Code trong thư mục này (app Desktop: chọn thư mục `D:\Projects\job-search`; terminal: `cd D:\Projects\job-search` rồi `claude`). Lệnh `/` chỉ hiện khi Claude Code mở đúng thư mục này.
2. Gõ `/model sonnet`, rồi `/setup` (hoặc `/setup D:\duong\dan\CV.pdf`): trả lời tối đa 2 lượt câu hỏi. Kiểm tra `profile/cv_master.md`, sửa mọi `[CẦN XÁC NHẬN]`. Xong thì đổi lại model cũ bằng `/model`.
   Lý do: dòng `model:` của một lệnh chỉ áp dụng cho lượt gọi lệnh đó. Từ lượt bạn trả lời trở đi, Claude chạy bằng model của phiên, nên phải đặt phiên sang Sonnet trước. Tương tự, khi `/apply` hỏi lại (điểm thấp, ghi đè), câu trả lời của bạn chạy bằng model của phiên.
3. Tạo alert theo `SOURCES.md`.

## Dùng hằng ngày
| Việc | Lệnh |
|---|---|
| Lấy tin từ Apify (LinkedIn, Glassdoor) | Lưu file JSON vào `import/` → `/import` → `/inbox` (xem `SOURCES.md` mục 9) |
| Xử lý nhiều tin | Dán vào `inbox.md` (ngăn cách bằng `---`) → `/inbox` |
| Chấm 1 tin lẻ | `/eval <URL hoặc dán văn bản>` |
| Soạn hồ sơ | `/apply <id>` (chỉ khi điểm ≥3.8; thấp hơn sẽ hỏi lại), rồi trả lời câu hỏi số liệu |
| Xem tổng hợp | `/tracker` |
| Đánh dấu trạng thái | `/tracker <id> applied` · `interview` · `rejected` · `offer` · `skipped` |

Gõ `/clear` sau mỗi lệnh (nhất là trước `/apply`): ngữ cảnh cũ bị gửi lại ở mỗi lượt và đổi model giữa phiên làm mất cache, cả hai đều tốn token.

`/apply` chạy 3 vai liên tiếp, kết quả ghi ở `applications/<id>/review.md`:
1. **Recruiter**: so từ khóa của tin với `cv_master.md`, chỉ ra từ khóa thiếu và phần nên cắt. Từ khóa thiếu không được thêm vào CV; nếu bạn thật sự có kỹ năng đó thì bổ sung vào `cv_master.md` kèm bằng chứng.
2. **Rewriter**: viết lại bullet theo công thức XYZ (kết quả X, đo bằng Y, nhờ làm Z). Chỉ dùng số có trong `cv_master.md`; thiếu số thì để `[CẦN SỐ LIỆU: ...]` và hỏi bạn. Bạn trả lời thì số được ghi vào `cv_master.md`, nên các lần `/apply` sau dùng lại được.
3. **ATS Diagnoser**: chạy sau khi CV đã viết xong. `tools/check_cv.mjs` in ra 2 PDF, kiểm tra mỗi file đúng 1 trang, không bảng, ảnh, nhiều cột, ký hiệu lạ, chỗ sót của mẫu; Claude soát thêm tiêu đề mục, ngày tháng, thông tin liên hệ.

Trước khi nộp: đọc `review.md` và 2 file hồ sơ, xử lý hết `[CẦN SỐ LIỆU]` và `[CẦN XÁC NHẬN]`.

## Xuất PDF
`/apply` tạo sẵn 2 PDF, đặt tên giống Resume Fixxing: `Tien_Duc_Nguyen_CV_<Company>_<Role>.pdf` và `Tien_Duc_Nguyen_Cover_Letter_<Company>_<Role>.pdf`, nộp thẳng được. Sửa tay `cv.html` hoặc `cover_letter.html` (mở bằng Notepad/VS Code) thì tạo lại cả 2 PDF và kiểm tra lại bằng lệnh `node tools/check_cv.mjs <id>` trong thư mục dự án. Nếu thành 2 trang: giảm `font-size` trong `body` (CV 9.8pt → 9.5pt), hoặc nhờ Claude rút bớt bullet.
Cách tay (khi không chạy được script): mở file `.html` bằng Chrome → `Ctrl+P` → **Lưu dưới dạng PDF**, khổ **A4**, lề **Mặc định**, bỏ chọn **Đầu trang và chân trang**.

## Chi phí ước tính
Giá API tháng 10/2026, mỗi 1M token: Haiku 5.5 $0.10 vào / $0.50 ra; Sonnet 5.5 $2 vào / $10 ra (đọc cache $0.20). Phần lớn token là ngữ cảnh cố định của Claude Code (system prompt + danh sách tool, khoảng 20k token mỗi lượt, phần lớn được cache), nên con số dưới chỉ là ước lượng thô:

| Lệnh | Model | Ước tính / lần |
|---|---|---|
| `/import` | Haiku (chỉ tóm tắt; phần lọc là script, không tốn) | ~$0.004 |
| `/eval` | Haiku | ~$0.01–0.02 |
| `/inbox` (10 tin) | Haiku | ~$0.03–0.08 |
| `/tracker` | Haiku | <$0.01 |
| `/apply` | Sonnet | ~$0.20–0.40 |
| `/setup` (1 lần) | Sonnet | ~$0.20–0.50 |

Một tuần điển hình (50 tin qua `/inbox`, 5 lần `/apply`): khoảng $1–2. Dùng gói Pro/Max thì không tính tiền riêng mà trừ vào hạn mức sử dụng.

Giảm thêm: `/clear` giữa các lệnh; chỉ dán phần mô tả tin; tắt MCP server không dùng khi làm việc trong thư mục này; không `/apply` tin MAYBE khi chưa chắc.

## Tùy chỉnh
- Ngưỡng, gate, thang điểm: `rubric.md`. Giờ, thành phố, trình độ tiếng: `profile/profile.md` (sửa tay, hoặc `/setup` → "cập nhật").
- Giao diện CV và thư: `templates/cv.html`, `templates/cover_letter.html` (chép từ Resume Fixxing; `font-size` trong `body`, `@page` lề). Câu mẫu cho bullet: mục "Preferred bullet wording" trong `profile/cv_master.md`.
- Model của từng lệnh: dòng `model:` trong `.claude/commands/<lệnh>.md`.
  - Nếu alias `haiku`/`sonnet` bị báo lỗi hoặc không đổi model: thay bằng ID đầy đủ `claude-haiku-5-5` / `claude-sonnet-5-5`, hoặc `inherit` để dùng model của phiên.
  - Ở **auto mode**, Claude Code có thể bỏ qua `model:` nếu model đó không hỗ trợ auto mode; lệnh vẫn chạy nhưng bằng model của phiên (tốn hơn). Chạy các lệnh này ở chế độ quyền mặc định để chắc chắn.
- Mở `tracker.csv` bằng Excel tiếng Đức (dùng `;`): Daten → Aus Text/CSV → Trennzeichen **Komma**. Hoặc import vào Google Sheets.
