# Nguồn tin cho thị trường Đức

Mục tiêu: mỗi ngày email alert tự đến, bạn chỉ copy tin mới vào `inbox.md` rồi chạy /inbox. Muốn lấy hàng loạt từ LinkedIn hoặc Glassdoor thì dùng Apify (mục 9).

## 1. Từ khóa
Cốt lõi:
- Werkstudent Business Intelligence · Werkstudent Data Analyst · Werkstudent Reporting · Werkstudent Controlling Data
- Praktikum Data Analytics · Praktikum Business Intelligence
- Working Student BI · Internship Data Analyst

Biến thể theo công cụ (ghép với Werkstudent / Praktikum / Working Student / Internship):
- Power BI · SQL · Tableau · Datenanalyse · BI Analyst · Analytics Engineer

Mẹo: thêm `(m/w/d)` không cần thiết; các trang tự bỏ qua. Mỗi alert chỉ 1 cụm từ khóa để kết quả sạch.

## 2. LinkedIn (linkedin.com/jobs)
1. Ô từ khóa hỗ trợ Boolean, gộp được nhiều cụm vào 1 alert:
   `(Werkstudent OR "Working Student" OR Praktikum OR Internship) AND ("Business Intelligence" OR "Data Analyst" OR "Power BI" OR Reporting OR "Data Analytics")`
2. Location: `Germany` hoặc thành phố (vd. Hamburg) + bán kính.
3. Bộ lọc: Date posted = **Past week** · Experience level = **Internship** · Job type = **Part-time** và **Internship**. (Nhiều tin Werkstudent không gắn đúng Experience level; nếu ra quá ít, bỏ lọc Experience level.)
4. Bật **Job alert** (công tắc "Set alert" trên đầu kết quả) → tần suất **Daily**, nhận qua **Email**.
5. Lặp lại cho 2–3 thành phố hoặc 1 alert Germany + Remote.

## 3. Indeed (de.indeed.com)
1. "Was": 1 cụm từ khóa (vd. `Werkstudent Data Analyst`). "Wo": thành phố, chọn bán kính.
2. Lọc: **Datum** = Letzte 3 Tage hoặc 7 Tage · **Anstellungsart** = Werkstudent / Praktikum / Teilzeit (tùy tin).
3. Bấm **Jobalert erstellen / Benachrichtigung** → email hằng ngày.
4. Tạo 1 alert cho mỗi cụm từ khóa quan trọng (Indeed không mạnh về Boolean).

## 4. Glassdoor (glassdoor.de)
1. Tìm theo cùng từ khóa + thành phố.
2. Lọc: **Veröffentlicht** = Letzte Woche · loại hình Werkstudent/Praktikum nếu có.
3. Bật **Job-Alarm** (email hằng ngày). Glassdoor hữu ích thêm ở phần đánh giá công ty và mức lương; ghi vào tin khi dán.

## 5. Nguồn phụ (thỉnh thoảng)
- **Bundesagentur Jobbörse** (arbeitsagentur.de/jobsuche): Angebotsart Praktikum/Trainee hoặc Arbeit + Teilzeit; lưu tìm kiếm để nhận email.
- **StepStone**: lọc Werkstudent/Praktikum, bật Jobagent.
- **Trang Karriere của công ty**: giữ danh sách công ty mục tiêu, xem 1 lần/tuần. Với URL này, /eval được phép đọc 1 lần.

## 6. Dán tin vào `inbox.md`
Copy từ trang tin (đã mở trong trình duyệt của bạn): tiêu đề, công ty, địa điểm, URL, và phần mô tả (nhiệm vụ + yêu cầu). Không cần phần giới thiệu công ty dài hay phúc lợi chung chung. Ví dụ:

```
Nguồn: LinkedIn
URL: https://www.linkedin.com/jobs/view/1234567890
Werkstudent Business Intelligence (m/w/d) – Beispiel GmbH – Hamburg (Hybrid)
Aufgaben: Aufbau von Power-BI-Dashboards, SQL-Abfragen, ...
Profil: Studium Wirtschaftsinformatik/BWL, sehr gute SQL-Kenntnisse, Deutsch fließend ...
16–20 Std./Woche, ab sofort
---
Nguồn: Indeed
URL: https://de.indeed.com/viewjob?jk=...
...
```

