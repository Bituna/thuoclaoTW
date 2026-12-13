-- ═══════════════════════════════════════════════════════════════════════
-- 20_dieu_chuyen_ngang_lien_cap.sql — thuoclaoTW
-- Chạy SAU sql/15 → 19. Chạy lại nhiều lần vẫn an toàn (chỉ thay hàm).
--
-- Kiểm tra công thức điều chuyển (12/2026) phát hiện 2 lỗi phía máy chủ:
--
-- (1) LIÊN CẤP — phiếu "Xuất Tổ CL" (dc3_to_tinh, kho → đơn vị trực thuộc) bị TỪ CHỐI / HUỶ /
--     ĐỔI NGÀY CHUYỂN: máy chủ trừ "Tỉnh cấp" (tinh) của đơn vị nhận nhưng KHÔNG trừ "Xuất TCL"
--     (dc2) của kho. Xuất TCL của kho chỉ được tính lại khi chính tài khoản kho mở lại kỳ đó.
--     Trong lúc chờ (hoặc mãi mãi nếu kỳ của kho đã chốt), số thuốc của phiếu biến mất khỏi hệ
--     thống: kho vẫn ghi đã xuất, đơn vị không còn ghi đã nhận.
--     Ví dụ thử: kho 1000 + đơn vị 100 → xuất 40 → tổng 1300 (đúng) → đơn vị từ chối → tổng 1260.
--     Sửa: cùng giao dịch, trả lại dc2 của kho (kho_tq / kho_mien giữ cách cũ như app).
--
-- (2) NGANG CẤP — XÁC NHẬN phiếu (dc2_to_dc, dc3_province) không kiểm tra kỳ ĐÃ CHỐT của bên
--     nhận: đơn vị nhận chọn ngày nhận rơi vào kỳ đã chốt vẫn được cộng "Nhập ĐC" / "Nhập tỉnh
--     khác" vào kỳ đó (từ chối và huỷ thì đã chặn từ sql/11). Sửa: tài khoản không phải quản trị
--     bị chặn với ERR_LOCKED, giống từ chối/huỷ.
--
-- Công thức giữ nguyên:
--   dc2_to_dc    bên gửi dc2 (kỳ ngày chuyển) · bên nhận dc khi xác nhận (kỳ ngày nhận)
--   dc3_province bên gửi dc3 (kỳ ngày chuyển) · bên nhận ntk khi xác nhận (kỳ ngày nhận);
--                nơi nhận ngoài hệ thống: chỉ có dc3 bên gửi
--   dc3_to_tinh  bên nhận tinh NGAY khi xuất (kỳ ngày chuyển) · kho dc2 = Σ tinh đơn vị trực thuộc
-- ═══════════════════════════════════════════════════════════════════════

-- Kho tính "Xuất TCL" = Σ tinh đơn vị trực thuộc? (giống _syncBVPHDc2FromUnits ở app:
-- có đơn vị con, không phải Kho toàn quốc / Kho miền)
create or replace function app_private._is_tcl_hub(p_unit uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.units u
                  where u.id = p_unit and coalesce(u.utype, '') not in ('kho_tq', 'kho_mien')
                    and exists (select 1 from public.units c where c.parent_id = u.id));
$$;
revoke all on function app_private._is_tcl_hub(uuid) from public, anon, authenticated;

