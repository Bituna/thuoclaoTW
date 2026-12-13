-- ═══════════════════════════════════════════════════════════════════════
-- 15_bao_mat_doc_va_pham_vi.sql — thuoclaoTW  (Đợt 1 sửa theo kiểm toán 12/2026)
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).
-- Yêu cầu: đã chạy 01 → 14. NÊN chạy thử trên project staging trước.
-- Đảo ngược: sql/15_rollback.sql
--
--  1) [SEC-01] QUYỀN ĐỌC theo phiên đăng nhập (RLS SELECT):
--       reports / transfers / patients      : bắt buộc có phiên; không phải admin → chỉ đơn vị
--                                             trong nhánh của mình. Không có phiên → lỗi ERR_SESSION
--                                             (không trả mảng rỗng âm thầm).
--       cap_phat                            : chỉ đơn vị trong nhánh (không phiên → rỗng).
--       catalog, pp_docs, pp_lines,
--       pp_receipts                         : cần phiên.
--       settings                            : cần phiên, trừ vài cấu hình hiển thị (ngưỡng, miền,
--                                             tên tỉnh, hạn nộp) app đọc trước khi đăng nhập.
--       units                               : giữ đọc công khai (cây tên đơn vị, không có dữ liệu cá nhân;
--                                             màn đăng nhập cần nó).
--     Chính sách đọc là RESTRICTIVE → chỉ THU HẹP quyền, không nới quyền ghi đang có.
--     Hàm máy chủ (security definer) chạy quyền chủ sở hữu → không bị ảnh hưởng.
--  2) [BIZ-03] patients / cap_phat thêm cột unit_id (khoá thật tới units), tự điền từ tên
--     đơn vị; quyền đọc/ghi dùng unit_id. Tên trùng nhau → để trống, cần xử lý tay (xem cuối file).
--  3) [SEC-03] Ghi settings theo phạm vi: lockedPeriods (chỉ admin MỞ khoá / khoá toàn cục;
--     đơn vị chỉ tự chốt kỳ của nhánh mình), noUsagePeriods, deletedRows, unit_info
--     (chỉ khoá con thuộc nhánh mình). Áp dụng cho cả REST trực tiếp lẫn settings_merge.
-- ═══════════════════════════════════════════════════════════════════════

-- ── 0) Hàm phạm vi dùng cho chính sách ──────────────────────────────────
-- Phiên hiện tại; không có → ERR_SESSION
create or replace function app_private._sess_req()
returns public.app_sessions language plpgsql stable security definer set search_path = public as $$
declare s public.app_sessions;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION: cần đăng nhập để đọc dữ liệu'; end if;
  return s;
end $$;

-- Admin? (raise khi không có phiên)
create or replace function app_private._rls_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((app_private._sess_req()).role, '') = 'admin';
$$;
-- Admin? (không raise — không phiên = false)
create or replace function app_private._rls_admin_soft()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((app_private._app_sess()).role, '') = 'admin';
$$;
-- Có phiên? (không raise)
create or replace function app_private._rls_has_sess()
returns boolean language sql stable security definer set search_path = public as $$
  select (app_private._app_sess()).token is not null;
$$;

-- Danh sách unit_id trong nhánh của phiên (chính nó + con cháu)
create or replace function app_private._scope_ids_of(s public.app_sessions)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(u.id), '{}'::uuid[])
    from public.units u
   where s.token is not null and app_private._unit_in_scope(u.id::text, s.unit_id, s.u_path);
$$;
create or replace function app_private._rls_scope_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select app_private._scope_ids_of(app_private._sess_req());
$$;
create or replace function app_private._rls_scope_ids_soft()
returns uuid[] language sql stable security definer set search_path = public as $$
  select app_private._scope_ids_of(app_private._app_sess());
$$;
-- Tên các đơn vị trong nhánh (cho dòng cũ chưa có unit_id)
create or replace function app_private._rls_scope_names()
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u.name), '{}'::text[])
    from public.units u where u.id = any(app_private._rls_scope_ids()) and u.name is not null;
