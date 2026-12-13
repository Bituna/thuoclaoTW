-- ═══════════════════════════════════════════════════════════════════════
-- 17_toan_ven_so_lieu.sql — thuoclaoTW  (Đợt 3 sửa theo kiểm toán 12/2026)
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).
-- Yêu cầu: đã chạy 01 → 16. App bản mới KHÔNG còn đường lùi về cách ghi cũ, nên cần đủ 06, 11, 17.
--
--  1) [BIZ-02] _rep_add KHÔNG còn kẹp về 0: trừ quá số đang có → ERR_MISMATCH (báo số cụ thể)
--     thay vì âm thầm làm mất chênh lệch. Áp dụng cho từ chối / huỷ / đổi ngày phiếu.
--  2) [BIZ-01] report_add_tinh: chặn kỳ đã chốt (trừ admin), chặn delta = 0, trừ quá → ERR_MISMATCH.
--  3) [BIZ-04] Bệnh nhân: XOÁ MỀM (deleted_at / deleted_by). Lệnh DELETE từ trình duyệt chỉ đánh dấu;
--     dòng đã xoá không còn hiện khi đọc. Khôi phục: xem cuối file.
--  4) [BIZ-11] report_row_delete: xoá 1 dòng báo cáo TRỌN 1 GIAO DỊCH trên máy chủ — kiểm tra phạm vi,
--     kỳ đã chốt, phiếu điều chuyển còn hiệu lực; có lỗi thì không xoá gì.
--  5) [BIZ-12] Trường định danh (thuốc, lô, hạn, tên đơn vị) không được chứa < > " ' ` — từ nay app
--     không đổi các ký tự này khi đọc về nữa (đổi làm lệch khoá → sinh dòng trùng). Ràng buộc NOT VALID:
--     chỉ áp cho dữ liệu ghi MỚI; dữ liệu cũ vi phạm (nếu có) liệt kê ở cuối file để sửa tay.
-- ═══════════════════════════════════════════════════════════════════════

-- ── 1) _rep_add không kẹp 0 ──────────────────────────────────────────────
create or replace function app_private._rep_add(
  p_unit text, p_period text, p_drug text, p_lot text, p_exp text,
  p_col text, p_delta numeric, p_create boolean)
returns numeric
language plpgsql security definer set search_path = public
as $$
declare
  v_pl text := case when p_period ~ '^\d{4}-Q[1-4]$' then 'h1' else 'h2' end;
  v_pt text := case when p_period ~ '^\d{4}-Q[1-4]$' then 'quarter' else 'month' end;
  v_new numeric; v_cur numeric;
