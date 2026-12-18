-- Права на профили и дополнения. Повторный запуск безопасен.
-- Пользователь меняет у себя только имя и цвет аватара. Служебные поля
-- (роль, доступ исследователя) меняются только из панели Supabase.
revoke insert, update, delete, truncate on public.profiles from anon, authenticated;
grant update (name, avatar_color) on public.profiles to authenticated;

drop policy if exists "users manage their own profile" on public.profiles;
drop policy if exists "users update their own profile" on public.profiles;
create policy "users update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Дополнение принимает только автор работы, и меняется только статус.
revoke update on public.contributions from anon, authenticated;
grant update (status) on public.contributions to authenticated;
drop policy if exists "work authors update contribution status" on public.contributions;
create policy "work authors update contribution status"
  on public.contributions for update
  using (auth.uid() = (select author_id from public.works where id = work_id))
  with check (auth.uid() = (select author_id from public.works where id = work_id));

-- Проверьте список: здесь должны быть только вы.
select p.id, p.name, u.email, p.created_at
from public.profiles p join auth.users u on u.id = p.id
where p.is_admin;
