-- ═══════════════════════════════════════════════════════════════════════
-- 19_hieu_nang.sql — thuoclaoTW  (Đợt 5 sửa theo kiểm toán 12/2026)
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).
--
--  [PERF-01] App mới hỏi "kỳ này có gì đổi không" mỗi phút bằng 1 câu rất nhẹ
--  (số dòng + edited_at mới nhất) thay vì tải lại toàn bộ kỳ. Chỉ mục dưới đây giúp câu đó
--  chỉ đọc vài trang chỉ mục.
--  [PERF-02] Tách dòng xung đột khi lưu: đọc mốc edited_at theo (unit_id, period).
--  cascade_opening_stock (bản 11) trả thêm edited_at của các dòng vừa lan tồn đầu → app cập nhật
--  mốc chống ghi đè, lần lưu sau không bị báo xung đột nhầm. Logic tính toán GIỮ NGUYÊN bản 11.
-- ═══════════════════════════════════════════════════════════════════════
create index if not exists ix_reports_period_edited on public.reports(period, edited_at desc);
create index if not exists ix_reports_unit_period   on public.reports(unit_id, period);
create index if not exists ix_transfers_notif       on public.transfers(notif_for, notif_read);

-- ── cascade_opening_stock: bản 11 + trả edited_at ─────────────────────
create or replace function public.cascade_opening_stock(
  p_start text, p_unit_ids text[] default null, p_view_period text default null)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  s public.app_sessions;
  ids text[] := p_unit_ids;
  cur text := p_start; nxt text;
  step int; n int; total int := 0;
  v_rows json; v_view json := '[]'::json;
  lp jsonb; v_id text; v_zero boolean;
begin
  s := app_private._app_sess();
  if s.token is null then raise exception 'ERR_SESSION'; end if;
  if app_private._next_period(p_start) is null then raise exception 'ERR_BAD_PERIOD'; end if;

  -- Không phải admin: chỉ đơn vị của chính mình (đúng như app cũ)
  if coalesce(s.role, '') <> 'admin' then
    if p_unit_ids is null then ids := array[s.unit_id];
    else ids := array(select x from unnest(p_unit_ids) x where x = s.unit_id);
    end if;
    if coalesce(array_length(ids, 1), 0) = 0 then
      return json_build_object('updated', 0, 'view_rows', '[]'::json);
    end if;
  end if;

  -- Khoá tuần tự THEO ĐƠN VỊ: 2 tỉnh lan tồn cùng lúc không phải chờ nhau;
  -- lan "toàn bộ" (ids rỗng — admin) thì giữ khoá riêng toàn cục.
  if ids is null then
    perform pg_advisory_xact_lock(hashtext('cascade_opening_stock'), 0);
  else
    perform pg_advisory_xact_lock_shared(hashtext('cascade_opening_stock'), 0);
    for v_id in select distinct x from unnest(ids) x where x is not null order by 1 loop
      perform pg_advisory_xact_lock(hashtext('cascade_unit'), hashtext(v_id));
    end loop;
  end if;

  select coalesce((select st.value::jsonb from public.settings st where st.key = 'lockedPeriods'), '{}'::jsonb)
    into lp;
  v_zero := app_private._cfg_on('cascade_zero_orphan');

  for step in 1..24 loop
    nxt := app_private._next_period(cur);
    exit when nxt is null;
    exit when not exists (select 1 from public.reports r
                          where r.period = nxt and (ids is null or r.unit_id::text = any(ids)));

    drop table if exists _cas;
    create temp table _cas on commit drop as
      select r.unit_id, coalesce(r.phan_loai, 'h2') as pl, coalesce(r.period_type, 'month') as pt,
             r.drug, r.lot, coalesce(r.exp, '') as ex,
             -- KHÔNG kẹp về 0: tồn cuối âm lan đúng sang kỳ sau để lộ ra và được sửa tại nguồn
             (coalesce(r.open,0) + coalesce(r.tinh,0) + coalesce(r.ntk,0) + coalesce(r.dc,0) + coalesce(r.n4,0)
              - coalesce(r.sd,0) - coalesce(r.dc2,0) - coalesce(r.dc3,0) - coalesce(r.hh,0)) as fin
      from public.reports r
      where r.period = cur and r.unit_id is not null
        and (ids is null or r.unit_id::text = any(ids))
        -- CHỈ lan từ kỳ ĐÃ KHOÁ của đơn vị
        and app_private._period_locked_lp(lp, cur, r.unit_id::text);

    with u as (
      update public.reports n set open = c.fin
      from _cas c
      where n.period = nxt and n.unit_id = c.unit_id and coalesce(n.phan_loai, 'h2') = c.pl
        and n.drug = c.drug and n.lot = c.lot and coalesce(n.exp, '') = c.ex
        and coalesce(n.open, 0) <> c.fin
      returning n.unit_id, n.phan_loai, n.period_type, n.drug, n.lot, n.exp, n.open, n.edited_at
    ), i as (
      insert into public.reports(unit_id, period, phan_loai, period_type, drug, lot, exp,
                                 open, tinh, ntk, dc, n4, sd, dc2, dc3, hh, locked)
      select c.unit_id, nxt, c.pl, c.pt, c.drug, c.lot, c.ex, c.fin, 0, 0, 0, 0, 0, 0, 0, 0, false
      from _cas c
      where c.fin <> 0 and not exists (
        select 1 from public.reports n
        where n.period = nxt and n.unit_id = c.unit_id and coalesce(n.phan_loai, 'h2') = c.pl
          and n.drug = c.drug and n.lot = c.lot and coalesce(n.exp, '') = c.ex)
      on conflict do nothing
      returning unit_id, phan_loai, period_type, drug, lot, exp, open, edited_at
    ), o as (
      -- Lô "mồ côi": kỳ sau có tồn đầu nhưng kỳ trước (đã khoá) KHÔNG có lô đó → tồn đầu phải = 0.
      -- Chỉ chạy khi bật công tắc cascade_zero_orphan (xem cuối file) vì nó sửa số đang có.
      update public.reports n set open = 0
      where v_zero and n.period = nxt and coalesce(n.open, 0) <> 0
        and n.unit_id in (select distinct c.unit_id from _cas c)
        and not exists (select 1 from _cas c
                        where c.unit_id = n.unit_id and c.pl = coalesce(n.phan_loai, 'h2')
                          and c.drug = n.drug and c.lot = n.lot and c.ex = coalesce(n.exp, ''))
      returning n.unit_id, n.phan_loai, n.period_type, n.drug, n.lot, n.exp, n.open, n.edited_at
    )
    select count(*), coalesce(json_agg(z), '[]'::json) into n, v_rows
    from (select * from u union all select * from i union all select * from o) z;

    exit when n = 0;            -- tồn đầu kỳ sau đã khớp (hoặc kỳ chưa khoá) → dừng lan
    total := total + n;
    if nxt = p_view_period then v_view := v_rows; end if;
    cur := nxt;
  end loop;

  return json_build_object('updated', total, 'view_rows', v_view);
end $$;
grant execute on function public.cascade_opening_stock(text, text[], text) to anon, authenticated;

notify pgrst, 'reload schema';