$$;
create or replace function app_private._rls_scope_names_soft()
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct u.name), '{}'::text[])
    from public.units u where u.id = any(app_private._rls_scope_ids_soft()) and u.name is not null;
$$;

do $$
declare f text;
begin
  foreach f in array array['_sess_req()', '_rls_admin()', '_rls_admin_soft()', '_rls_has_sess()',
                           '_scope_ids_of(public.app_sessions)', '_rls_scope_ids()', '_rls_scope_ids_soft()',
                           '_rls_scope_names()', '_rls_scope_names_soft()'] loop
    execute format('revoke all on function app_private.%s from public', f);
    execute format('grant execute on function app_private.%s to anon, authenticated', f);
  end loop;
end $$;

-- ── 1) [BIZ-03] unit_id cho patients / cap_phat ─────────────────────────
alter table public.patients add column if not exists unit_id uuid;
alter table public.cap_phat add column if not exists unit_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'patients_unit_id_fkey' and conrelid = 'public.patients'::regclass) then
    alter table public.patients add constraint patients_unit_id_fkey foreign key (unit_id) references public.units(id) on delete set null;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cap_phat_unit_id_fkey' and conrelid = 'public.cap_phat'::regclass) then
    alter table public.cap_phat add constraint cap_phat_unit_id_fkey foreign key (unit_id) references public.units(id) on delete set null;
  end if;
end $$;
create index if not exists ix_patients_unit_id on public.patients(unit_id);
create index if not exists ix_cap_phat_unit_id on public.cap_phat(unit_id);

-- Điền unit_id từ tên CHỈ khi tên là duy nhất trong cây đơn vị
update public.patients p set unit_id = u.id
  from public.units u
 where p.unit_id is null and u.name = p.unit
   and (select count(*) from public.units u2 where u2.name = p.unit) = 1;
update public.cap_phat c set unit_id = u.id
  from public.units u
 where c.unit_id is null and u.name = c.unit
   and (select count(*) from public.units u2 where u2.name = c.unit) = 1;

-- Tự điền unit_id khi app (bản cũ) chỉ gửi tên; tên trùng → chọn đơn vị duy nhất thuộc nhánh phiên
create or replace function public.trg_fill_unit_id()
returns trigger language plpgsql security definer set search_path = public as $$
declare s public.app_sessions; v uuid; n int;
begin
  if NEW.unit_id is not null and (TG_OP = 'INSERT' or NEW.unit_id is distinct from OLD.unit_id) then
    -- app gửi unit_id: đồng bộ lại tên cho dòng cũ đọc theo tên
    select u.name into NEW.unit from public.units u where u.id = NEW.unit_id and u.name is not null;
    return NEW;
  end if;
  if NEW.unit is null then return NEW; end if;
  if TG_OP = 'UPDATE' and NEW.unit is not distinct from OLD.unit and NEW.unit_id is not null then return NEW; end if;
  select count(*), min(u.id::text)::uuid into n, v from public.units u where u.name = NEW.unit;
  if n = 1 then NEW.unit_id := v; return NEW; end if;
  if n > 1 then
    s := app_private._app_sess();
    if s.token is not null then
      select count(*), min(u.id::text)::uuid into n, v from public.units u
       where u.name = NEW.unit and app_private._unit_in_scope(u.id::text, s.unit_id, s.u_path);
      if n = 1 then NEW.unit_id := v; return NEW; end if;
    end if;
  end if;
  NEW.unit_id := null;
  return NEW;
end $$;

drop trigger if exists trg_0_fill_unit_id on public.patients;
create trigger trg_0_fill_unit_id before insert or update on public.patients
  for each row execute function public.trg_fill_unit_id();
drop trigger if exists trg_0_fill_unit_id on public.cap_phat;
create trigger trg_0_fill_unit_id before insert or update on public.cap_phat
  for each row execute function public.trg_fill_unit_id();