begin
  if p_col not in ('tinh', 'ntk', 'dc', 'dc2', 'dc3') then raise exception 'ERR_BAD_COL %', p_col; end if;
  if p_unit is null or p_period is null then return null; end if;

  execute format(
    'select coalesce(%1$I, 0) from public.reports
      where unit_id::text = $1 and period = $2 and coalesce(phan_loai, ''h2'') = $3
        and drug = $4 and lot = $5 and coalesce(exp, '''') = $6
      for update', p_col)
    into v_cur
    using p_unit, p_period, v_pl, p_drug, p_lot, coalesce(p_exp, '');

  if v_cur is not null and v_cur + p_delta < 0 then
    raise exception 'ERR_MISMATCH: kỳ % lô % (%) cột % chỉ còn %, không trừ được % — số liệu và phiếu đang lệch, cần đối chiếu trước',
      p_period, p_lot, p_drug, p_col, v_cur, -p_delta;
  end if;

  execute format(
    'update public.reports set %1$I = coalesce(%1$I, 0) + $1
      where unit_id::text = $2 and period = $3 and coalesce(phan_loai, ''h2'') = $4
        and drug = $5 and lot = $6 and coalesce(exp, '''') = $7
      returning %1$I', p_col)
    into v_new
    using p_delta, p_unit, p_period, v_pl, p_drug, p_lot, coalesce(p_exp, '');

  if v_new is null and p_delta < 0 then
    raise exception 'ERR_MISMATCH: kỳ % lô % (%) không có dòng số liệu để trừ %', p_period, p_lot, p_drug, -p_delta;
  end if;

  if v_new is null and p_create and p_delta > 0 then
    insert into public.reports(unit_id, period, phan_loai, period_type, drug, lot, exp,
                               open, tinh, ntk, dc, n4, sd, dc2, dc3, hh, locked)
    values (p_unit::uuid, p_period, v_pl, v_pt, p_drug, p_lot, coalesce(p_exp, ''),
            0, 0, 0, 0, 0, 0, 0, 0, 0, false);
    execute format(
      'update public.reports set %1$I = $1
        where unit_id::text = $2 and period = $3 and coalesce(phan_loai, ''h2'') = $4
          and drug = $5 and lot = $6 and coalesce(exp, '''') = $7
        returning %1$I', p_col)
      into v_new
      using p_delta, p_unit, p_period, v_pl, p_drug, p_lot, coalesce(p_exp, '');
  end if;
  return v_new;
end $$;
revoke all on function app_private._rep_add(text, text, text, text, text, text, numeric, boolean) from public, anon, authenticated;

-- ── 2) report_add_tinh ──────────────────────────────────────────────────
create or replace function public.report_add_tinh(p_unit uuid, p_period text, p_drug text, p_lot text, p_exp text, p_delta numeric)
returns numeric language plpgsql security definer set search_path = public as $$
declare s public.app_sessions;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  if not app_private._tx_can(s, p_unit::text) then raise exception 'ERR_FORBIDDEN_UNIT'; end if;
  if p_delta is null or p_delta = 0 then raise exception 'ERR_BAD_QTY: số lượng phải khác 0'; end if;
  if coalesce(s.role, '') <> 'admin' and app_private._period_locked(p_period, p_unit::text) then
    raise exception 'ERR_LOCKED: kỳ % của đơn vị nhận đã chốt — nhờ quản trị viên mở kỳ', p_period;
  end if;
  return coalesce(app_private._rep_add(p_unit::text, p_period, p_drug, p_lot, p_exp, 'tinh', p_delta, true), 0);
end $$;
grant execute on function public.report_add_tinh(uuid, text, text, text, text, numeric) to anon, authenticated;

-- ── 3) Xoá mềm bệnh nhân ────────────────────────────────────────────────
alter table public.patients add column if not exists deleted_at timestamptz;
alter table public.patients add column if not exists deleted_by text;
create index if not exists ix_patients_alive on public.patients(unit_id) where deleted_at is null;

-- DELETE từ trình duyệt → đánh dấu đã xoá (trigger chạy SAU trg_a_sec_guard nên quyền đã được kiểm tra).
-- Việc đánh dấu chạy trong hàm quyền chủ sở hữu (dòng đã xoá không còn qua được chính sách đọc),
-- hàm đó tự kiểm tra lại phiên + phạm vi nên gọi trực tiếp cũng không vượt quyền.
create or replace function app_private._patient_soft_delete(p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare s public.app_sessions; p public.patients;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  select * into p from public.patients where id = p_id;
  if not found then return; end if;
  if coalesce(s.role, '') <> 'admin' and not (
       case when p.unit_id is not null then app_private._unit_in_scope(p.unit_id::text, s.unit_id, s.u_path)
            else app_private._unit_name_in_scope(p.unit, s.unit_id, s.u_path) end) then
    raise exception 'ERR_FORBIDDEN_UNIT: không có quyền xoá bệnh nhân của đơn vị này';
  end if;
  update public.patients set deleted_at = now(), deleted_by = s.user_id where id = p_id and deleted_at is null;
end $$;
revoke all on function app_private._patient_soft_delete(text) from public;
grant execute on function app_private._patient_soft_delete(text) to anon, authenticated;

-- KHÔNG security definer: current_user = vai trò thật của request (anon/authenticated = trình duyệt)
create or replace function public.trg_patients_soft_delete()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return OLD; end if;   -- SQL Editor / hàm máy chủ: xoá thật
  perform app_private._patient_soft_delete(OLD.id::text);
  return null;   -- huỷ lệnh xoá thật
end $$;
drop trigger if exists trg_z_soft_delete on public.patients;
create trigger trg_z_soft_delete before delete on public.patients
  for each row execute function public.trg_patients_soft_delete();

drop policy if exists app_not_deleted on public.patients;
create policy app_not_deleted on public.patients as restrictive for select to anon, authenticated
  using ( deleted_at is null );

-- ── 4) Xoá 1 dòng báo cáo trọn giao dịch ────────────────────────────────
create or replace function app_private._per_in(p_per text, p_target text)
returns boolean language sql immutable as $$
  select p_per = p_target
      or (p_target ~ '^\d{4}-Q[1-4]$' and p_per ~ '^\d{4}-\d{2}$'
          and left(p_per, 4) || '-Q' || ((substr(p_per, 6, 2)::int + 2) / 3)::text = p_target);
$$;

create or replace function public.report_row_delete(p_unit uuid, p_period text, p_phan_loai text,
  p_drug text, p_lot text, p_exp text)
returns json language plpgsql security definer set search_path = public as $$
declare s public.app_sessions; n int; v_tx int;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  if coalesce(s.role, '') <> 'admin' and coalesce(s.unit_id, '') <> p_unit::text then
    raise exception 'ERR_FORBIDDEN_UNIT: chỉ xoá được dòng của chính đơn vị mình';
  end if;
  if coalesce(s.role, '') <> 'admin' and app_private._period_locked(p_period, p_unit::text) then
    raise exception 'ERR_LOCKED: kỳ % đã chốt — nhờ quản trị viên mở kỳ', p_period;
  end if;

  select count(*) into v_tx from public.transfers t
   where t.drug = p_drug and t.lot = p_lot and coalesce(t.exp, '') = coalesce(p_exp, '')
     and t.status in ('pending', 'confirmed')
     and (t.from_unit_id = p_unit or t.to_unit_id = p_unit)
     and (app_private._per_in(t.period, p_period)
          or (t.receive_date is not null
              and app_private._per_in(app_private._period_of(t.receive_date::date, t.period), p_period)));
  if v_tx > 0 then
    raise exception 'ERR_HAS_TRANSFER: lô này còn % phiếu điều chuyển (chờ nhận / đã nhận) trong kỳ — huỷ phiếu trước rồi xoá dòng', v_tx;
  end if;

  delete from public.reports r
   where r.unit_id = p_unit and r.period = p_period
     and (p_phan_loai is null or p_phan_loai = '' or coalesce(r.phan_loai, 'h2') = p_phan_loai)
     and r.drug = p_drug and r.lot = p_lot and coalesce(r.exp, '') = coalesce(p_exp, '');
  get diagnostics n = row_count;
  return json_build_object('result', 'ok', 'deleted', n);
end $$;
revoke all on function public.report_row_delete(uuid, text, text, text, text, text) from public;
grant execute on function public.report_row_delete(uuid, text, text, text, text, text) to anon, authenticated;

-- ── 5) Ký tự an toàn cho trường định danh ───────────────────────────────
do $$
declare r record;
begin
  for r in select * from (values
      ('reports',  'reports_ident_chars_chk',  'drug !~ ''[<>"''''`]'' and lot !~ ''[<>"''''`]'' and coalesce(exp, '''') !~ ''[<>"''''`]'''),
      ('catalog',  'catalog_ident_chars_chk',  'drug !~ ''[<>"''''`]'' and lot !~ ''[<>"''''`]'' and coalesce(exp, '''') !~ ''[<>"''''`]'''),
      ('cap_phat', 'cap_phat_ident_chars_chk', 'drug !~ ''[<>"''''`]'' and lot !~ ''[<>"''''`]'' and coalesce(exp, '''') !~ ''[<>"''''`]'''),
      ('units',    'units_name_chars_chk',     'coalesce(name, '''') !~ ''[<>"''''`]''')
    ) as t(tbl, con, expr)
  loop
    continue when to_regclass('public.' || r.tbl) is null;
    if not exists (select 1 from pg_constraint where conname = r.con and conrelid = ('public.' || r.tbl)::regclass) then
      execute format('alter table public.%I add constraint %I check (%s) not valid', r.tbl, r.con, r.expr);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ═══════════════════════════════════════════════════════════════════════
-- KIỂM TRA / VẬN HÀNH:
--   Bệnh nhân đã xoá mềm gần đây:
--     select id, unit, deleted_at, deleted_by from public.patients where deleted_at is not null order by deleted_at desc;
--   Khôi phục 1 bệnh nhân:   update public.patients set deleted_at = null, deleted_by = null where id = '<id>';
--   Khôi phục cả lượt xoá:   update public.patients set deleted_at = null, deleted_by = null
--                             where deleted_by = '<user>' and deleted_at > now() - interval '1 hour';
--   Xoá hẳn sau thời hạn lưu (chạy ở SQL Editor):
--     delete from public.patients where deleted_at < now() - interval '1 year';
--   Dữ liệu CŨ có ký tự < > " ' ` trong thuốc / lô / hạn / tên đơn vị (cần sửa tay rồi chạy VALIDATE):
--     select 'reports' t, id::text, drug, lot, exp from public.reports where drug ~ '[<>"''`]' or lot ~ '[<>"''`]' or exp ~ '[<>"''`]'
--     union all select 'catalog', id::text, drug, lot, exp from public.catalog where drug ~ '[<>"''`]' or lot ~ '[<>"''`]' or exp ~ '[<>"''`]'
--     union all select 'units', id::text, name, '', '' from public.units where name ~ '[<>"''`]';
--     -- sau khi sửa: alter table public.reports validate constraint reports_ident_chars_chk; (tương tự các bảng khác)
-- ═══════════════════════════════════════════════════════════════════════
