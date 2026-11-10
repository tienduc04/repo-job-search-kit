---
description: Nhập file JSON xuất từ Apify (LinkedIn hoặc Glassdoor Jobs Scraper) vào inbox.md, lọc thô và loại trùng bằng script
argument-hint: [file .json; bỏ trống = file mới nhất trong import/]
model: haiku
disable-model-invocation: true
allowed-tools: Bash(node tools/import_apify.mjs *)
---
Kết quả script:
!`node tools/import_apify.mjs "$ARGUMENTS"`

Tóm tắt kết quả trên trong ≤80 từ, tiếng Việt: số tin đã thêm, số bị bỏ theo từng lý do, số còn lại cho lần sau. Script báo lỗi hoặc cảnh báo tên trường thì giải thích ngắn cách sửa (thêm tên trường vào `FIELDS` trong script). Không đọc thêm file nào. Dòng cuối: "Tiếp: /inbox".
