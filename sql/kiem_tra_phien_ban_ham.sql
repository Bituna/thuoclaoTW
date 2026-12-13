-- ═══════════════════════════════════════════════════════════════════════
-- kiem_tra_phien_ban_ham.sql — thuoclaoTW (CHỈ ĐỌC)  [ARC-04]
-- Nhiều hàm được định nghĩa lại qua nhiều file (02 → 20); bản chạy SAU CÙNG là bản đang dùng.
-- Câu dưới xác nhận CSDL đang chạy đúng bản mới nhất của từng hàm. Mọi dòng phải là true.
-- Dòng nào false → có file cũ đã bị chạy lại sau bản mới: chạy lại file ghi ở cột "file_moi_nhat".
-- ═══════════════════════════════════════════════════════════════════════
with ky_vong(ham, file_moi_nhat, dau_hieu) as (values
  ('trg_sec_guard',          'sql/15', '_settings_write_check'),
  ('settings_merge',         'sql/15', '_settings_write_check'),
  ('trg_fill_unit_id',       'sql/15', '_unit_in_scope'),
  ('_app_sess',              'sql/16', '_tok_hash'),
  ('create_session',         'sql/16', 'app_login'),
  ('app_login',              'sql/16', 'login_failures'),
  ('verify_login',           'sql/16', '_app_sess'),
  ('_auth',                  'sql/16', 'verify_login'),
  ('change_password',        'sql/16', 'app_sessions'),
  ('upsert_account',         'sql/16', 'app_sessions'),
  ('move_units_region',      'sql/16', 'private._auth'),
  ('_rep_add',               'sql/17', 'ERR_MISMATCH'),
  ('report_add_tinh',        'sql/17', 'ERR_LOCKED'),
  ('report_row_delete',      'sql/17', 'ERR_HAS_TRANSFER'),
  ('trg_patients_soft_delete','sql/17', '_patient_soft_delete'),
  ('cascade_opening_stock',  'sql/19', 'n.edited_at'),
  ('transfer_confirm',       'sql/20', '_period_locked'),
  ('transfer_reject',        'sql/20', '_hub_tcl_add'),
  ('transfer_cancel',        'sql/20', '_hub_tcl_add'),
  ('transfer_move_date',     'sql/20', '_hub_tcl_add'),
  ('trg_reports_edit_lock',  'sql/11', 'NEW.open')
)
select k.ham, k.file_moi_nhat,
       coalesce(bool_or(p.prosrc like '%' || k.dau_hieu || '%'), false) as dung_ban_moi
  from ky_vong k
  left join pg_proc p on p.proname = k.ham
 group by k.ham, k.file_moi_nhat
 order by dung_ban_moi, k.file_moi_nhat, k.ham;

-- Chỉ mục / ràng buộc của bản sửa
select 'ix_reports_period_edited' as doi_tuong, to_regclass('public.ix_reports_period_edited') is not null as co
union all select 'patients.unit_id', exists(select 1 from information_schema.columns where table_name='patients' and column_name='unit_id')
union all select 'patients.deleted_at', exists(select 1 from information_schema.columns where table_name='patients' and column_name='deleted_at')
union all select 'reports_ident_chars_chk', exists(select 1 from pg_constraint where conname='reports_ident_chars_chk')
union all select 'audit_fix_v1', exists(select 1 from public.app_config where key='audit_fix_v1')
union all select 'transfer_fix_v1 (sql/20)', exists(select 1 from public.app_config where key='transfer_fix_v1');
