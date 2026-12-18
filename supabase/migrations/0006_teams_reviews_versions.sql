-- Команды, рецензии по протоколу (таблица 22 диссертации), версии материалов.
-- Запускать после 0005, ДО выкладки новой версии сайта. Старая версия сайта
-- продолжает работать. Запускается целиком: при ошибке ничего не изменится.
begin;

-- ---------- команды ----------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  created_at timestamptz not null default now()
);
create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members(user_id);

-- Личный код участника исследования (без ФИО) — видит только он сам и исследователь.
create table public.participant_codes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  code text not null check (length(trim(code)) between 2 and 20),
  updated_at timestamptz not null default now()
);

create function public.is_researcher() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
create function public.in_team(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where team_id = t and user_id = auth.uid());
$$;
create function public.in_any_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where user_id = auth.uid());
$$;

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.participant_codes enable row level security;

create policy "members read their teams" on public.teams for select
  using (public.in_team(id) or public.is_researcher());
create policy "researcher manages teams" on public.teams for all
  using (public.is_researcher()) with check (public.is_researcher());
create policy "members read team membership" on public.team_members for select
  using (public.in_team(team_id) or public.is_researcher());
create policy "researcher manages membership" on public.team_members for all
  using (public.is_researcher()) with check (public.is_researcher());
create policy "own participant code" on public.participant_codes for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "researcher reads participant codes" on public.participant_codes for select
  using (public.is_researcher());

-- Вступить в команду можно только по коду.
create function public.join_team(p_code text, p_participant text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'login required'; end if;
  select id into v from public.teams where code = upper(trim(p_code));
  if v is null then raise exception 'team not found'; end if;
  insert into public.team_members (team_id, user_id) values (v, auth.uid()) on conflict do nothing;
  if length(trim(coalesce(p_participant, ''))) >= 2 then
    insert into public.participant_codes (user_id, code) values (auth.uid(), upper(trim(p_participant)))
    on conflict (user_id) do update set code = excluded.code, updated_at = now();
  end if;
  return v;
end $$;

-- ---------- видимость работ ----------
-- public — всем; network — участникам всех команд; team — только своей команде.
alter table public.works add column team_id uuid references public.teams(id) on delete restrict;
alter table public.works add column visibility text not null default 'public'
  check (visibility in ('public', 'network', 'team'));
alter table public.works add column version integer not null default 1;
alter table public.works add constraint works_team_visibility
  check (visibility = 'public' or team_id is not null);
create index works_team_idx on public.works(team_id);

create function public.can_view(p_visibility text, p_team uuid, p_author uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_visibility = 'public'
      or p_author = auth.uid()
      or (p_visibility = 'network' and public.in_any_team())
      or public.in_team(p_team)
      or public.is_researcher();
$$;
create function public.can_view_work(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.works where id = w and public.can_view(visibility, team_id, author_id));
$$;

drop policy "works are readable by everyone" on public.works;
create policy "works are readable by visibility" on public.works for select
  using (public.can_view(visibility, team_id, author_id));
drop policy "authors create their own works" on public.works;
create policy "authors create their own works" on public.works for insert
  with check (auth.uid() = author_id and (team_id is null or public.in_team(team_id)));
-- Правки идут только через save_version(), чтобы ни одно изменение не потерялось.
drop policy "authors update their own works" on public.works;
revoke insert, update on public.works from anon, authenticated;
grant insert (author_id, material, forked_from_id, forked_from_title, forked_from_author, team_id, visibility)
  on public.works to authenticated;
-- Работы команд — данные исследования: удаляет их только исследователь.
drop policy "authors delete their own works" on public.works;
create policy "authors delete their own works" on public.works for delete
  using ((auth.uid() = author_id and team_id is null) or public.is_researcher());

drop policy "likes are readable by everyone" on public.likes;
create policy "likes follow work visibility" on public.likes for select using (public.can_view_work(work_id));
drop policy "users manage their own likes" on public.likes;
create policy "users manage their own likes" on public.likes for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id and public.can_view_work(work_id));
drop policy "users manage their own saves" on public.saves;
create policy "users manage their own saves" on public.saves for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id and public.can_view_work(work_id));
drop policy "comments are readable by everyone" on public.comments;
create policy "comments follow work visibility" on public.comments for select using (public.can_view_work(work_id));
drop policy "users create their own comments" on public.comments;
create policy "users create their own comments" on public.comments for insert
  with check (auth.uid() = author_id and public.can_view_work(work_id));
drop policy "contributions are readable by everyone" on public.contributions;
create policy "contributions follow work visibility" on public.contributions for select using (public.can_view_work(work_id));
drop policy "users create their own contributions" on public.contributions;
create policy "users create their own contributions" on public.contributions for insert
  with check (auth.uid() = author_id and status = 'pending' and public.can_view_work(work_id));

create function public.can_edit_work(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.works where id = w
    and (author_id = auth.uid() or public.in_team(team_id)));
$$;

create function public.set_work_visibility(p_work uuid, p_visibility text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.can_edit_work(p_work) or public.is_researcher()) then raise exception 'no access'; end if;
  -- Открыть работу команды всем может только исследователь: контрольная группа не должна её видеть.
  if p_visibility = 'public' and not public.is_researcher()
     and exists (select 1 from public.works where id = p_work and team_id is not null) then
    raise exception 'researcher only';
  end if;
  update public.works set visibility = p_visibility where id = p_work;
end $$;
-- То же правило при создании.
alter policy "authors create their own works" on public.works
  with check (auth.uid() = author_id and (team_id is null or (public.in_team(team_id) and visibility <> 'public')));

