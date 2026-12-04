-- Run once in Supabase SQL Editor. Content is private to authenticated users.
create table if not exists public.lessons (
 lesson_date date primary key, content jsonb not null,
 created_at timestamptz not null default now(),
 check (jsonb_typeof(content)='object')
);
create table if not exists public.progress (
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null, category text not null,
 level integer not null default 0 check(level between 0 and 5),
 attempts integer not null default 0, correct integer not null default 0,
 due_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(user_id,item_id)
);
create table if not exists public.quiz_attempts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 item_id text not null, category text not null, is_correct boolean not null, created_at timestamptz not null default now()
);
alter table public.lessons enable row level security;
alter table public.progress enable row level security;
alter table public.quiz_attempts enable row level security;
drop policy if exists lessons_read on public.lessons;
create policy lessons_read on public.lessons for select to authenticated using (true);
drop policy if exists progress_own on public.progress;
create policy progress_own on public.progress for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists attempts_own on public.quiz_attempts;
create policy attempts_own on public.quiz_attempts for select to authenticated using(auth.uid()=user_id);
create or replace function public.record_answer(p_item_id text,p_category text,p_correct boolean) returns void
language plpgsql security invoker set search_path=public as $$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Authentication required'; end if;
 insert into public.quiz_attempts(user_id,item_id,category,is_correct) values(uid,p_item_id,p_category,p_correct);
 insert into public.progress(user_id,item_id,category,level,attempts,correct,due_at)
 values(uid,p_item_id,p_category,case when p_correct then 1 else 0 end,1,case when p_correct then 1 else 0 end,now()+case when p_correct then interval '1 day' else interval '10 minutes' end)
 on conflict(user_id,item_id) do update set level=case when p_correct then least(progress.level+1,5) else greatest(progress.level-1,0) end,
 attempts=progress.attempts+1,correct=progress.correct+case when p_correct then 1 else 0 end,
 due_at=now()+case when not p_correct then interval '10 minutes' else (array[1,3,7,14,30])[least(progress.level+1,5)]*interval '1 day' end,updated_at=now();
end;$$;
drop policy if exists attempts_insert on public.quiz_attempts;
create policy attempts_insert on public.quiz_attempts for insert to authenticated with check(auth.uid()=user_id);
revoke all on function public.record_answer(text,text,boolean) from public;
grant execute on function public.record_answer(text,text,boolean) to authenticated;