-- ── 2) [SEC-03] Kiểm tra ghi settings theo phạm vi ──────────────────────
-- Hậu tố khoá con (unit_id / tên đơn vị / 'bvph') có thuộc nhánh phiên không
create or replace function app_private._suffix_in_scope(s public.app_sessions, p_suffix text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when p_suffix is null or p_suffix = '' then false
    when p_suffix = 'bvph' then coalesce(s.role, '') = 'bvph'
    when p_suffix ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then app_private._unit_in_scope(p_suffix, s.unit_id, s.u_path)
    else exists (select 1 from public.units u
                  where u.name = p_suffix and app_private._unit_in_scope(u.id::text, s.unit_id, s.u_path))
  end;
$$;

-- Kiểm tra 1 lần ghi vào settings[p_key]: p_old → p_new (jsonb object). Raise nếu vượt quyền.
create or replace function app_private._settings_write_check(s public.app_sessions, p_key text, p_old jsonb, p_new jsonb)
returns void language plpgsql stable security definer set search_path = public as $$
declare k text; m text[]; v_old jsonb; v_new jsonb; part text;
begin
  if coalesce(s.role, '') = 'admin' then return; end if;
  if p_key = 'ACCOUNTS' then raise exception 'ERR_FORBIDDEN: không được ghi danh sách tài khoản qua settings'; end if;
  if p_key = any(app_private._admin_setting_keys()) then
    raise exception 'ERR_FORBIDDEN: chỉ quản trị viên được thay đổi cài đặt "%"', p_key;
  end if;
  if p_key not in ('lockedPeriods', 'noUsagePeriods', 'deletedRows', 'unit_info') then return; end if;

  p_old := case when jsonb_typeof(p_old) = 'object' then p_old else '{}'::jsonb end;
  p_new := case when jsonb_typeof(p_new) = 'object' then p_new else '{}'::jsonb end;

  for k in select x from jsonb_object_keys(p_old) x union select x from jsonb_object_keys(p_new) x loop
    v_old := p_old -> k; v_new := p_new -> k;
    continue when v_old is not distinct from v_new;

    if p_key in ('lockedPeriods', 'noUsagePeriods') then
      m := regexp_match(k, '^(\d{4}-(?:\d{2}|Q[1-4]))_(.+)$');
      if m is null then
        raise exception 'ERR_FORBIDDEN: chỉ quản trị viên được khoá / mở kỳ toàn cục (%)', k;
      end if;
      if not app_private._suffix_in_scope(s, m[2]) then
        raise exception 'ERR_FORBIDDEN_UNIT: không có quyền khoá / mở kỳ của đơn vị khác (%)', k;
      end if;
      if p_key = 'lockedPeriods' then
        if v_new is null or v_new in ('false'::jsonb, 'null'::jsonb, '""'::jsonb, '0'::jsonb) then
          raise exception 'ERR_FORBIDDEN: chỉ quản trị viên được mở khoá kỳ đã chốt (%)', k;
        end if;
        if v_new not in ('true'::jsonb, '"auto"'::jsonb) then
          raise exception 'ERR_FORBIDDEN: giá trị khoá kỳ không hợp lệ (%)', k;
        end if;
      end if;
    elsif p_key = 'deletedRows' then
      part := split_part(k, '||', 2);
      if not app_private._suffix_in_scope(s, part) then
        raise exception 'ERR_FORBIDDEN_UNIT: không có quyền xoá dòng của đơn vị khác (%)', part;
      end if;
    elsif p_key = 'unit_info' then
      if not app_private._suffix_in_scope(s, k) then
        raise exception 'ERR_FORBIDDEN_UNIT: không có quyền sửa thông tin đơn vị khác';
      end if;
    end if;
  end loop;
end $$;
revoke all on function app_private._settings_write_check(public.app_sessions, text, jsonb, jsonb) from public;
-- trg_sec_guard chạy quyền người gọi (anon) nên cần quyền gọi; hàm chỉ kiểm tra và báo lỗi, không ghi gì
grant execute on function app_private._settings_write_check(public.app_sessions, text, jsonb, jsonb) to anon, authenticated;
revoke all on function app_private._suffix_in_scope(public.app_sessions, text) from public, anon, authenticated;

-- settings_merge (bản 09 + kiểm tra phạm vi)
create or replace function public.settings_merge(p_key text, p_set jsonb, p_del text[])
returns void language plpgsql security definer set search_path = public as $$
declare s public.app_sessions; v_old jsonb; v_new jsonb;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION: cần đăng nhập để ghi cài đặt'; end if;
  select st.value::jsonb into v_old from public.settings st where st.key = p_key for update;
  v_new := (coalesce(v_old, '{}'::jsonb) - coalesce(p_del, '{}'::text[])) || coalesce(p_set, '{}'::jsonb);
  perform app_private._settings_write_check(s, p_key, v_old, v_new);
  insert into public.settings(key, value) values (p_key, coalesce(p_set, '{}'::jsonb))
  on conflict (key) do update
    set value = (coalesce(public.settings.value, '{}'::jsonb) - coalesce(p_del, '{}'::text[]))
                || coalesce(p_set, '{}'::jsonb);
end $$;
grant execute on function public.settings_merge(text, jsonb, text[]) to anon, authenticated;

-- ── 3) trg_sec_guard — BẢN CHUẨN (thay 02/04/09) ───────────────────────
--   Khác bản 09: patients/cap_phat xét theo unit_id (nếu có); settings dùng _settings_write_check.
create or replace function public.trg_sec_guard()
returns trigger language plpgsql set search_path = public
as $$
declare s public.app_sessions; v_strict boolean; tgt text; src text; k text;
        is_admin boolean; has_scope boolean; v_ok boolean;
