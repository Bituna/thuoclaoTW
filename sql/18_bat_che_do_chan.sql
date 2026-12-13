-- ═══════════════════════════════════════════════════════════════════════
-- 18_bat_che_do_chan.sql — thuoclaoTW  [SEC-04]
-- Chuyển các lớp bảo vệ từ "chỉ ghi nhật ký" sang CHẶN THẬT.
-- CHỈ chạy sau khi đã xem nhật ký vi phạm (bước 1) và thấy không có thao tác nghiệp vụ hợp lệ nào
-- bị ghi nhận nhầm. Tắt lại bất kỳ lúc nào bằng lệnh ở cuối file.
-- ═══════════════════════════════════════════════════════════════════════

-- Bước 1 (chỉ ĐỌC) — chạy riêng câu này trước, xem kết quả:
--   select tbl, op, count(*), max(at) from public.security_violations
--    where at > now() - interval '30 days' group by 1, 2 order by 3 desc;
--   select * from public.app_config order by key;

-- Bước 2 — bật chặn:
insert into public.app_config(key, value) values ('strict_unit_write', 'on')  on conflict (key) do update set value = 'on';
insert into public.app_config(key, value) values ('strict_period_lock', 'on') on conflict (key) do update set value = 'on';

-- (cascade_zero_orphan là sửa số liệu tồn đầu "mồ côi" — chỉ bật sau khi đã rà danh sách theo
--  hướng dẫn cuối sql/11; KHÔNG bật ở đây.)

-- Tắt lại nếu có sự cố:
--   update public.app_config set value = 'off' where key in ('strict_unit_write', 'strict_period_lock');