## 7. Quy tắc an toàn
- **Claude không tự scrape** LinkedIn, Indeed, Glassdoor: các trang này chặn bot và cấm trong điều khoản. `CLAUDE.md` cấm Claude fetch 3 trang này. Muốn lấy hàng loạt thì dùng Apify (mục 9), chạy trên máy chủ Apify chứ không dùng tài khoản của bạn.
- Muốn Claude đọc 1 tin cụ thể: tự mở tin trong trình duyệt đã đăng nhập rồi dán nội dung, hoặc nói rõ "đọc trang đang mở" để Claude đọc đúng 1 tab đó. Không chạy hàng loạt, không lướt trang kết quả.

## 8. Nhịp làm việc gợi ý
Mỗi ngày ~10 phút: mở email alert → dán 5–15 tin mới vào `inbox.md` → /inbox → /clear → /apply cho 1–3 tin APPLY tốt nhất. Thứ Hai: /tracker để xem follow-up.

## 9. Tự động hơn: Apify (LinkedIn và Glassdoor)
Thay cho việc copy từng tin ở mục 6. Apify là dịch vụ riêng, tính phí riêng (gói Free có một ít credit miễn phí mỗi tháng), không liên quan gói Claude Pro.
1. Trên LinkedIn Jobs, tìm với bộ lọc như mục 2, vd. từ khóa `Werkstudent`, Location `Hamburg`, Date posted = Past week. Copy URL của trang kết quả.
2. Apify Console → actor **Linkedin Jobs Scraper** (`curious_coder/linkedin-jobs-scraper`, cùng actor với workflow n8n) → Input: dán URL vào `urls`, `datePosted` = pastWeek, `limitPerSource` = 100, tắt `scrapeCompany` cho đỡ tốn credit → Start.
3. Chạy xong: Output → **Export** → **JSON** → lưu vào `D:\Projects\job-search\import\` (tên file tùy ý).
4. Trong Claude Code: `/import` (tự lấy file mới nhất trong `import/`) → `/inbox` → `/clear`. Nếu `/import` báo còn tin cho lần sau, chạy `/import` lại sau khi `/inbox` xong.
5. Muốn chạy hằng ngày: tạo **Schedule** cho actor trên Apify; mỗi sáng chỉ cần tải file JSON mới nhất về.

**Glassdoor**: làm giống hệt, với actor **Glassdoor Jobs Scraper**. Input thường là từ khóa (vd. `Werkstudent Data`) + địa điểm `Hamburg` (hoặc URL kết quả tìm kiếm trên glassdoor.de) + số tin tối đa ~100. Export → JSON → lưu vào `import/` → `/import`.
- `/import` chỉ đọc file mới nhất. Có cả file LinkedIn và Glassdoor thì chạy `/import` cho file mới nhất, `/inbox`, rồi `/import <đường dẫn file kia>`.
- Tin trùng giữa 2 nguồn (cùng công ty + vị trí) chỉ được thêm 1 lần. Tin Glassdoor có thêm điểm đánh giá công ty (★) nếu actor cung cấp.
- Trên Apify có nhiều actor tên "Glassdoor Jobs Scraper" của các tác giả khác nhau, tên trường khác nhau. Script đã nhận các kiểu tên phổ biến; nếu `/import` báo "hầu hết tin thiếu URL hoặc tiêu đề" kèm danh sách trường, nhờ Claude thêm tên trường đó vào `FIELDS` trong `tools/import_apify.mjs`.

Script `tools/import_apify.mjs` lọc bằng code trước, không gọi AI: chỉ giữ Werkstudent ở Hamburg (hoặc remote/hybrid) có tiêu đề thuộc mảng data/BI/finance/controlling/strategy, cộng các công ty ưu tiên (Hapag-Lloyd, Lufthansa, Airbus, Beiersdorf, Körber). Mỗi lần thêm tối đa 15 tin và bỏ tin đã có trong tracker hoặc inbox. Khi profile thay đổi, sửa các dòng regex ở đầu file đó. Thử với 100 tin thật, bộ lọc giữ lại 20.

Lưu ý: actor đọc trang công khai từ máy chủ Apify, không cần tài khoản LinkedIn hay Glassdoor của bạn. Không nhập cookie hay mật khẩu vào actor nào. Scrape vẫn trái điều khoản của LinkedIn và Glassdoor, nên dùng vừa phải (1 lần/ngày mỗi nguồn, ≤100 tin).
