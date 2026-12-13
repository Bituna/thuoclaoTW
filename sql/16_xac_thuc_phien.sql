-- ═══════════════════════════════════════════════════════════════════════
-- 16_xac_thuc_phien.sql — thuoclaoTW  (Đợt 2 sửa theo kiểm toán 12/2026)
-- Chạy 1 lần trong Supabase → SQL Editor (chạy lại nhiều lần vẫn an toàn).
-- Yêu cầu: đã chạy 01 → 15. App bản mới CẦN file này (đăng nhập qua app_login).
-- Lưu ý: chạy file này làm MỌI phiên đang mở hết hiệu lực → mọi người đăng nhập lại 1 lần.
--
--  1) [SEC-06] app_login: 1 RPC đăng nhập + cấp phiên; sai mật khẩu 8 lần / 15 phút → tạm khoá
--     tên đăng nhập 15 phút. verify_login không còn mở cho trình duyệt gọi trực tiếp.
--  2) [SEC-08] Mã phiên chỉ lưu dạng băm SHA-256; refresh_session gia hạn phiên bằng mã phiên
--     (không gửi lại mật khẩu). Đổi / đặt lại mật khẩu → huỷ các phiên khác của tài khoản đó.
--  3) [SEC-05] Hàm quản trị (upsert_account, update_unit, create_unit, delete_unit,
--     rename_account, delete_account, update_my_profile, move_units_region) xác thực bằng PHIÊN:
--     app gửi p_actor_pass = '' và máy chủ kiểm tra phiên của chính p_actor. Mật khẩu chỉ còn
--     cần khi ĐỔI MẬT KHẨU CỦA CHÍNH MÌNH (change_password kiểm tra mật khẩu hiện tại).
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;

-- ── 0) Băm mã phiên ──────────────────────────────────────────────────────
create or replace function app_private._tok_hash(p text)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(coalesce(p, ''), 'sha256'), 'hex');
$$;
revoke all on function app_private._tok_hash(text) from public;
grant execute on function app_private._tok_hash(text) to anon, authenticated;

-- Phiên cũ lưu mã dạng rõ → huỷ hết (mọi người đăng nhập lại 1 lần)
do $$
begin
  if not exists (select 1 from public.app_config where key = 'session_hash_v1') then
    delete from public.app_sessions;
    insert into public.app_config(key, value) values ('session_hash_v1', 'on');
  end if;
end $$;

-- Phiên của request hiện tại: so khớp theo mã đã băm
create or replace function app_private._app_sess()
returns public.app_sessions
language plpgsql stable security definer set search_path = public
as $$
declare h text; s public.app_sessions;
begin
  begin
    h := current_setting('request.headers', true)::json ->> 'x-app-session';
  exception when others then h := null;
  end;
  if h is null or h = '' then return null; end if;
  select * into s from public.app_sessions where token = app_private._tok_hash(h) and expires_at > now();
  return s;
end $$;
grant execute on function app_private._app_sess() to anon, authenticated;

-- ── 1) Đếm đăng nhập sai ────────────────────────────────────────────────
create table if not exists public.login_failures(
  id       bigserial primary key,
  user_key text not null,
  at       timestamptz not null default now()
);
create index if not exists ix_login_failures on public.login_failures(user_key, at);
alter table public.login_failures enable row level security;
revoke all on public.login_failures from anon, authenticated;
revoke all on sequence public.login_failures_id_seq from anon, authenticated;

insert into public.app_config(key, value) values ('login_max_fail', '8') on conflict (key) do nothing;
insert into public.app_config(key, value) values ('login_lock_minutes', '15') on conflict (key) do nothing;

