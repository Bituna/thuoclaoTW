-- Đảo ngược sql/15 (chỉ dùng khi có sự cố sau khi chạy 15).
-- Bỏ chính sách đọc + chính sách nền do 15 tạo. KHÔNG tắt RLS (bảng đã bật RLS từ trước vẫn giữ).
-- Cột unit_id giữ lại (vô hại, app cũ bỏ qua). trg_sec_guard: chạy lại sql/09 + sql/14 để về bản cũ.
do $$
declare t text;
begin
  foreach t in array array['reports', 'transfers', 'patients', 'cap_phat', 'catalog', 'settings',
                           'units', 'pp_docs', 'pp_lines', 'pp_receipts'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists app_read_scope on public.%I', t);
    execute format('drop policy if exists app_base_select on public.%I', t);
    -- app_base_all chỉ được tạo khi bảng chưa có chính sách nào: nếu bỏ nó thì phải tắt RLS
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'app_base_all') then
      execute format('drop policy app_base_all on public.%I', t);
      if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t) then
        execute format('alter table public.%I disable row level security', t);
      end if;
    end if;
  end loop;
end $$;
drop trigger if exists trg_0_fill_unit_id on public.patients;
drop trigger if exists trg_0_fill_unit_id on public.cap_phat;
notify pgrst, 'reload schema';
