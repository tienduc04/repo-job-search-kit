# Rubric – hard gates, thang điểm, mẫu tóm tắt

Dùng cho /eval và /inbox. Sửa ngưỡng ở đây; giá trị cá nhân (loại việc, giờ, thành phố, trình độ tiếng, ngành) lấy từ `profile/profile.md`.

## Hard gates (kiểm tra trước, theo thứ tự)
Chỉ đánh trượt khi tin nói rõ điều trái với profile. Tin không nói thì ghi `?`, không trượt.
1. **Loại**: trượt nếu loại hợp đồng hoặc cấp bậc của tin không nằm trong "Loại chấp nhận" của profile (vd. tìm Werkstudent thì trượt Vollzeit, Ausbildung, Duales Studium, Trainee, Senior; tìm Vollzeit thì trượt Werkstudent, Praktikum). Praktikum: trượt nếu tin chỉ nhận Pflichtpraktikum (hoặc chỉ freiwillig) mà profile không chấp nhận loại đó.
2. **Ngôn ngữ**: trượt nếu tin bắt buộc tiếng Đức cao hơn mức chấp nhận trong profile ("fließend", "verhandlungssicher", "C1", "sehr gute Deutschkenntnisse"). "von Vorteil", "wünschenswert" không trượt.
3. **Giờ**: trượt nếu giờ tối thiểu > giờ/tuần tối đa trong profile.
4. **Địa điểm**: trượt nếu nơi làm việc không thuộc thành phố chấp nhận trong profile. Tin full remote hoặc hybrid đặt ở nơi khác: chỉ đạt khi profile ghi chấp nhận.
5. **Ngành**: trượt nếu phần chính của công việc không thuộc "Ngành đúng" hoặc thuộc "Ngành loại trừ" trong profile.

## 5 tiêu chí (điểm nguyên 1–5, trung bình cộng, làm tròn 1 chữ số)
| Tiêu chí | 5 | 3 | 1 |
|---|---|---|---|
| Khớp kỹ năng | ≥80% must-have có trong "Kỹ năng có bằng chứng" | khoảng 50% | <30% |
| Khớp ngôn ngữ | Ngôn ngữ làm việc tôi dùng tốt | Tiếng Đức "von Vorteil" hoặc sát ngưỡng | Ngôn ngữ chính là điểm yếu của tôi |
| Nội dung công việc | Đúng mô tả "Điểm 5" ở mục Nội dung công việc trong profile | Đúng mô tả "Điểm 3" | Đúng mô tả "Điểm 1" |
| Công ty/điều kiện | Lương rõ và ≥ mức tối thiểu, hybrid, giờ linh hoạt, có mentor | Bình thường hoặc thiếu thông tin | Lương thấp, giờ cứng, đi lại xa |
| Khả năng phỏng vấn | Profile nổi bật so với yêu cầu, tin mới, yêu cầu vừa sức | Cạnh tranh trung bình | Thiếu nhiều must-have hoặc tin cũ >30 ngày |

**Verdict**: ≥4.0 APPLY · 3.8–3.9 MAYBE · <3.8 SKIP · trượt gate → SKIP, score `-`.

## Mẫu `jobs/<id>.md` (≤400 từ, diễn đạt lại; SKIP chỉ cần ≤100 từ)
```
# <Công ty> – <Vị trí>
url: ... | source: ... | location: ... | lang: de|en | posted: ... | deadline: ... | contact: ...
## Nhiệm vụ chính
## Must-have
## Nice-to-have
## Từ khóa ATS (giữ nguyên ngôn ngữ của tin)
## Gates & điểm
Loại ✓ · Ngôn ngữ ✓ · Giờ ? · Địa điểm ✓ · Ngành ✓
Kỹ năng 4 · Ngôn ngữ 5 · Công việc 4 · Công ty 3 · Phỏng vấn 4 → 4.0 APPLY
## Ghi chú (lương, giờ, điều kiện, rủi ro)
```