-- Tạo phiên cho tài khoản đã xác thực (nội bộ)
create or replace function app_private._new_session(p_user text, p_role text, p_unit text, p_path text)
returns table(o_token text, o_expires_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
declare t text; e timestamptz;
begin
  delete from public.app_sessions s where s.expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  e := now() + interval '12 hours';
  insert into public.app_sessions(token, user_id, role, unit_id, u_path, expires_at)
  values (app_private._tok_hash(t), p_user, p_role, p_unit, p_path, e);
  return query select t, e;
end $$;
revoke all on function app_private._new_session(text, text, text, text) from public, anon, authenticated;

-- ĐĂNG NHẬP: kiểm tra mật khẩu + chống dò + cấp phiên. KHÔNG raise khi sai (để lượt sai được ghi lại).
create or replace function public.app_login(p_user text, p_pass text)
returns json
language plpgsql security definer set search_path = public, extensions
as $$
declare v record; k text; n int; v_max int; v_min int; v_last timestamptz; t text; e timestamptz;
begin
  k := lower(btrim(coalesce(p_user, '')));
  if k = '' or coalesce(p_pass, '') = '' then return json_build_object('result', 'bad'); end if;
  v_max := coalesce((select value::int from public.app_config where key = 'login_max_fail'), 8);
  v_min := coalesce((select value::int from public.app_config where key = 'login_lock_minutes'), 15);

  select count(*), max(f.at) into n, v_last from public.login_failures f
   where f.user_key = k and f.at > now() - make_interval(mins => v_min);
  if n >= v_max then
    return json_build_object('result', 'locked_temp',
      'retry_after_sec', greatest(60, extract(epoch from (v_last + make_interval(mins => v_min) - now()))::int));
  end if;

  select * into v from public.verify_login(p_user, p_pass) limit 1;
  if not found then
    insert into public.login_failures(user_key) values (k);
    delete from public.login_failures where at < now() - interval '1 day';
    return json_build_object('result', 'bad', 'remaining', greatest(0, v_max - n - 1));
  end if;

  delete from public.login_failures where user_key = k;
  select o_token, o_expires_at into t, e
    from app_private._new_session(v.user_id::text, v.role::text, v.unit_id::text, v.u_path::text);
  return json_build_object('result', 'ok', 'token', t, 'expires_at', e,
    'user_id', v.user_id, 'name', v.name, 'role', v.role, 'unit', v.unit, 'unit_id', v.unit_id, 'u_path', v.u_path);
end $$;
revoke all on function public.app_login(text, text) from public;
grant execute on function public.app_login(text, text) to anon, authenticated;

-- create_session cũ (app bản trước): đi qua cùng cơ chế chống dò; sai → không trả dòng nào
create or replace function public.create_session(p_user text, p_pass text)
returns table(o_token text, o_expires_at timestamptz, o_role text)
language plpgsql security definer set search_path = public, extensions
as $$
declare r json;
begin
  r := public.app_login(p_user, p_pass);
  if r ->> 'result' <> 'ok' then return; end if;
  return query select r ->> 'token', (r ->> 'expires_at')::timestamptz, r ->> 'role';
end $$;
grant execute on function public.create_session(text, text) to anon, authenticated;

-- Gia hạn phiên bằng mã phiên. KHÔNG raise (app gọi nó khi gặp ERR_SESSION).
create or replace function public.refresh_session(p_token text)
returns json
language plpgsql security definer set search_path = public, private, extensions
as $$
declare s public.app_sessions; ok boolean; e timestamptz;
begin
  select * into s from public.app_sessions
   where token = app_private._tok_hash(p_token) and expires_at > now();
  if s.token is null then return json_build_object('result', 'expired'); end if;
  select exists(select 1 from private.accounts a where a.user_id = s.user_id and a.active
                  and coalesce(a.status, 'active') <> 'locked') into ok;
  if not ok then
    delete from public.app_sessions where token = s.token;
    return json_build_object('result', 'expired');
  end if;
  e := now() + interval '12 hours';
  update public.app_sessions set expires_at = e where token = s.token;
  return json_build_object('result', 'ok', 'expires_at', e);
end $$;
revoke all on function public.refresh_session(text) from public;
grant execute on function public.refresh_session(text) to anon, authenticated;

create or replace function public.end_session(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.app_sessions where token = app_private._tok_hash(p_token);
$$;
grant execute on function public.end_session(text) to anon, authenticated;

-- ── 2) Xác thực hàm quản trị bằng phiên ─────────────────────────────────
-- verify_login: mật khẩu rỗng + phiên hợp lệ của CHÍNH p_user → coi là đã xác thực
--   (để các hàm cũ trong 01 gọi verify_login/_auth với mật khẩu rỗng vẫn chạy được).
create or replace function public.verify_login(p_user text, p_pass text)
returns table(user_id text, name text, role text, unit text, unit_id uuid, u_path text)
language plpgsql security definer
set search_path to 'private', 'public', 'extensions'
as $function$
declare s public.app_sessions;
begin
  if coalesce(p_pass, '') = '' then
    s := app_private._app_sess();
    if s.token is null or s.user_id is distinct from p_user then return; end if;
    return query
      select a.user_id, a.name, a.role, u.name, a.unit_id, u.path
        from private.accounts a left join public.units u on u.id = a.unit_id
       where a.user_id = p_user and a.active and coalesce(a.status, 'active') <> 'locked';
    return;
  end if;
  return query
    select a.user_id, a.name, a.role, u.name, a.unit_id, u.path
      from private.accounts a
      left join public.units u on u.id = a.unit_id
     where a.user_id = p_user and a.active
       and coalesce(a.status, 'active') <> 'locked'
       and a.pass_hash = crypt(p_pass, a.pass_hash);
end $function$;
-- Trình duyệt không gọi trực tiếp nữa (đăng nhập qua app_login → có đếm lượt sai)
revoke execute on function public.verify_login(text, text) from public, anon, authenticated;

-- private._auth: cùng quy tắc (dựng lại vì không biết tên tham số của bản trong 01)
do $$
begin
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'private' and p.proname = '_auth'
                and pg_get_function_identity_arguments(p.oid) = 'p_user text, p_pass text') is false then
    execute 'drop function if exists private._auth(text, text)';
  end if;
