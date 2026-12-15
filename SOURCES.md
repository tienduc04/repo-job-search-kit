# Nguồn tin cho thị trường Đức

Mục tiêu: mỗi ngày email alert tự đến, bạn chỉ copy tin mới vào `inbox.md` rồi chạy /inbox. Các nguồn miễn phí khác thì /cao tự lấy.

## 1. Từ khóa
Dùng các chức danh trong `profile/search_titles.json` (do /setup tạo). Mỗi alert chỉ 1 cụm từ khóa để kết quả sạch.
- Thêm biến thể theo kỹ năng hoặc công cụ chính của ngành, vd. tên phần mềm, chứng chỉ.
- Thử cả tiếng Đức và tiếng Anh. Không cần thêm `(m/w/d)`.
- Việc sinh viên ghép với `Werkstudent`, `Praktikum`, `Working Student`, `Internship`.

## 2. LinkedIn (linkedin.com/jobs)
1. Ô từ khóa hỗ trợ Boolean, gộp được nhiều cụm vào 1 alert, vd. `("Marketing Manager" OR "Content Manager") NOT Senior`.
2. Location: `Germany` hoặc thành phố + bán kính.
3. Bộ lọc: Date posted = **Past week**; Job type và Experience level theo loại việc của bạn. Ra quá ít thì bỏ lọc Experience level vì nhiều tin gắn sai.
4. Bật **Job alert** (công tắc "Set alert" trên đầu kết quả) → tần suất **Daily**, nhận qua **Email**.

## 3. Indeed (de.indeed.com)
1. "Was": 1 cụm từ khóa (một chức danh trong search_titles.json). "Wo": thành phố, chọn bán kính.
2. Lọc: **Datum** = Letzte 3 Tage hoặc 7 Tage · **Anstellungsart** theo loại việc của bạn.
3. Bấm **Jobalert erstellen / Benachrichtigung** → email hằng ngày.
4. Tạo 1 alert cho mỗi cụm từ khóa quan trọng (Indeed không mạnh về Boolean).

## 4. Glassdoor (glassdoor.de)
1. Tìm theo cùng từ khóa + thành phố.
2. Lọc: **Veröffentlicht** = Letzte Woche.
3. Bật **Job-Alarm** (email hằng ngày). Glassdoor hữu ích thêm ở phần đánh giá công ty và mức lương; ghi vào tin khi dán.

## 5. Nguồn phụ (thỉnh thoảng)
- **Bundesagentur Jobbörse** (arbeitsagentur.de/jobsuche): /cao đã đọc nguồn này; lưu tìm kiếm trên web nếu muốn nhận email.
- **StepStone**: lọc theo loại việc, bật Jobagent.
- **Trang Karriere của công ty**: giữ danh sách công ty mục tiêu, xem 1 lần/tuần. Với URL này, /eval được phép đọc 1 lần.

## 6. Dán tin vào `inbox.md`
Copy từ trang tin (đã mở trong trình duyệt của bạn): tiêu đề, công ty, địa điểm, URL, và phần mô tả (nhiệm vụ + yêu cầu). Không cần phần giới thiệu công ty dài hay phúc lợi chung chung. Ví dụ:

```
Nguồn: LinkedIn
URL: https://www.linkedin.com/jobs/view/1234567890
Marketing Manager (m/w/d) – Beispiel GmbH – Berlin (Hybrid)
Aufgaben: Planung von Kampagnen, ...
Profil: abgeschlossenes Studium, Deutsch fließend ...
40 Std./Woche, ab sofort
---
Nguồn: Indeed
URL: https://de.indeed.com/viewjob?jk=...
...
```

## 7. Quy tắc an toàn
- **Claude không tự scrape** LinkedIn, Indeed, Glassdoor: các trang này chặn bot và cấm trong điều khoản. `CLAUDE.md` cấm Claude fetch 3 trang này.
- Muốn Claude đọc 1 tin cụ thể: tự mở tin trong trình duyệt đã đăng nhập rồi dán nội dung, hoặc nói rõ "đọc trang đang mở" để Claude đọc đúng 1 tab đó. Không chạy hàng loạt, không lướt trang kết quả.

## 8. Nhịp làm việc gợi ý
Mỗi ngày ~10 phút: mở email alert → dán 5–15 tin mới vào `inbox.md` → /inbox → /clear → /apply cho 1–3 tin APPLY tốt nhất. Thứ Hai: /tracker để xem follow-up.
