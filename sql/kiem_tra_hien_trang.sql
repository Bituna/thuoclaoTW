-- ═══════════════════════════════════════════════════════════════════════
-- kiem_tra_hien_trang.sql — thuoclaoTW (Đợt 0, CHỈ ĐỌC — không thay đổi gì)
-- Chạy từng khối trong Supabase → SQL Editor TRƯỚC khi chạy 15–18, lưu kết quả lại.
-- ═══════════════════════════════════════════════════════════════════════

-- 1) Bảng nào đã bật RLS
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;

-- 2) Chính sách hiện có
select tablename, policyname, permissive, roles, cmd, qual, with_check
  from pg_policies where schemaname = 'public' order by 1, 2;

-- 3) Quyền của anon / authenticated trên bảng
select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as privs
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee in ('anon', 'authenticated')
 group by 1, 2 order by 1, 2;

-- 4) Công tắc chế độ chặn
select * from public.app_config order by key;

-- 5) Nhật ký vi phạm 30 ngày
select tbl, op, count(*), max(at) from public.security_violations
 where at > now() - interval '30 days' group by 1, 2 order by 3 desc;

-- 6) Hàm trong 01 dùng gì để xác thực (cần true để sql/16 hoạt động đúng)
select proname, prosrc ~ '_auth|verify_login' as xac_thuc_qua_auth
  from pg_proc where proname in ('create_unit', 'delete_unit', 'rename_account', 'delete_account');

-- 7) Tên đơn vị bị trùng (ảnh hưởng bệnh nhân / cấp phát chưa có unit_id)
select name, count(*) from public.units group by name having count(*) > 1 order by 2 desc;