end $$;
create or replace function private._auth(p_user text, p_pass text)
returns boolean language sql stable security definer set search_path = private, public, extensions as $$
  select exists(select 1 from public.verify_login(p_user, p_pass));
$$;
revoke all on function private._auth(text, text) from public, anon, authenticated;

-- Đổi mật khẩu CỦA CHÍNH MÌNH: luôn kiểm tra mật khẩu hiện tại (không chấp nhận phiên thay mật khẩu)
create or replace function public.change_password(p_actor text, p_actor_pass text, p_new_pass text)
returns text language plpgsql security definer
set search_path to 'private', 'public', 'extensions'
as $function$
declare s public.app_sessions;
begin
  if coalesce(p_actor_pass, '') = '' then return 'ERR_AUTH'; end if;
  if not exists(select 1 from public.verify_login(p_actor, p_actor_pass)) then return 'ERR_AUTH'; end if;
  if coalesce(p_new_pass, '') = '' then return 'ERR_EMPTY_PASS'; end if;
  if length(p_new_pass) < 8 then return 'ERR_WEAK_PASS'; end if;
  update private.accounts set pass_hash = crypt(p_new_pass, gen_salt('bf')) where user_id = p_actor;
  -- huỷ mọi phiên khác của tài khoản (giữ phiên đang dùng)
  s := app_private._app_sess();
  delete from public.app_sessions
   where user_id = p_actor and (s.token is null or token <> s.token);
  return 'OK';
end $function$;

-- Tạo / sửa tài khoản (bản 08 + đặt lại mật khẩu → huỷ phiên của tài khoản đó)
create or replace function public.upsert_account(p_actor text, p_actor_pass text, p_user text, p_name text,
  p_unit_id uuid, p_role text, p_new_pass text, p_email text default ''::text, p_phone text default ''::text,
  p_status text default 'active'::text)
returns text language plpgsql security definer
set search_path to 'private', 'public', 'extensions'
as $function$
declare a_role text; exists_row boolean; v_self boolean; s public.app_sessions;
begin
  if not private._auth(p_actor, p_actor_pass) then return 'ERR_AUTH'; end if;
  if coalesce(p_new_pass, '') <> '' and length(p_new_pass) < 8 then return 'ERR_WEAK_PASS'; end if;
  select role into a_role from private._actor_ctx(p_actor);
  if a_role <> 'admin' then
    if p_role = 'admin' then return 'ERR_FORBIDDEN'; end if;
    if not private._can_manage(p_actor, p_unit_id) then return 'ERR_FORBIDDEN'; end if;
  end if;
  v_self := (p_user = p_actor);
  select exists(select 1 from private.accounts where user_id = p_user) into exists_row;
  if exists_row then
    if a_role <> 'admin' then
      if not private._can_manage(p_actor,
           (select unit_id from private.accounts where user_id = p_user))
      then return 'ERR_FORBIDDEN'; end if;
    end if;
    update private.accounts set
       name = p_name, unit_id = p_unit_id,
       role = case when a_role = 'admin' and not v_self then coalesce(p_role, role) else role end,
       email = coalesce(p_email, email), phone = coalesce(p_phone, phone),
       status = case when v_self then status else coalesce(p_status, status) end,
       pass_hash = case when coalesce(p_new_pass, '') <> ''
                        then extensions.crypt(p_new_pass, extensions.gen_salt('bf'))
                        else pass_hash end
     where user_id = p_user;
    if not v_self and (p_status = 'locked' or coalesce(p_new_pass, '') <> '') then
      delete from public.app_sessions where user_id = p_user;
    elsif v_self and coalesce(p_new_pass, '') <> '' then
      s := app_private._app_sess();
      delete from public.app_sessions where user_id = p_user and (s.token is null or token <> s.token);
    end if;
    return 'OK';
  else
    if coalesce(p_new_pass, '') = '' then return 'ERR_EMPTY_PASS'; end if;
    insert into private.accounts(user_id, name, role, unit_id, pass_hash, email, phone, status, created_by)
      values(p_user, p_name, coalesce(p_role, 'don_vi'), p_unit_id,
             extensions.crypt(p_new_pass, extensions.gen_salt('bf')),
             coalesce(p_email, ''), coalesce(p_phone, ''), coalesce(p_status, 'active'), p_actor);
    return 'OK';
  end if;
