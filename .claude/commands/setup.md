---
description: Phỏng vấn tối đa 2 lượt rồi tạo profile/profile.md và profile/cv_master.md
argument-hint: [đường dẫn file CV, tùy chọn]
model: sonnet
disable-model-invocation: true
allowed-tools: Read, Glob, Edit(./profile/**)
---
Mục tiêu: tạo `profile/profile.md` và `profile/cv_master.md`. Tối đa 2 lượt hỏi. Tham số: $ARGUMENTS

0. Glob `profile/*.md`. Nếu đã có file: hỏi tôi "cập nhật" (giữ nội dung, chỉ sửa phần tôi nói) hay "làm lại"; không ghi đè khi chưa có câu trả lời. Nếu tham số là đường dẫn CV (PDF/MD/TXT) thì Read nó.

1. **Lượt 1**: gửi MỘT tin nhắn tiếng Việt, tối đa 3 câu hỏi (mỗi câu gom nhiều ý, tôi trả lời ngắn):
   1. **CV**: dán văn bản hoặc đường dẫn PDF (bỏ qua nếu đã có ở tham số); thêm LinkedIn/GitHub nếu CV chưa có.
   2. **Mục tiêu**: vai trò theo thứ tự ưu tiên · Werkstudent / Praktikum (Pflicht hay freiwillig, bao nhiêu tháng) · thành phố, remote/hybrid, đi lại tối đa · giờ/tuần tối đa (kỳ học / kỳ nghỉ) · ngày bắt đầu sớm nhất · lương tối thiểu €/giờ · ngành/công ty ưu tiên hoặc muốn tránh.
   3. **Ngôn ngữ và giấy phép**: tiếng Đức, tiếng Anh (CEFR) · mức tiếng Đức cao nhất mà tin được phép bắt buộc · EU hay ngoài EU, giới hạn ghi trong Aufenthaltstitel nếu có.

2. Đối chiếu câu trả lời với CV. **Lượt 2** (chỉ khi cần): tối đa 3 câu, ưu tiên số liệu thành tích (%, €, số dòng dữ liệu, số người dùng…) và mức độ thật của các kỹ năng chính. Không có lượt 3: phần còn thiếu ghi `[CẦN XÁC NHẬN]`.

3. Viết `profile/cv_master.md` bằng tiếng Anh, chỉ chứa sự thật tôi cung cấp, đầy đủ hơn CV 1 trang:
   Contact · Education (bậc, trường, thời gian, môn/điểm liên quan, Immatrikulation đến khi nào) · Experience (vai trò, công ty, thành phố, thời gian, bullets kèm số liệu) · Projects (công cụ, kết quả, link) · Skills (công cụ → mức độ → dùng ở đâu) · Languages · Certifications · Availability.

4. Viết `profile/profile.md` (≤300 từ) đúng mẫu:
   ```
   # Profile
   ## Hard gates
   - Loại chấp nhận: ...
   - Giờ/tuần tối đa: ... (kỳ học) / ... (kỳ nghỉ)
   - Bắt đầu sớm nhất: ...
   - Thành phố: ... | Remote/Hybrid: ...
   - Tiếng Đức: <mức> → trượt nếu tin bắt buộc ≥ <mức>
   - Tiếng Anh: ...
   - Giấy phép lao động: ...
   ## Ưu tiên
   - Vai trò (theo thứ tự): ...
   - Lương tối thiểu: ... €/h
   - Ngành/công ty ưu tiên: ... | Tránh: ...
   ## Từ khóa
   - Kỹ năng có bằng chứng: ... (chỉ những gì có trong cv_master)
   - Từ khóa tìm việc: ...
   - Từ loại trừ: Senior, Vollzeit, Ausbildung, Duales Studium, ...
   ```

5. Báo cáo ≤120 từ: đã tạo gì, danh sách `[CẦN XÁC NHẬN]`, rồi "Gõ /clear, sau đó dùng /eval hoặc /inbox."
