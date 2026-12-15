---
name: job-form-filler
description: Dùng khi cần điền form ứng tuyển online (Workday, Greenhouse, Personio, SmartRecruiters...) cho một tin trong applications/<id>/ đã có CV và thư (tracker status = ready). Điền từ cv_master, nhớ câu nào tự điền/hỏi/không điền, dừng trước nút Submit để hỏi xác nhận.
---

# job-form-filler

Điền form ứng tuyển cho một tin đã chạy `/apply` xong (tracker `ready`, thư mục `applications/<id>/` có CV và thư xin việc PDF).

## Nguồn dữ liệu (duy nhất)
- `profile/cv_master.md` và `profile/profile.md`.
- `applications/<id>/` (CV, thư xin việc, review.md).
- `profile/form_memory.json`: bộ nhớ các câu hỏi đã gặp (cấu trúc ở dưới).
- Giấy tờ chung (bảng điểm Bachelor, giấy xác nhận đang học): đường dẫn trong `form_memory.json`, mục `documents`.
- Không tự suy ra thông tin cá nhân. Không có dữ liệu thì hỏi người dùng.

## Công cụ ưu tiên
1. Claude in Chrome: đọc DOM, `form_input`, và `file_upload` cho ô tải file. Đây là cách chính vì ổn định hơn thao tác chuột theo pixel.
2. Trình duyệt tích hợp của Claude Desktop khi không cần tải file.
3. Computer use (chuột và bàn phím) chỉ cho phần mềm native hoặc khi hai cách trên không làm được.

## Quy trình
1. Đọc `profile/form_memory.json` và `applications/<id>/review.md`. Mở link apply của tin.
2. Từ chối cookie không cần thiết.
3. Đi qua từng bước form. Với mỗi ô, tra `form_memory.json`:
   - `fill`: điền giá trị đã lưu.
   - `ask`: hỏi người dùng rồi lưu câu trả lời.
   - `never`: để trống.
   - Câu mới chưa có trong bộ nhớ: nếu bắt buộc và cv_master có đáp án chắc chắn thì điền; nếu không thì hỏi người dùng.
4. Phần không bắt buộc (Skills, Languages, Websites): chỉ điền nếu bộ nhớ ghi `fill`.
5. Tải lên: CV và thư của chính tin đó, cộng giấy tờ mà tin yêu cầu (bảng điểm, giấy xác nhận đang học).
6. Dừng ở trang Review: liệt kê tóm tắt đã điền và đã bỏ trống. **Chỉ bấm Submit sau khi người dùng xác nhận trong chat.**
7. Sau khi nộp thành công: chạy `/tracker <id> applied` (hoặc đặt trạng thái `applied`), rồi cập nhật `form_memory.json`.

## Quy tắc cứng
- Không nhập mật khẩu, không giải CAPTCHA, không tạo tài khoản trên cổng công ty khi chưa được đồng ý. Người dùng tự đăng nhập; mã xác minh do người dùng nhập.
- Không lưu mật khẩu hay mã vào bất kỳ file nào.
- Không khai bằng cấp chưa có: chương trình đang học không điền như bằng đã tốt nghiệp nếu form không có ô ngày; chứng minh bằng giấy xác nhận đang học.
- Mức tiếng Đức, giấy phép lao động, lương mong muốn, thời gian bắt đầu, số giờ mỗi tuần: chỉ điền từ cv_master; thiếu thì hỏi.
- Thao tác lỗi 2-3 lần liên tiếp thì dừng và báo người dùng.
- Không tự động hóa trên LinkedIn Easy Apply (rủi ro bị hạn chế tài khoản).

## form_memory.json (cấu trúc)
```json
{
  "documents": {"transcript": "<path>", "enrollment": "<path>"},
  "fields": [
    {"match": "Have you already worked for <company>", "mode": "fill", "value": "No"},
    {"match": "salary expectation", "mode": "ask"},
    {"match": "gender", "mode": "never"}
  ],
  "ats_notes": {
    "workday": ["Ô ngày MM/YYYY: gõ tháng, rồi gõ năm riêng", "Dropdown tìm kiếm: gõ + Enter rồi chọn kết quả"]
  }
}
```
Mỗi lần người dùng sửa hoặc trả lời một câu hỏi mới, hỏi "lưu cho lần sau không?" rồi cập nhật file này. Đây là cách hệ thống nhớ theo thời gian.
