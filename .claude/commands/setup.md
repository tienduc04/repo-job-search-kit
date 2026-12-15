---
description: Phỏng vấn tối đa 2 lượt rồi tạo hồ sơ cá nhân, mục tiêu nghề nghiệp và bộ lọc tin trong profile/
argument-hint: [đường dẫn file CV, tùy chọn]
model: sonnet
disable-model-invocation: true
allowed-tools: Read, Glob, Edit(./profile/**), Bash(node tools/init.mjs), Bash(node tools/config.mjs --check), PowerShell(node tools/init.mjs), PowerShell(node tools/config.mjs --check)
---
Mục tiêu: tạo 5 file trong `profile/`: `cv_master.md`, `profile.md`, `config.json`, `search_titles.json`, `form_memory.json`. Tối đa 2 lượt hỏi. Tham số: $ARGUMENTS

0. Chạy `node tools/init.mjs` (tạo thư mục và file trống còn thiếu, không đổi file đã có). Glob `profile/*`. Nếu đã có `profile.md` hoặc `cv_master.md`: hỏi tôi "cập nhật" (giữ nội dung, chỉ sửa phần tôi nói) hay "làm lại"; không ghi đè khi chưa có câu trả lời. Nếu tham số là đường dẫn CV (PDF/MD/TXT) thì Read nó. File .docx: bảo tôi lưu thành PDF.

1. **Lượt 1**: gửi MỘT tin nhắn tiếng Việt, đúng 3 câu hỏi (mỗi câu gom nhiều ý, tôi trả lời ngắn):
   1. **CV**: dán văn bản hoặc đường dẫn PDF (bỏ qua nếu đã có ở tham số); LinkedIn/portfolio nếu CV chưa có; thành phố đang ở.
   2. **Mục tiêu**: ngành và chức danh muốn làm, theo thứ tự ưu tiên · việc nào trong ngành đó KHÔNG muốn · loại việc: Vollzeit / Teilzeit / Werkstudent / Praktikum (Pflicht hay freiwillig) / Minijob / Ausbildung · cấp bậc (mới ra trường, có kinh nghiệm, quản lý) · thành phố chấp nhận, đi lại tối đa bao nhiêu km, remote có được không · giờ/tuần tối đa · ngày bắt đầu sớm nhất · lương tối thiểu · công ty ưu tiên hoặc muốn tránh.
   3. **Ngôn ngữ và giấy phép**: tiếng Đức, tiếng Anh và ngôn ngữ khác (CEFR) · mức tiếng Đức cao nhất mà tin được phép bắt buộc · CV và thư viết tiếng Anh, tiếng Đức, hay theo ngôn ngữ của tin · EU hay ngoài EU, giới hạn ghi trong Aufenthaltstitel nếu có.

2. Đối chiếu câu trả lời với CV. **Lượt 2** (chỉ khi cần): tối đa 3 câu, ưu tiên số liệu thành tích (%, €, số khách, số người phụ trách…) và mức độ thật của các kỹ năng chính. Không có lượt 3: phần còn thiếu ghi `[CẦN XÁC NHẬN]`.

3. Viết `profile/cv_master.md` bằng ngôn ngữ của CV xin việc (mặc định tiếng Anh), chỉ chứa sự thật tôi cung cấp, đầy đủ hơn CV 1 trang:
   Contact · Education (bậc, trường, thời gian, môn/điểm liên quan) · Experience (vai trò, công ty, thành phố, thời gian MM/YYYY, bullets kèm số liệu) · Projects (nếu có) · Skills (kỹ năng/công cụ → mức độ → dùng ở đâu) · Languages · Certifications/Licences · Availability.

4. Viết `profile/profile.md` (≤350 từ) đúng mẫu:
   ```
   # Profile
   ## Hard gates
   - Loại chấp nhận: ... (loại hợp đồng và cấp bậc)
   - Giờ/tuần tối đa: ...
   - Bắt đầu sớm nhất: ...
   - Thành phố: ... | Remote/Hybrid ở nơi khác: có / không
   - Tiếng Đức: <mức> → trượt nếu tin bắt buộc ≥ <mức>
   - Tiếng Anh: ...
   - Giấy phép lao động: ...
   - Ngành đúng: ... (mô tả nhóm công việc, không chỉ chức danh)
   - Ngành loại trừ: ...
   ## Nội dung công việc (dùng để chấm điểm)
   - Điểm 5: ... (việc tôi muốn làm nhất trong ngành)
   - Điểm 3: ... (một nửa đúng ý, một nửa việc phụ)
   - Điểm 1: ... (chủ yếu việc tôi không muốn)
   ## Ưu tiên
   - Vai trò (theo thứ tự): ...
   - Lương tối thiểu: ...
   - Công ty ưu tiên: ... | Tránh: ...
   ## CV
   - Thứ tự mục: ... (có kinh nghiệm đúng ngành → Experience trước; mới học xong → Education trước)
   - Số kinh nghiệm: 2–4 | Số dự án: 0–6 (0 nếu ngành không dùng dự án)
   - SĐT trên CV: có / không | Dòng giấy phép lao động: có / không
   ## Từ khóa
   - Kỹ năng có bằng chứng: ... (chỉ những gì có trong cv_master)
   ```

5. Viết `profile/search_titles.json`: mảng JSON 5–10 cụm từ tìm việc, 2–4 chữ, đúng cách nhà tuyển dụng ở Đức đặt tên chức danh (ưu tiên tiếng Đức; thêm bản tiếng Anh nếu tôi nhận việc tiếng Anh). Werkstudent/Praktikum thì mở đầu bằng chữ đó, vd. `["Werkstudent Marketing"]`; Vollzeit thì chỉ chức danh, vd. `["Pflegefachkraft"]`.

6. Viết `profile/config.json` đúng các khóa sau:
   ```json
   {
     "name": "Họ tên như trên CV",
     "file_prefix": "Ho_Ten_Khong_Dau",
     "headline": "dòng loại việc trên CV",
     "cv_language": "en",
     "reply_language": "vi",
     "job_types": ["werkstudent"],
     "cities": ["München"],
     "city_aliases": ["Munich"],
     "radius_km": 25,
     "remote_ok": false,
     "linkedin_location": "Munich, Germany",
     "title_include": [],
     "title_exclude": [],
     "field_keywords": [],
     "preferred_companies": [],
     "project_dirs": [],
     "tracker_url": ""
   }
   ```
   - `headline`: vd. "Working Student (Werkstudent)"; Vollzeit thì dùng nghề, vd. "Registered Nurse". `cv_language`: `en`, `de` hoặc `match`.
   - `job_types`: một hay nhiều trong `werkstudent`, `praktikum`, `vollzeit`, `teilzeit`, `minijob`, `ausbildung`.
   - `cities`: tên tiếng Đức; trống = cả nước. `city_aliases`: tên tiếng Anh, và các thị trấn lân cận tôi chấp nhận.
   - Cách khớp từ: không phân biệt hoa thường; từ ≥4 ký tự khớp cả trong từ ghép (`pflege` khớp `Pflegefachkraft`); từ ≤3 ký tự chỉ khớp nguyên từ; thêm `=` ở đầu để luôn khớp nguyên từ (`=lead`).
   - `title_include` (tiêu đề phải có ít nhất một từ; trống = không yêu cầu) và `title_exclude` (có một từ là loại):
     | Loại việc | title_include | title_exclude |
     |---|---|---|
     | werkstudent | `werkstud`, `working student`, `student` | `senior`, `=sr`, `=lead`, `head of`, `principal`, `director`, `vollzeit`, `full time`, `ausbildung`, `duales` |
     | praktikum | `praktik`, `=intern`, `internship` | như trên |
     | vollzeit, teilzeit, minijob | để trống | `werkstud`, `working student`, `praktik`, `=intern`, `internship`, `ausbildung`, `duales`, cộng cấp bậc không phù hợp (vd. `senior`, `head of`) |
     | ausbildung | `ausbildung`, `azubi` | `senior`, `head of`, `ausbildungsleiter` |
     Nhiều loại cùng lúc: gộp `title_include`; nếu có một loại để trống thì để trống luôn; `title_exclude` chỉ giữ từ không loại nhầm loại việc tôi chọn.
   - `field_keywords`: 15–40 từ gốc tiếng Đức và tiếng Anh hay có trong TIÊU ĐỀ tin đúng ngành, dùng từ gốc ngắn để bắt từ ghép. Đừng dùng từ quá chung (`manager`, `team`).
   - `preferred_companies`: tin của các công ty này được giữ dù tiêu đề không khớp ngành.
   - `project_dirs`: thư mục chứa bài làm, dự án của tôi nếu tôi có nêu (dùng `/`), dùng cho /harvest.

7. Sửa `profile/form_memory.json`: ô nào tôi đã cho câu trả lời chắc chắn thì đổi thành `"mode": "fill"` kèm `"value"`. Không ghi mật khẩu. Không hỏi thêm chỉ để điền file này.

8. Chạy `node tools/config.mjs --check`. Có dòng ✗ thì sửa `config.json` hoặc `search_titles.json` rồi chạy lại, tối đa 3 lần.

9. Báo cáo ≤150 từ: đã tạo gì; loại việc, thành phố, ngành đang lọc; danh sách `[CẦN XÁC NHẬN]`; nhắc tôi đọc lại `profile/cv_master.md` và tự chép ảnh 3x4 vào `profile/photo.jpg` nếu muốn CV có ảnh. Dòng cuối: "Gõ /clear, rồi thử /cao để tìm tin, hoặc /eval với một tin có sẵn."