-- ---------- версии ----------
create table public.work_versions (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  version integer not null,
  material jsonb not null,
  author_id uuid references public.profiles(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (work_id, version)
);
alter table public.work_versions enable row level security;
create policy "versions follow work visibility" on public.work_versions for select using (public.can_view_work(work_id));
revoke insert, update, delete on public.work_versions from anon, authenticated;

-- Версия 1 — то, что создал ИИ, — сохраняется автоматически при публикации.
create function public.first_version() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.work_versions (work_id, version, material, author_id) values (new.id, 1, new.material, new.author_id);
  return new;
end $$;
create trigger works_first_version after insert on public.works for each row execute function public.first_version();
insert into public.work_versions (work_id, version, material, author_id, created_at)
  select id, 1, material, author_id, published_at from public.works;

create function public.save_version(p_work uuid, p_base integer, p_material jsonb, p_note text) returns integer
language plpgsql security definer set search_path = public as $$
declare v integer; k text;
begin
  if not public.can_edit_work(p_work) then raise exception 'no access'; end if;
  if length(trim(coalesce(p_note, ''))) < 5 then raise exception 'note required'; end if;
  select version, material->'content'->>'kind' into v, k from public.works where id = p_work for update;
  if v <> p_base then raise exception 'version conflict'; end if;
  if p_material->'content'->>'kind' is distinct from k then raise exception 'bad material'; end if;
  insert into public.work_versions (work_id, version, material, author_id, note)
    values (p_work, v + 1, p_material, auth.uid(), trim(p_note));
  update public.works set material = p_material, version = v + 1 where id = p_work;
  return v + 1;
end $$;

-- ---------- дополнения: теперь хранят содержание, и их можно принять ----------
alter table public.contributions add column addition jsonb;
-- Принятие идёт только через функцию: она же добавляет содержание в новую версию.
drop policy "work authors update contribution status" on public.contributions;
revoke update on public.contributions from anon, authenticated;
create function public.accept_contribution(p_id uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare c public.contributions; m jsonb; v integer; f text;
begin
  select * into c from public.contributions where id = p_id for update;
  if c.id is null or not public.can_edit_work(c.work_id) then raise exception 'no access'; end if;
  if c.status = 'merged' then raise exception 'already merged'; end if;
  select material, version into m, v from public.works where id = c.work_id for update;
  f := case m->'content'->>'kind' when 'quiz' then 'questions' when 'flashcards' then 'cards' end;
  if f is not null and jsonb_typeof(c.addition->'content'->f) = 'array' then
    m := jsonb_set(m, array['content', f], (m->'content'->f) || (c.addition->'content'->f));
    v := v + 1;
    insert into public.work_versions (work_id, version, material, author_id, note)
      values (c.work_id, v, m, auth.uid(), '+ ' || c.note);
    update public.works set material = m, version = v where id = c.work_id;
  end if;
  update public.contributions set status = 'merged' where id = p_id;
  return v;
end $$;

-- ---------- рецензии по протоколу: 6 критериев × 0–2, каждый балл обоснован ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  work_id uuid not null references public.works(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  version integer not null,
  scores integer[] not null,
  reasons text[] not null,
  proposal text not null default '',
  total integer not null,
  created_at timestamptz not null default now(),
  unique (work_id, author_id, version)
);
create index reviews_work_idx on public.reviews(work_id);
alter table public.reviews enable row level security;
create policy "reviews follow work visibility" on public.reviews for select using (public.can_view_work(work_id));
revoke insert, update, delete on public.reviews from anon, authenticated;

create function public.submit_review(p_work uuid, p_scores integer[], p_reasons text[], p_proposal text) returns uuid
language plpgsql security definer set search_path = public as $$
declare w public.works; i integer; s integer := 0; r uuid;
begin
  if auth.uid() is null or not public.can_view_work(p_work) then raise exception 'no access'; end if;
  select * into w from public.works where id = p_work;
  if w.author_id = auth.uid() then raise exception 'own work'; end if;
  if coalesce(array_length(p_scores, 1), 0) <> 6 or coalesce(array_length(p_reasons, 1), 0) <> 6 then raise exception 'six criteria required'; end if;
  for i in 1..6 loop
    if p_scores[i] is null or p_scores[i] not between 0 and 2 then raise exception 'bad score'; end if;
    if length(trim(coalesce(p_reasons[i], ''))) < 3 then raise exception 'reason required'; end if;
    s := s + p_scores[i];
  end loop;
  insert into public.reviews (work_id, author_id, version, scores, reasons, proposal, total)
    values (p_work, auth.uid(), w.version, p_scores, p_reasons, trim(coalesce(p_proposal, '')), s)
  returning id into r;
  return r;
end $$;

revoke execute on function public.join_team(text, text), public.set_work_visibility(uuid, text),
  public.save_version(uuid, integer, jsonb, text), public.accept_contribution(uuid),
  public.submit_review(uuid, integer[], text[], text) from public, anon;
grant execute on function public.join_team(text, text), public.set_work_visibility(uuid, text),
  public.save_version(uuid, integer, jsonb, text), public.accept_contribution(uuid),
  public.submit_review(uuid, integer[], text[], text) to authenticated;
-- Просмотры: только видимые работы.
create or replace function public.increment_work_views(work_id uuid) returns void
language sql security definer set search_path = public as $$
  update public.works set views = views + 1 where id = work_id and public.can_view_work(id);
$$;
commit;