exception
  when unique_violation then return 'ERR_DUP';
end $function$;

-- move_units_region (bản 03): xác thực qua private._auth (chấp nhận phiên)
create or replace function public.move_units_region(
  p_actor text, p_actor_pass text, p_from text, p_to text, p_tinh text[])
returns text
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  k_from public.units; k_to public.units; r public.units;
  old_p text; new_p text; n int := 0; t record; v_role text;
begin
  if not private._auth(p_actor, p_actor_pass) then return 'ERR_AUTH'; end if;
  select role into v_role from private._actor_ctx(p_actor);
  if coalesce(v_role, '') <> 'admin' then return 'ERR_PERM'; end if;
  if p_from is null or p_to is null or p_from = p_to then return 'ERR_ARG'; end if;
  if p_tinh is null or array_length(p_tinh, 1) is null then return 'ERR_ARG'; end if;

  select * into k_from from public.units where utype = 'kho_mien' and mien = p_from limit 1;
  if not found then return 'ERR_NO_FROM'; end if;
  select * into k_to   from public.units where utype = 'kho_mien' and mien = p_to   limit 1;
  if not found then return 'ERR_NO_TO'; end if;

  for r in
    select * from public.units
     where parent_id = k_from.id and tinh = any(p_tinh)
     order by path
  loop
    old_p := r.path;
    new_p := k_to.path || '/' || r.slug;
    if exists (select 1 from public.units where path = new_p) then
      raise exception 'ERR_DUP_PATH %', new_p;
    end if;
    update public.units
       set path = new_p || substring(path from length(old_p) + 1),
           mien = p_to
     where path = old_p or left(path, length(old_p) + 1) = old_p || '/';
    update public.units set parent_id = k_to.id where id = r.id;

    for t in
      select c1.table_schema, c1.table_name
        from information_schema.columns c1
        join information_schema.columns c2
          on c2.table_schema = c1.table_schema and c2.table_name = c1.table_name and c2.column_name = 'unit_id'
       where c1.column_name = 'u_path' and c1.table_schema = 'public'
         and exists (select 1 from information_schema.tables x
                      where x.table_schema = c1.table_schema and x.table_name = c1.table_name
                        and x.table_type = 'BASE TABLE')
    loop
      execute format(
        'update %I.%I set u_path = $1 || substring(u_path from length($2) + 1) where u_path = $2 or left(u_path, length($2) + 1) = $2 || ''/''',
        t.table_schema, t.table_name) using new_p, old_p;
    end loop;
    n := n + 1;
  end loop;

  return 'OK:' || n;
end $$;
revoke all on function public.move_units_region(text, text, text, text, text[]) from public;
grant execute on function public.move_units_region(text, text, text, text, text[]) to anon, authenticated;

notify pgrst, 'reload schema';

-- ═══════════════════════════════════════════════════════════════════════
-- KIỂM TRA SAU KHI CHẠY (chỉ ĐỌC):
--   select proname from pg_proc where proname in ('app_login','refresh_session');          -- 2 dòng
--   select has_function_privilege('anon', 'public.verify_login(text,text)', 'execute');      -- false
--   Hàm trong 01 (create_unit, delete_unit, rename_account, delete_account) phải gọi
--   private._auth hoặc verify_login để xác thực — kiểm tra:
--   select proname, prosrc ~ '_auth|verify_login' from pg_proc
--    where proname in ('create_unit','delete_unit','rename_account','delete_account');      -- đều true
-- ═══════════════════════════════════════════════════════════════════════
