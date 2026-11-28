-- ═══════════════════════════════════════════════════════════════════════
-- 14_phan_quyen_chuc_nang.sql — thuoclaoTW
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).
-- Yêu cầu: đã chạy 09.
--
-- Cài đặt → Phân quyền chức năng lưu ở settings.key = 'permissions'.
-- Thêm khoá này vào danh sách cài đặt CHỈ ADMIN ĐƯỢC GHI (trigger trg_sec_guard
-- và settings_merge ở sql/09 đều đọc danh sách từ hàm dưới đây).
-- ═══════════════════════════════════════════════════════════════════════

create or replace function app_private._admin_setting_keys()
returns text[] language sql immutable as $$
  select array['threshold', 'regions', 'province_names', 'region_merges', 'unit_groups',
               'report_deadline', 'deadline_open', 'permissions']::text[];
$$;
grant execute on function app_private._admin_setting_keys() to anon, authenticated;

-- Kiểm tra:
--   select 'permissions' = any(app_private._admin_setting_keys());   -- true