begin
  if current_user not in ('anon', 'authenticated') then
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;

  s := app_private._app_sess();
  if s.token is null then
    raise exception 'ERR_SESSION: cần đăng nhập để ghi dữ liệu (%)', TG_TABLE_NAME;
  end if;

  is_admin  := coalesce(s.role, '') = 'admin';
  has_scope := s.unit_id is not null or coalesce(s.u_path, '') <> '';

  if TG_TABLE_NAME = 'settings' then
    if TG_OP = 'DELETE' then
      if not is_admin then raise exception 'ERR_FORBIDDEN: chỉ quản trị viên được xoá cài đặt "%"', OLD.key; end if;
    elsif TG_OP = 'UPDATE' and NEW.key is distinct from OLD.key then
      if not is_admin then raise exception 'ERR_FORBIDDEN: không đổi được tên khoá cài đặt'; end if;
    else
      perform app_private._settings_write_check(s, NEW.key::text,
        case when TG_OP = 'UPDATE' then OLD.value::jsonb else null end, NEW.value::jsonb);
    end if;
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;

  if is_admin then
    return case when TG_OP = 'DELETE' then OLD else NEW end;
  end if;

  v_strict := app_private._strict_on();

  if TG_TABLE_NAME = 'units' then
    raise exception 'ERR_FORBIDDEN: chỉ admin được sửa cây đơn vị';
  end if;

  if TG_TABLE_NAME = 'reports' then
    if TG_OP in ('INSERT', 'UPDATE') then
      tgt := NEW.unit_id::text;
      if not app_private._unit_in_scope(tgt, s.unit_id, s.u_path) then
        perform app_private._log_violation(s, TG_TABLE_NAME, TG_OP, tgt, NEW.drug || ' | ' || NEW.lot || ' | ' || NEW.period);
        if v_strict then raise exception 'ERR_FORBIDDEN_UNIT: không có quyền ghi đơn vị này'; end if;
      end if;
    end if;
    if TG_OP in ('UPDATE', 'DELETE') then
      src := OLD.unit_id::text;
      if not app_private._unit_in_scope(src, s.unit_id, s.u_path) then
        perform app_private._log_violation(s, TG_TABLE_NAME, TG_OP, src, OLD.drug || ' | ' || OLD.lot || ' | ' || OLD.period);
        if v_strict then raise exception 'ERR_FORBIDDEN_UNIT: không có quyền ghi đơn vị này'; end if;
      end if;
    end if;
  end if;

  if TG_TABLE_NAME in ('patients', 'cap_phat') then
    if TG_OP in ('UPDATE', 'DELETE') then
      src := coalesce(OLD.unit_id::text, OLD.unit::text);
      v_ok := case when OLD.unit_id is not null then app_private._unit_in_scope(OLD.unit_id::text, s.unit_id, s.u_path)
                   else app_private._unit_name_in_scope(OLD.unit::text, s.unit_id, s.u_path) end;
      if not v_ok then
        perform app_private._log_violation(s, TG_TABLE_NAME, TG_OP, src,
          case when TG_TABLE_NAME = 'patients' then 'patient ' || coalesce(OLD.id::text, '') else 'cap_phat ' || coalesce(OLD.id::text, '') end);
        if (TG_OP = 'DELETE' and has_scope) or v_strict then
          raise exception 'ERR_FORBIDDEN_UNIT: không có quyền % dữ liệu của đơn vị này', lower(TG_OP);
        end if;
      end if;
    end if;
    if TG_OP in ('INSERT', 'UPDATE') then
      tgt := coalesce(NEW.unit_id::text, NEW.unit::text);
      v_ok := case when NEW.unit_id is not null then app_private._unit_in_scope(NEW.unit_id::text, s.unit_id, s.u_path)
                   else app_private._unit_name_in_scope(NEW.unit::text, s.unit_id, s.u_path) end;
      if not v_ok then
        perform app_private._log_violation(s, TG_TABLE_NAME, TG_OP, tgt,
          case when TG_TABLE_NAME = 'patients' then 'patient ' || coalesce(NEW.id::text, '') else 'cap_phat ' || coalesce(NEW.id::text, '') end);
        if v_strict then raise exception 'ERR_FORBIDDEN_UNIT: không có quyền ghi dữ liệu của đơn vị này'; end if;
      end if;
    end if;
  end if;

  if TG_TABLE_NAME = 'catalog' and TG_OP = 'DELETE' then
    perform app_private._log_violation(s, TG_TABLE_NAME, TG_OP, null, OLD.drug || ' | ' || OLD.lot);
    if v_strict then raise exception 'ERR_FORBIDDEN: chỉ admin được xoá danh mục thuốc'; end if;
  end if;

  return case when TG_OP = 'DELETE' then OLD else NEW end;
