# thuoclaoTW

## Cấu trúc

| Đường dẫn | Nội dung |
| --- | --- |
| `index.html` | Khung giao diện (HTML) |
| `css/` | Giao diện chung, giao diện quản lý tài khoản |
| `js/00-ghi-loi.js` … `js/07-giao-dien-dien-thoai.js` | Mã app, nạp theo đúng thứ tự trong `index.html` |
| `sql/` | Migration Supabase (KHÔNG được deploy — xem `.vercelignore`) |
| `tools/cap_nhat_phien_ban.py` | Cập nhật `?v=` cho file JS/CSS — **chạy sau mỗi lần sửa js/ hoặc css/** |
| `vercel.json` | Header bảo mật (CSP, chống nhúng iframe, nosniff…) |

Site chạy trên **Vercel**, tự deploy khi nhánh chính thay đổi → mọi thay đổi cần SQL mới phải chạy SQL **trước** khi merge.

## Cài đặt SQL (Supabase → SQL Editor)

Chạy lần lượt, mỗi file 1 lần (chạy lại vẫn an toàn):

1. `01_schema_da_tinh.sql` — bảng, tài khoản, đăng nhập (chưa có trong repo)
2. `sql/02_bao_mat_ghi_va_cascade.sql` — phiên đăng nhập, chặn ghi khi chưa đăng nhập, lan tồn đầu kỳ
3. `sql/03_quan_ly_mien.sql` — quản lý miền
4. `sql/04_siet_quyen_ghi.sql` — siết quyền ghi theo phạm vi đơn vị, gỡ mật khẩu cũ khỏi `settings`
5. `sql/05_cot_thua_n4.sql` — thêm cột **Thừa** (`n4`) vào `reports`; lan tồn đầu kỳ và khoá sửa tính cả Thừa
6. `sql/06_dieu_chuyen_giao_dich.sql` — xác nhận / từ chối / huỷ phiếu điều chuyển chạy trọn 1 giao dịch trên máy chủ
7. `sql/07_siet_bao_mat_rpc.sql` — `list_accounts` / `settings_merge` bắt buộc đăng nhập (chặn lộ email, SĐT tài khoản và ghi cài đặt không đăng nhập); bỏ chỉ mục trùng
8. `sql/08_tai_khoan_an_toan.sql` — tài khoản: khoá là không đăng nhập được, admin không tự mất quyền, cấp dưới không đổi được cấp đơn vị, mật khẩu ≥ 8 ký tự, hàm tự sửa email/điện thoại
9. `sql/09_cai_dat_chi_admin.sql` — cài đặt dùng chung toàn quốc (ngưỡng cảnh báo + tham số kế hoạch, miền, tên tỉnh, gộp miền, gom đơn vị, hạn nộp báo cáo, danh sách mở lại sau hạn) chỉ admin được ghi
10. `sql/10_lan_ton_khi_da_khoa.sql` — chốt theo thứ tự kỳ: tồn cuối kỳ chỉ lan sang tồn đầu kỳ sau khi kỳ đó của đơn vị **đã khoá** (đã chốt/in), để bản in luôn khớp phần mềm
11. `sql/11_sua_theo_kiem_toan.sql` — tồn âm không bị kẹp về 0 khi lan tồn; lan tồn kỳ quý; huỷ / từ chối phiếu không đổi số kỳ đã chốt; `report_add_tinh`, `transfer_move_date`
12. `sql/12_phan_phoi_thuoc.sql` — bảng phân phối thuốc theo văn bản
13. `sql/13_phan_phoi_nhap.sql` — trạng thái nháp / ban hành của văn bản phân phối
14. `sql/14_phan_quyen_chuc_nang.sql` — Cài đặt → Phân quyền chức năng (`settings.permissions`) chỉ admin được ghi
15. `sql/15_bao_mat_doc_va_pham_vi.sql` — **quyền ĐỌC theo phiên + phạm vi đơn vị** (RLS); `unit_id` cho bệnh nhân / cấp phát; khoá kỳ, dòng đã xoá, thông tin đơn vị chỉ ghi được trong nhánh mình, chỉ admin mở khoá kỳ (đảo ngược: `sql/15_rollback.sql`)
16. `sql/16_xac_thuc_phien.sql` — đăng nhập qua `app_login` (tạm khoá sau 8 lần sai / 15 phút), mã phiên lưu dạng băm, gia hạn phiên bằng mã phiên, hàm quản trị xác thực bằng phiên; **mọi người phải đăng nhập lại 1 lần**
17. `sql/17_toan_ven_so_lieu.sql` — không còn kẹp số về 0 khi trừ (báo `ERR_MISMATCH`), `report_add_tinh` tôn trọng kỳ đã chốt, xoá mềm bệnh nhân, xoá dòng báo cáo trọn 1 giao dịch (`report_row_delete`), chặn ký tự `< > " ' \`` trong thuốc / lô / hạn / tên đơn vị
19. `sql/19_hieu_nang.sql` — chỉ mục cho lượt làm mới nhẹ mỗi phút; lan tồn đầu trả mốc `edited_at` để chống ghi đè không báo nhầm
20. `sql/20_dieu_chuyen_ngang_lien_cap.sql` — từ chối / huỷ / đổi ngày phiếu **Xuất Tổ CL** trả lại cả Xuất TCL của kho (trước đây chỉ trừ Tỉnh cấp đơn vị → thuốc “biến mất” khỏi hệ thống); xác nhận phiếu Xuất ĐC / Xuất tỉnh khác không được ghi vào kỳ đã chốt của bên nhận. Chạy lại an toàn, chạy được độc lập sau 15–19
18. `sql/18_bat_che_do_chan.sql` — bật chặn thật (`strict_unit_write`, `strict_period_lock`) — **chỉ chạy sau khi xem nhật ký vi phạm**

## Triển khai bản sửa theo kiểm toán (12/2026)

App bản mới **cần** `sql/15`, `sql/16`, `sql/17`, `sql/19` (không còn đường lùi về cách ghi cũ). App bản cũ **không đăng nhập được** sau khi chạy `sql/16`. Vì vậy:

1. Chạy `sql/kiem_tra_hien_trang.sql` (chỉ đọc), lưu kết quả. Bật sao lưu / PITR cho project.
2. Chạy thử 15 → 16 → 17 → 19 + app mới trên project **staging**: đăng nhập từng loại tài khoản, nạp báo cáo, lưu, xoá dòng, xác nhận / huỷ phiếu, quản lý tài khoản.
3. Production, trong 1 khung giờ bảo trì: chạy 15 → 16 → 17 → 19, rồi **merge PR** (Vercel tự deploy app mới) ngay sau đó.
4. Sửa tay bệnh nhân / cấp phát chưa gắn được `unit_id` (truy vấn ở cuối `sql/15`).
5. Thêm mã `integrity` cho thẻ script SheetJS (hướng dẫn ngay trong `index.html`).
6. Sau 1–2 tuần, xem `security_violations`; nếu sạch thì chạy `sql/18`.
7. Chạy `sql/20` (không cần khung bảo trì; app cũ và mới đều dùng được).
8. Sau mỗi lần chạy SQL: chạy `sql/kiem_tra_phien_ban_ham.sql` (chỉ đọc) — mọi dòng phải là `true`.

> Từ khi chạy `sql/15`, các file `02`–`11` **tự từ chối chạy lại** (chạy lại sẽ đưa lỗi cũ trở về).
> Dựng CSDL mới từ đầu vẫn chạy được 01 → 19 theo thứ tự.

## Gỡ lỗi

Lỗi bị bỏ qua (trước đây là `catch` rỗng) được ghi vào `window.__swallowed` (200 mục gần nhất):
mở DevTools → Console → gõ `__swallowed`.

