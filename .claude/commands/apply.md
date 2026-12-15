---
description: Soạn CV và thư xin việc (HTML + PDF, mỗi file 1 trang) qua 3 vai Recruiter → Rewriter → ATS Diagnoser
argument-hint: <id hoặc tên công ty>
model: sonnet
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Edit(./applications/**), Edit(./tracker.csv), Bash(node tools/check_cv.mjs *), PowerShell(node tools/check_cv.mjs *)
---
Tin: $ARGUMENTS

1. Grep -n -i "$ARGUMENTS" trong `tracker.csv`. Không thấy thì bảo tôi chạy /eval trước. Nhiều dòng khớp thì hỏi tôi chọn.
   - score < 3.8 hoặc `-`: hỏi tôi có chắc không và chờ trả lời.
   - Đã có `applications/<id>/` (Glob): hỏi ghi đè hay không.
2. Read đúng 6 file: `jobs/<id>.md`, `profile/cv_master.md`, `profile/profile.md`, `profile/config.json`, `templates/cv.html`, `templates/cover_letter.html`. Không đọc gì khác, không fetch lại tin.
3. Ngôn ngữ: theo `cv_language` trong config.json: `en` hoặc `de` = luôn dùng ngôn ngữ đó; `match` = theo ngôn ngữ của tin. Tôi yêu cầu khác thì theo tôi.
   `{{NAME}}`, `{{FILE_PREFIX}}`, `{{HEADLINE}}` lấy từ `name`, `file_prefix`, `headline` trong config.json; `{{CITY}}` là thành phố tôi đang ở (Contact trong cv_master).
4. **Vai 1 – Recruiter** (đọc lướt 6 giây): đối chiếu Nhiệm vụ chính, Must-have, Nice-to-have, Từ khóa ATS trong jobs file với cv_master.
   - Từ khóa có bằng chứng trong cv_master: phải có trong CV (Summary, bullet hoặc Skills), dùng đúng chữ của tin.
   - Từ khóa không có trong cv_master: ghi vào danh sách Thiếu, KHÔNG thêm vào CV; công cụ must-have bị thiếu thì nói thẳng trong thư (bước 7).
   - Chọn mục: số kinh nghiệm, số dự án và thứ tự mục theo phần "CV" trong profile.md (mỗi mục 1–2 bullet, chọn cái khớp tin nhất); bỏ mục không liên quan. Ngành ít có dự án thì bỏ mục dự án, dành chỗ cho kinh nghiệm. Trong mỗi mục, xếp từ gần nhất đến xa nhất (đang làm/Present trước, rồi theo ngày kết thúc; chỉ có năm thì tính như 12/năm đó); mọi mục phải có ngày. `check_cv.mjs` tự xếp lại nếu sai và ghi "Thứ tự: …".
5. **Vai 2 – Rewriter**: mỗi bullet viết dạng "• <Kết quả X có số Y> by <cách làm Z, công cụ>", tối đa 2 dòng (dài hơn thì rút gọn hoặc tách), động từ quá khứ mạnh (Supported, Delivered, Replaced, Narrowed, Raised...). Câu nối nhiệm vụ của tin ("as a basis for decisions", "for a non-technical audience") chỉ khi đúng với việc đã làm.
   - Bắt đầu từ câu mẫu trong mục "Preferred bullet wording" của cv_master nếu có, chỉ chỉnh từ khóa theo tin.
   - X và Y chỉ lấy từ cv_master: đảo thứ tự câu, không biến nhiệm vụ thành thành tích, không ước lượng, không làm tròn lên.
   - In đậm (<b>) công cụ và số liệu chính trong mỗi bullet (vd. <b>SAP</b>, <b>120 customers per day</b>) để mắt lướt được; 2–4 cụm mỗi bullet, không in đậm cả câu.
   - Không có số: viết X + Z và chèn `[CẦN SỐ LIỆU: <gợi ý loại số>]`, trừ khi cv_master ghi rõ không có số / không hỏi lại.
6. Write `applications/<id>/cv.html` từ template:
   - Header: dòng "<headline> – <mảng của tin>"; dòng liên hệ City, Germany | email | LinkedIn (không có LinkedIn thì bỏ). SĐT và giấy phép lao động theo phần "CV" trong profile.md. Glob `profile/photo.jpg`: có thì giữ nguyên thẻ ảnh của template (3x4, góc phải trên, nằm cuối file để ATS đọc chữ trước); không có thì xóa thẻ ảnh ở cả 2 file.
   - Summary tối đa 2–3 dòng, không dùng "I", viết riêng cho tin, in đậm 3–5 cụm chính.
   - Ngày: luôn ở dòng tên công ty/trường/dự án, căn phải thành một cột thẳng (không đặt ở dòng chức danh). Mọi ngày dạng MM/YYYY; khoảng ngày dùng en dash có khoảng trắng: `09/2023 – 11/2025`, `01/2026 – Present`. cv_master chỉ có năm thì tạm ghi năm và đưa vào câu hỏi ở bước 12; không đoán tháng.
   - Dự án có link GitHub trong cv_master thì gắn link vào tên dự án (thẻ <a>); không có thì thôi, không bịa URL.
   - Khoảng cách giữa các mục lớn (h2) phải rõ hơn giữa các mục con: giữ CSS của template. Tên mục dự án theo tin. Mục cuối là "Skills & Languages": nhóm kỹ năng đặt tên theo tin, rồi Certifications (kèm MM/YYYY) và Languages.
   - `pdf-name` = `<file_prefix>_CV_<Company>_<Role_Short>` (chữ ASCII, gạch dưới, vd. `Anna_Schmidt_CV_Muster_Marketing`).
   - Lấp đầy đúng 1 trang A4 (header có ảnh): khoảng 480–560 từ. Ưu tiên bullet 1 dòng; mỗi mục tối đa 2 bullet, chỉ mục khớp tin nhất mới có 2.
7. Write `applications/<id>/cover_letter.html` từ template, cùng font, header và ảnh với CV, ~330–400 từ, 1 trang, theo đúng thứ tự đoạn trong chú thích của template:
   - Đoạn 1 mở bằng một nhận xét cụ thể về chính công việc của tin (không mở bằng "I am writing to apply"), rồi học vấn, ngày bắt đầu, giờ/tuần (lấy từ tin nếu tin ghi, không quá cv_master), thời gian học còn lại.
   - 3 đoạn bằng chứng, mỗi đoạn mở bằng cụm in đậm gắn với một nhóm nhiệm vụ của tin; số liệu giống hệt CV.
   - Công cụ must-have không có trong cv_master: "I have not worked with X yet and am keen to learn it ...". Nêu mức ngôn ngữ đúng như cv_master.
   - Người nhận: tên trong `contact` của jobs file, không có thì "Hiring Team". Ngày = hôm nay, dạng "<City>, 25 October 2026". `pdf-name` = `<file_prefix>_Cover_Letter_<Company>_<Role_Short>`.
   - Không đưa `[CẦN SỐ LIỆU]` vào thư: thiếu số thì viết câu không có số.
   Cả 2 file: không để sót `{{...}}` hay dòng chú thích `<!-- -->` của mẫu.
8. **Kiểm tra trung thực** (bắt buộc): liệt kê mọi kỹ năng, công cụ, số liệu, chức danh, ngày tháng, chứng chỉ trong 2 file và đối chiếu từng mục với cv_master. Không có trong cv_master thì xóa; nếu quan trọng thì giữ và đánh dấu `[CẦN XÁC NHẬN]`. Mục cv_master đang ghi `[CẦN XÁC NHẬN]` thì giữ nhãn đó. Sửa 2 file theo kết quả.
9. **Vai 3 – ATS Diagnoser** (kiểm tra file đã xong): chạy bằng Bash `node tools/check_cv.mjs <id>` (in 2 PDF theo `pdf-name`, đếm trang và từ, tìm bảng, ảnh, nhiều cột, ký hiệu lạ, chỗ sót của mẫu). Rồi tự soát: tiêu đề mục chuẩn, ngày MM/YYYY ở dòng tên và căn phải, en dash có khoảng trắng, bullet ≤2 dòng và có in đậm, Summary ≤3 dòng, email là chữ thường, CV và thư cùng header và ảnh. Có lỗi thì sửa rồi chạy lại (tối đa 3 lần). Riêng lỗi ngày chỉ có năm vì cv_master chưa có tháng: để nguyên, không đoán tháng, đưa vào câu hỏi ở bước 12. Hơn 1 trang thì cắt bullet ít liên quan nhất; CV thiếu nhiều chỗ trống thì thêm dự án khớp tin từ cv_master.
10. Write `applications/<id>/review.md` (≤350 từ, tiếng Việt), 3 phần:
    - `## 1. Recruiter`: bảng `| Từ khóa của tin | Có trong cv_master? | Dùng ở đâu |`; danh sách Thiếu; danh sách đã cắt; thứ tự mục đã chọn và lý do.
    - `## 2. Rewriter`: các bullet chính trước → sau (rút gọn); danh sách `[CẦN SỐ LIỆU]`.
    - `## 3. ATS Diagnoser`: kết quả script lần cuối và những gì đã sửa.
11. Sửa dòng tracker theo CLAUDE.md: status `ready`. Chỉ sửa tracker.csv: /apply không chạy `tools/tracker_html.mjs` và không publish bảng (bảng trong app tự đọc tracker.csv; /inbox, /tracker sẽ publish), cũng không nhắc việc này trong báo cáo.
12. Báo ≤180 từ, tiếng Việt, theo thứ tự: CV và thư đã xong, mỗi file 1 trang; tên 2 file PDF; CV nhấn mạnh gì và vì sao (khớp nhiệm vụ nào của tin); thư nói gì ở 3 đoạn chính; điểm thiếu đã nói thẳng (vd. SAP); "Toàn bộ số liệu lấy từ cv_master"; danh sách `[CẦN XÁC NHẬN]`; tối đa 3 câu hỏi cho các `[CẦN SỐ LIỆU]` quan trọng nhất hoặc tháng còn thiếu của mục chỉ có năm, kèm câu "Trả lời ở đây, tôi sẽ ghi vào cv_master.md rồi cập nhật CV". Rồi: "Sau khi nộp: /tracker <id> applied." Dòng cuối: "Gõ /clear trước khi sang tin/lệnh khác."

**Khi tôi trả lời** (lượt sau): ghi thông tin mới vào đúng mục trong `profile/cv_master.md` trước (để lần /apply sau dùng lại), rồi sửa cv.html và cover_letter.html, sửa review.md, chạy lại `node tools/check_cv.mjs <id>`. Tôi nói không có số thì bỏ nhãn, giữ câu X + Z.