end $$;

do $$
declare t text;
begin
  foreach t in array array['reports', 'transfers', 'patients', 'cap_phat', 'catalog', 'settings', 'units'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_a_sec_guard on public.%I', t);
      execute format('create trigger trg_a_sec_guard before insert or update or delete on public.%I
                      for each row execute function public.trg_sec_guard()', t);
    end if;
  end loop;
end $$;

-- ── 4) [SEC-01] RLS đọc ─────────────────────────────────────────────────
-- Bật RLS. Nếu bảng chưa có chính sách cho phép nào → thêm chính sách nền "cho phép" để
-- quyền GHI giữ nguyên như trước (quyền ghi thật do trigger trg_sec_guard / trg_pp_guard quyết).
-- Nếu đã có chính sách cho phép → KHÔNG thêm gì (không nới quyền đang có).
do $$
declare t text; has_perm boolean; has_perm_sel boolean;
begin
  foreach t in array array['reports', 'transfers', 'patients', 'cap_phat', 'catalog', 'settings',
                           'units', 'pp_docs', 'pp_lines', 'pp_receipts'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('alter table public.%I enable row level security', t);
    select exists(select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t
                    and p.permissive = 'PERMISSIVE' and p.policyname <> 'app_base_all'),
           exists(select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = t
                    and p.permissive = 'PERMISSIVE' and p.cmd in ('SELECT', 'ALL') and p.policyname <> 'app_base_select')
      into has_perm, has_perm_sel;
    if not has_perm then
      execute format('drop policy if exists app_base_all on public.%I', t);
      execute format('create policy app_base_all on public.%I as permissive for all to anon, authenticated using (true) with check (true)', t);
    elsif not has_perm_sel then
      execute format('drop policy if exists app_base_select on public.%I', t);
      execute format('create policy app_base_select on public.%I as permissive for select to anon, authenticated using (true)', t);
    end if;
    execute format('drop policy if exists app_read_scope on public.%I', t);
  end loop;
end $$;

-- Chính sách đọc (RESTRICTIVE: AND với mọi chính sách cho phép khác)
create policy app_read_scope on public.reports as restrictive for select to anon, authenticated
  using ( (select app_private._rls_admin()) or unit_id = any ((select app_private._rls_scope_ids())::uuid[]) );

create policy app_read_scope on public.transfers as restrictive for select to anon, authenticated
  using ( (select app_private._rls_admin())
          or from_unit_id = any ((select app_private._rls_scope_ids())::uuid[])
          or to_unit_id   = any ((select app_private._rls_scope_ids())::uuid[])
          or (from_unit_id is null and to_unit_id is null and notif_for = any ((select app_private._rls_scope_names())::text[])) );

create policy app_read_scope on public.patients as restrictive for select to anon, authenticated
  using ( (select app_private._rls_admin())
          or unit_id = any ((select app_private._rls_scope_ids())::uuid[])
          or (unit_id is null and unit = any ((select app_private._rls_scope_names())::text[])) );

create policy app_read_scope on public.cap_phat as restrictive for select to anon, authenticated
  using ( (select app_private._rls_admin_soft())
          or unit_id = any ((select app_private._rls_scope_ids_soft())::uuid[])
          or (unit_id is null and unit = any ((select app_private._rls_scope_names_soft())::text[])) );

create policy app_read_scope on public.catalog     as restrictive for select to anon, authenticated
  using ( (select app_private._rls_has_sess()) );
create policy app_read_scope on public.pp_docs     as restrictive for select to anon, authenticated
  using ( (select app_private._rls_has_sess()) );
create policy app_read_scope on public.pp_lines    as restrictive for select to anon, authenticated
  using ( (select app_private._rls_has_sess()) );
create policy app_read_scope on public.pp_receipts as restrictive for select to anon, authenticated
  using ( (select app_private._rls_has_sess()) );

create policy app_read_scope on public.settings as restrictive for select to anon, authenticated
  using ( key in ('threshold', 'regions', 'province_names', 'region_merges', 'unit_groups',
                  'report_deadline', 'deadline_open')
          or ((select app_private._rls_has_sess()) and (key <> 'ACCOUNTS' or (select app_private._rls_admin_soft()))) );

-- units: đọc công khai (không thêm chính sách hạn chế)

-- Đánh dấu CSDL đã nhận bản sửa kiểm toán → các file 02–11 tự từ chối chạy lại (ARC-04)
insert into public.app_config(key, value) values ('audit_fix_v1', 'on') on conflict (key) do nothing;

notify pgrst, 'reload schema';

-- ═══════════════════════════════════════════════════════════════════════
-- KIỂM TRA SAU KHI CHẠY (chỉ ĐỌC):
--   1) Chính sách đã có:
--      select tablename, policyname, permissive, cmd from pg_policies where schemaname='public' order by 1,2;
--   2) Bệnh nhân / cấp phát chưa gắn được unit_id (tên đơn vị trùng hoặc không khớp) → sửa tay:
--      select id, unit from public.patients where unit_id is null;
--      select id, unit, bc_month from public.cap_phat where unit_id is null;
--      -- ví dụ: update public.patients set unit_id = '<uuid đúng>' where id = '<id>';
--   3) Gọi thử từ trình duyệt KHÔNG đăng nhập:
--      GET /rest/v1/patients?select=id  → phải báo ERR_SESSION
--      GET /rest/v1/catalog?select=id   → phải trả []
-- ═══════════════════════════════════════════════════════════════════════
