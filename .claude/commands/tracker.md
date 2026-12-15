---
description: Tổng hợp trạng thái đơn, việc cần làm, follow-up; đánh dấu trạng thái, vd. /tracker otto applied
argument-hint: [<id|công ty> <status> [ghi chú]]
model: haiku
disable-model-invocation: true
allowed-tools: Read, Grep, Edit(./tracker.csv), Bash(node tools/tracker_html.mjs), PowerShell(node tools/tracker_html.mjs), Artifact
---
Tham số: $ARGUMENTS

**A. Có tham số `<id|công ty> <status> [ghi chú]`: đánh dấu.**
- status hợp lệ: new, ready, applied, interview, rejected, offer, skipped. Sai thì báo danh sách đúng.
- Tìm dòng bằng Grep -n -i. Nhiều dòng khớp thì hỏi tôi chọn.
- `applied`: applied_on = hôm nay, follow_up = hôm nay + 10 ngày.
- `interview`: follow_up = ngày phỏng vấn nếu tôi ghi, không thì để trống.
- Ghi chú: nối vào cột notes (dấu phẩy thay bằng `;`).
- Edit đúng dòng đó theo CLAUDE.md, cập nhật bảng UI (mục "Bảng tracker" trong CLAUDE.md), rồi xác nhận 1 dòng kèm link bảng và dừng.

**B. Không tham số: tổng hợp.** Read `tracker.csv`, in ≤200 từ, tiếng Việt:
1. Số lượng theo từng status (1 dòng).
2. Làm ngay: `new` có APPLY/MAYBE (→ /apply <id>), `ready` (→ nộp rồi /tracker <id> applied), `interview`.
3. Follow-up: `applied` có follow_up ≤ hôm nay, kèm số ngày từ khi nộp. Gợi ý gửi email ngắn hỏi tình trạng; tôi muốn bản nháp thì sẽ nói.
4. `applied` quá 30 ngày không phản hồi: gợi ý đánh dấu `rejected`.
5. Cập nhật bảng UI (mục "Bảng tracker" trong CLAUDE.md) và ghi link ở dòng cuối.