-- Cộng/trừ Xuất TCL (dc2) của kho theo phiếu Tổ CL.
-- Trừ: không xuống dưới 0 — app tính lại dc2 = Σ tinh khi kho mở kỳ, đó vẫn là số chuẩn;
-- hàm này chỉ giữ tồn của kho đúng NGAY trong lúc chờ.
create or replace function app_private._hub_tcl_add(p_hub uuid, p_period text, p_drug text, p_lot text, p_exp text, p_delta numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_pl text := case when p_period ~ '^\d{4}-Q[1-4]$' then 'h1' else 'h2' end;
begin
  if p_hub is null or p_period is null or coalesce(p_delta, 0) = 0 then return; end if;
  if not app_private._is_tcl_hub(p_hub) then return; end if;
  if p_delta > 0 then
    perform app_private._rep_add(p_hub::text, p_period, p_drug, p_lot, p_exp, 'dc2', p_delta, true);
  else
    update public.reports set dc2 = greatest(0, coalesce(dc2, 0) + p_delta)
     where unit_id = p_hub and period = p_period and coalesce(phan_loai, 'h2') = v_pl
       and drug = p_drug and lot = p_lot and coalesce(exp, '') = coalesce(p_exp, '');
  end if;
end $$;
revoke all on function app_private._hub_tcl_add(uuid, text, text, text, text, numeric) from public, anon, authenticated;

-- ── XÁC NHẬN đã nhận (bản 06 + chặn kỳ đã chốt của bên nhận) ─────────────
create or replace function public.transfer_confirm(p_id uuid, p_receive_date date)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  s public.app_sessions;
  t public.transfers%rowtype;
  v_per text; v_col text; v_val numeric;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;

  select * into t from public.transfers where id = p_id for update;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if not app_private._tx_can(s, t.to_unit_id::text) then raise exception 'ERR_FORBIDDEN_UNIT'; end if;
  if t.status is distinct from 'pending' then
    return json_build_object('result', 'not_pending', 'status', t.status);
  end if;
  if p_receive_date is null or p_receive_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    raise exception 'ERR_BAD_DATE: ngày nhận không hợp lệ / ở tương lai';
  end if;
  if t.transfer_date is not null and p_receive_date < t.transfer_date::date then
    raise exception 'ERR_BAD_DATE: ngày nhận trước ngày chuyển';
  end if;

  v_per := app_private._period_of(p_receive_date, t.period);
  v_col := case t.type when 'dc2_to_dc' then 'dc' when 'dc3_province' then 'ntk' else null end;

  if v_col is not null and coalesce(s.role, '') <> 'admin'
     and app_private._period_locked(v_per, t.to_unit_id::text) then
    raise exception 'ERR_LOCKED: kỳ % của đơn vị nhận đã chốt — chọn ngày nhận thuộc kỳ đang mở, hoặc nhờ quản trị viên mở kỳ', v_per;
  end if;

  update public.transfers
     set status = 'confirmed', receive_date = p_receive_date,
         notif_for = t.from_unit, notif_read = false
   where id = p_id;

  if v_col is not null then
    if t.to_unit_id is null then raise exception 'ERR_NO_UNIT: phiếu thiếu đơn vị nhận'; end if;
    v_val := app_private._rep_add(t.to_unit_id::text, v_per, t.drug, t.lot, t.exp, v_col, coalesce(t.qty, 0), true);
  end if;

  return json_build_object('result', 'ok', 'type', t.type, 'period', v_per,
                           'col', v_col, 'value', v_val, 'unit_id', t.to_unit_id);
end $$;

-- ── TỪ CHỐI (bản 11 + trả Xuất TCL của kho với phiếu Tổ CL) ─────────────
create or replace function public.transfer_reject(p_id uuid)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  s public.app_sessions;
  t public.transfers%rowtype;
  v_per text; v_unit text;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;

  select * into t from public.transfers where id = p_id for update;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if not app_private._tx_can(s, t.to_unit_id::text) then raise exception 'ERR_FORBIDDEN_UNIT'; end if;
  if t.status is distinct from 'pending' then
    return json_build_object('result', 'not_pending', 'status', t.status);
  end if;

  v_per := t.period;
  v_unit := case when t.type = 'dc3_to_tinh' then t.to_unit_id::text else t.from_unit_id::text end;
  if coalesce(s.role, '') <> 'admin' then
    if app_private._period_locked(v_per, v_unit) then
      raise exception 'ERR_LOCKED: kỳ % của đơn vị liên quan đã chốt — nhờ quản trị viên mở kỳ hoặc xử lý phiếu', v_per;
    end if;
    if t.type = 'dc3_to_tinh' and app_private._is_tcl_hub(t.from_unit_id)
       and app_private._period_locked(v_per, t.from_unit_id::text) then
      raise exception 'ERR_LOCKED: kỳ % của kho xuất đã chốt — nhờ quản trị viên mở kỳ hoặc xử lý phiếu', v_per;
    end if;
  end if;

  update public.transfers
     set status = 'rejected', notif_for = t.from_unit, notif_read = false
   where id = p_id;

  if t.type = 'dc2_to_dc' then
    perform app_private._rep_add(t.from_unit_id::text, v_per, t.drug, t.lot, t.exp, 'dc2', -coalesce(t.qty, 0), false);
  elsif t.type = 'dc3_province' then
    perform app_private._rep_add(t.from_unit_id::text, v_per, t.drug, t.lot, t.exp, 'dc3', -coalesce(t.qty, 0), false);
  elsif t.type = 'dc3_to_tinh' then
    perform app_private._rep_add(t.to_unit_id::text, v_per, t.drug, t.lot, t.exp, 'tinh', -coalesce(t.qty, 0), false);
    if coalesce(app_private._lot_final(t.to_unit_id::text, v_per, t.drug, t.lot, t.exp), 0) < 0 then
      raise exception 'ERR_NEGATIVE: đơn vị nhận đã dùng số thuốc này trong kỳ % — rút ra sẽ làm tồn cuối âm', v_per;
    end if;
    perform app_private._hub_tcl_add(t.from_unit_id, v_per, t.drug, t.lot, t.exp, -coalesce(t.qty, 0));
  end if;

  return json_build_object('result', 'ok', 'type', t.type, 'period', v_per);
end $$;

-- ── HUỶ (bản 11 + trả Xuất TCL của kho với phiếu Tổ CL) ──────────────────
create or replace function public.transfer_cancel(p_id uuid)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  s public.app_sessions;
  t public.transfers%rowtype;
  v_was_conf boolean; v_rx text; v_dst_col text; v_dst_per text; v_admin boolean;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  v_admin := coalesce(s.role, '') = 'admin';

  select * into t from public.transfers where id = p_id for update;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if not (app_private._tx_can(s, t.from_unit_id::text) or app_private._tx_can(s, t.to_unit_id::text)) then
    raise exception 'ERR_FORBIDDEN_UNIT';
  end if;
  if t.status not in ('pending', 'confirmed') then
    return json_build_object('result', 'not_active', 'status', t.status);
  end if;
  v_was_conf := (t.status = 'confirmed');

  v_rx := case when t.receive_date is not null then app_private._period_of(t.receive_date::date, t.period) else t.period end;
  if t.type = 'dc3_to_tinh' then
    v_dst_col := 'tinh'; v_dst_per := t.period;
  elsif v_was_conf and t.type = 'dc2_to_dc' then
    v_dst_col := 'dc'; v_dst_per := v_rx;
  elsif v_was_conf and t.type = 'dc3_province' then
    v_dst_col := 'ntk'; v_dst_per := v_rx;
  end if;

  if not v_admin then
    if (t.type in ('dc2_to_dc', 'dc3_province')
        or (t.type = 'dc3_to_tinh' and app_private._is_tcl_hub(t.from_unit_id)))
       and app_private._period_locked(t.period, t.from_unit_id::text) then
      raise exception 'ERR_LOCKED: kỳ % của đơn vị gửi đã chốt — nhờ quản trị viên mở kỳ hoặc huỷ phiếu', t.period;
    end if;
    if v_dst_col is not null and t.to_unit_id is not null
       and app_private._period_locked(v_dst_per, t.to_unit_id::text) then
      raise exception 'ERR_LOCKED: kỳ % của đơn vị nhận đã chốt — nhờ quản trị viên mở kỳ hoặc huỷ phiếu', v_dst_per;
    end if;
  end if;

  update public.transfers
     set status = 'cancelled', notif_for = t.to_unit, notif_read = false
   where id = p_id;

  insert into public.transfers(period, period_type, from_unit, to_unit, from_unit_id, to_unit_id,
                               drug, lot, exp, qty, phan_loai, type, status, notif_for, notif_read)
  values (t.period, t.period_type, t.from_unit, t.to_unit, t.from_unit_id, t.to_unit_id,
          t.drug, t.lot, coalesce(t.exp, ''), t.qty, t.phan_loai, 'cancel_notif', 'cancelled', t.from_unit, false);

  -- bên gửi
  if t.type = 'dc2_to_dc' then
    perform app_private._rep_add(t.from_unit_id::text, t.period, t.drug, t.lot, t.exp, 'dc2', -coalesce(t.qty, 0), false);
  elsif t.type = 'dc3_province' then
    perform app_private._rep_add(t.from_unit_id::text, t.period, t.drug, t.lot, t.exp, 'dc3', -coalesce(t.qty, 0), false);
  elsif t.type = 'dc3_to_tinh' then
    perform app_private._hub_tcl_add(t.from_unit_id, t.period, t.drug, t.lot, t.exp, -coalesce(t.qty, 0));
  end if;

  -- bên nhận
  if v_dst_col is not null and t.to_unit_id is not null then
    perform app_private._rep_add(t.to_unit_id::text, v_dst_per, t.drug, t.lot, t.exp, v_dst_col, -coalesce(t.qty, 0), false);
    if coalesce(app_private._lot_final(t.to_unit_id::text, v_dst_per, t.drug, t.lot, t.exp), 0) < 0 then
      raise exception 'ERR_NEGATIVE: đơn vị nhận đã dùng số thuốc này trong kỳ % — huỷ phiếu sẽ làm tồn cuối âm. Sửa số bên nhận trước.', v_dst_per;
    end if;
  end if;

  return json_build_object('result', 'ok', 'type', t.type, 'period', t.period,
                           'rx_period', v_rx, 'was_confirmed', v_was_conf);
end $$;

-- ── ĐỔI NGÀY PHIẾU (bản 11 + chuyển Xuất TCL của kho theo phiếu Tổ CL) ───
create or replace function public.transfer_move_date(p_id uuid, p_field text, p_date date)
returns json language plpgsql security definer set search_path = public as $$
declare
  s public.app_sessions; t public.transfers%rowtype;
  v_old text; v_new text; v_unit text; v_col text; v_cur numeric; v_neg text;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  if coalesce(s.role, '') <> 'admin' then raise exception 'ERR_FORBIDDEN: chỉ quản trị viên được sửa ngày phiếu'; end if;
  if p_field not in ('transfer_date', 'receive_date') then raise exception 'ERR_BAD_FIELD'; end if;
  if p_date is null or p_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date then raise exception 'ERR_BAD_DATE: ngày ở tương lai'; end if;

  select * into t from public.transfers where id = p_id for update;
  if not found then raise exception 'ERR_NOT_FOUND'; end if;
  if t.status not in ('pending', 'confirmed') then
    return json_build_object('result', 'not_active', 'status', t.status);
  end if;

  if p_field = 'receive_date' then
    if t.status <> 'confirmed' or t.receive_date is null then raise exception 'ERR_NOT_RECEIVED: phiếu chưa có ngày nhận'; end if;
    if t.transfer_date is not null and p_date < t.transfer_date::date then raise exception 'ERR_BAD_DATE: ngày nhận trước ngày chuyển'; end if;
    v_old := app_private._period_of(t.receive_date::date, t.period);
    v_new := app_private._period_of(p_date, t.period);
    v_unit := t.to_unit_id::text;
    v_col := case t.type when 'dc2_to_dc' then 'dc' when 'dc3_province' then 'ntk' else null end;
    if v_unit is null then v_col := null; end if;
  else
    if t.receive_date is not null and p_date > t.receive_date::date then raise exception 'ERR_BAD_DATE: ngày chuyển sau ngày nhận'; end if;
    v_old := t.period;
    v_new := app_private._period_of(p_date, t.period);
    if t.type = 'dc3_to_tinh' then v_unit := t.to_unit_id::text; v_col := 'tinh';
    elsif t.type = 'dc2_to_dc' then v_unit := t.from_unit_id::text; v_col := 'dc2';
    else v_unit := t.from_unit_id::text; v_col := 'dc3';
    end if;
  end if;

  if v_col is not null and v_old <> v_new then
    if v_unit is null then raise exception 'ERR_NO_UNIT'; end if;
    execute format('select coalesce(sum(%I), 0) from public.reports
                     where unit_id::text = $1 and period = $2 and drug = $3 and lot = $4 and coalesce(exp, '''') = $5', v_col)
      into v_cur using v_unit, v_old, t.drug, t.lot, coalesce(t.exp, '');
    if v_cur < coalesce(t.qty, 0) then
      raise exception 'ERR_MISMATCH: kỳ % chỉ có % ở cột % (phiếu %) — số liệu và phiếu đang lệch, cần đối chiếu trước', v_old, v_cur, v_col, t.qty;
    end if;
    perform app_private._rep_add(v_unit, v_old, t.drug, t.lot, t.exp, v_col, -coalesce(t.qty, 0), false);
    perform app_private._rep_add(v_unit, v_new, t.drug, t.lot, t.exp, v_col,  coalesce(t.qty, 0), true);
    -- Tổ CL: Xuất TCL của kho đi theo kỳ của Tỉnh cấp
    if t.type = 'dc3_to_tinh' and p_field = 'transfer_date' then
      perform app_private._hub_tcl_add(t.from_unit_id, v_old, t.drug, t.lot, t.exp, -coalesce(t.qty, 0));
      perform app_private._hub_tcl_add(t.from_unit_id, v_new, t.drug, t.lot, t.exp,  coalesce(t.qty, 0));
    end if;
    select string_agg(r.period, ', ') into v_neg from public.reports r
     where (r.unit_id::text = v_unit
            or (t.type = 'dc3_to_tinh' and p_field = 'transfer_date' and r.unit_id = t.from_unit_id))
       and r.period in (v_old, v_new) and r.drug = t.drug and r.lot = t.lot
       and coalesce(r.exp, '') = coalesce(t.exp, '')
       and coalesce(r.open,0)+coalesce(r.tinh,0)+coalesce(r.ntk,0)+coalesce(r.dc,0)+coalesce(r.n4,0)
           -coalesce(r.sd,0)-coalesce(r.dc2,0)-coalesce(r.dc3,0)-coalesce(r.hh,0) < 0;
    if v_neg is not null then raise exception 'ERR_NEGATIVE: tồn cuối sẽ âm ở kỳ %', v_neg; end if;
  end if;

  if p_field = 'receive_date' then
    update public.transfers set receive_date = p_date where id = p_id;
  else
    update public.transfers set transfer_date = p_date, period = v_new where id = p_id;
  end if;
  return json_build_object('result', 'ok', 'old_period', v_old, 'new_period', v_new, 'col', v_col, 'unit_id', v_unit,
                           'moved', (v_col is not null and v_old <> v_new));
end $$;

grant execute on function public.transfer_confirm(uuid, date)             to anon, authenticated;
grant execute on function public.transfer_reject(uuid)                    to anon, authenticated;
grant execute on function public.transfer_cancel(uuid)                    to anon, authenticated;
grant execute on function public.transfer_move_date(uuid, text, date)     to anon, authenticated;

insert into public.app_config(key, value) values ('transfer_fix_v1', 'on') on conflict (key) do nothing;
