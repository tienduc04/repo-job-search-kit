---
description: Soạn CV và thư xin việc kiểu Resume Fixxing (tiếng Anh, HTML + PDF, mỗi file 1 trang) qua 3 vai Recruiter → Rewriter → ATS Diagnoser
argument-hint: <id hoặc tên công ty>
model: sonnet
disable-model-invocation: true
allowed-tools: Read, Grep, Glob, Edit(./applications/**), Edit(./tracker.csv), Bash(node tools/check_cv.mjs *), PowerShell(node tools/check_cv.mjs *)
---
Tin: $ARGUMENTS

1. Grep -n -i "$ARGUMENTS" trong `tracker.csv`. Không thấy thì bảo tôi chạy /eval trước. Nhiều dòng khớp thì hỏi tôi chọn.
   - score < 3.8 hoặc `-`: hỏi tôi có chắc không và chờ trả lời.
   - Đã có `applications/<id>/` (Glob): hỏi ghi đè hay không.
2. Read đúng 4 file: `jobs/<id>.md`, `profile/cv_master.md`, `templates/cv.html`, `templates/cover_letter.html`. Không đọc gì khác, không fetch lại tin.
3. Ngôn ngữ: CV và thư luôn bằng **tiếng Anh**, kể cả tin tiếng Đức (tôi mới A2). Chỉ viết tiếng Đức khi tôi yêu cầu rõ.
4. **Vai 1 – Recruiter** (đọc lướt 6 giây): đối chiếu Nhiệm vụ chính, Must-have, Nice-to-have, Từ khóa ATS trong jobs file với cv_master.
   - Từ khóa có bằng chứng trong cv_master: phải có trong CV (Summary, bullet hoặc Skills), dùng đúng chữ của tin.
   - Từ khóa không có trong cv_master: ghi vào danh sách Thiếu, KHÔNG thêm vào CV; công cụ must-have bị thiếu thì nói thẳng trong thư (bước 7).
   - Chọn mục: 2 kinh nghiệm, 3–6 dự án khớp tin nhất (mỗi mục 1–2 bullet); bỏ mục không liên quan. Thứ tự: tin thiên finance/controlling → Experience trước Education; tin thiên data/AI/IT → Education rồi Projects trước Experience.
5. **Vai 2 – Rewriter**: mỗi bullet viết dạng "• <Kết quả X có số Y> by <cách làm Z, công cụ>", ≤2 dòng, động từ quá khứ mạnh (Supported, Delivered, Replaced, Narrowed, Raised...). Câu nối nhiệm vụ của tin ("as a basis for decisions", "for a non-technical audience") chỉ khi đúng với việc đã làm.
   - Bắt đầu từ câu mẫu trong mục "Preferred bullet wording" của cv_master nếu có, chỉ chỉnh từ khóa theo tin.
   - X và Y chỉ lấy từ cv_master: đảo thứ tự câu, không biến nhiệm vụ thành thành tích, không ước lượng, không làm tròn lên.
   - Không có số: viết X + Z và chèn `[CẦN SỐ LIỆU: <gợi ý loại số>]`, trừ khi cv_master ghi rõ không có số / không hỏi lại.
6. Write `applications/<id>/cv.html` từ template:
   - Header: dòng "Working Student - <mảng của tin>"; dòng liên hệ City | email | LinkedIn. Không SĐT, không dòng visa/giấy phép, không ảnh.
   - Summary 3–5 câu không dùng "I", viết riêng cho tin. Tên mục dự án theo tin (vd. "AI & Data Projects", "Investment, Finance & Automation Projects"). Nhóm Skills đặt tên theo tin (vd. "Finance & Controlling", "AI & Automation").
   - `pdf-name` = `Tien_Duc_Nguyen_CV_<Company>_<Role_Short>` (chữ ASCII, gạch dưới, vd. `Tien_Duc_Nguyen_CV_tesa_Investment_Controlling`).
   - Lấp đầy 1 trang A4: khoảng 550–700 từ.
7. Write `applications/<id>/cover_letter.html` từ template, cùng header, ~330–400 từ, 1 trang, theo đúng thứ tự đoạn trong chú thích của template:
   - Đoạn 1 mở bằng một nhận xét cụ thể về chính công việc của tin (không mở bằng "I am writing to apply"), rồi học vấn, ngày bắt đầu, giờ/tuần (lấy từ tin nếu tin ghi, không quá cv_master), thời gian học còn lại.
   - 3 đoạn bằng chứng, mỗi đoạn mở bằng cụm in đậm gắn với một nhóm nhiệm vụ của tin; số liệu giống hệt CV.
   - Công cụ must-have không có trong cv_master: "I have not worked with X yet and am keen to learn it ...". Nêu English (IELTS 7.0) và German (A2) đúng sự thật.
   - Người nhận: tên trong `contact` của jobs file, không có thì "Hiring Team". Ngày = hôm nay, dạng "Hamburg, 25 October 2026". `pdf-name` = `Tien_Duc_Nguyen_Cover_Letter_<Company>_<Role_Short>`.
   - Không đưa `[CẦN SỐ LIỆU]` vào thư: thiếu số thì viết câu không có số.
   Cả 2 file: không để sót `{{...}}` hay dòng chú thích `<!-- -->` của mẫu.
8. **Kiểm tra trung thực** (bắt buộc): liệt kê mọi kỹ năng, công cụ, số liệu, chức danh, ngày tháng, chứng chỉ trong 2 file và đối chiếu từng mục với cv_master. Không có trong cv_master thì xóa; nếu quan trọng thì giữ và đánh dấu `[CẦN XÁC NHẬN]`. Mục cv_master đang ghi `[CẦN XÁC NHẬN]` thì giữ nhãn đó. Sửa 2 file theo kết quả.
9. **Vai 3 – ATS Diagnoser** (kiểm tra file đã xong): chạy bằng Bash `node tools/check_cv.mjs <id>` (in 2 PDF theo `pdf-name`, đếm trang và từ, tìm bảng, ảnh, nhiều cột, ký hiệu lạ, chỗ sót của mẫu). Rồi tự soát: tiêu đề mục chuẩn, ngày cùng dạng MM/YYYY, email là chữ thường, CV và thư cùng header. Có lỗi thì sửa rồi chạy lại (tối đa 3 lần). Hơn 1 trang thì cắt bullet ít liên quan nhất; CV thiếu nhiều chỗ trống thì thêm dự án khớp tin từ cv_master.
10. Write `applications/<id>/review.md` (≤350 từ, tiếng Việt), 3 phần:
    - `## 1. Recruiter`: bảng `| Từ khóa của tin | Có trong cv_master? | Dùng ở đâu |`; danh sách Thiếu; danh sách đã cắt; thứ tự mục đã chọn và lý do.
    - `## 2. Rewriter`: các bullet chính trước → sau (rút gọn); danh sách `[CẦN SỐ LIỆU]`.
    - `## 3. ATS Diagnoser`: kết quả script lần cuối và những gì đã sửa.
11. Sửa dòng tracker theo CLAUDE.md: status `ready`.
12. Báo ≤180 từ, tiếng Việt, giống Resume Fixxing: CV và thư đã xong, mỗi file 1 trang; tên 2 file PDF; CV nhấn mạnh gì và vì sao (khớp nhiệm vụ nào của tin); thư nói gì ở 3 đoạn chính; điểm thiếu đã nói thẳng (vd. SAP); "Toàn bộ số liệu lấy từ cv_master"; danh sách `[CẦN XÁC NHẬN]`; tối đa 3 câu hỏi cho các `[CẦN SỐ LIỆU]` quan trọng nhất, kèm câu "Trả lời ở đây, tôi sẽ ghi vào cv_master.md rồi cập nhật CV". Rồi: "Sau khi nộp: /tracker <id> applied." Dòng cuối: "Gõ /clear trước khi sang tin/lệnh khác."

**Khi tôi trả lời** (lượt sau): ghi thông tin mới vào đúng mục trong `profile/cv_master.md` trước (để lần /apply sau dùng lại), rồi sửa cv.html và cover_letter.html, sửa review.md, chạy lại `node tools/check_cv.mjs <id>`. Tôi nói không có số thì bỏ nhãn, giữ câu X + Z.
