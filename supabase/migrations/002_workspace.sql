create table if not exists public.learner_cards (
 user_id uuid references auth.users on delete cascade not null,
 item text not null, kind text not null check (kind in ('favorite','complete')),
 created_at timestamptz not null default now(), primary key(user_id,item,kind)
);
alter table public.learner_cards enable row level security;
create policy own_cards on public.learner_cards for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create table public.learner_settings (
 user_id uuid primary key references auth.users on delete cascade,
 speed numeric not null default 1 check(speed in (0.5,0.75,1,1.25)),
 dark boolean not null default false, goal int not null default 10 check(goal between 1 and 100)
);
alter table public.learner_settings enable row level security;
create policy own_settings on public.learner_settings for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create table public.api_usage (
 user_id uuid references auth.users on delete cascade, day date not null, calls int not null default 0,
 primary key(user_id,day)
);
alter table public.api_usage enable row level security;
create function public.reserve_tutor_call() returns boolean language plpgsql security definer set search_path='' as $$
declare consumed int;
begin
 if auth.uid() is null then return false; end if;
 insert into public.api_usage as u values(auth.uid(),(now() at time zone 'Asia/Seoul')::date,1)
 on conflict(user_id,day) do update set calls=u.calls+1 where u.calls<20 returning calls into consumed;
 return consumed is not null;
end;$$;
revoke all on function public.reserve_tutor_call() from public,anon;
grant execute on function public.reserve_tutor_call() to authenticated;
create table public.generation_logs (
 id uuid primary key default gen_random_uuid(), day date not null, started_at timestamptz not null default now(),
 status text not null check(status in ('running','created','failed','already_exists')),
 tokens jsonb, detail text
);
alter table public.generation_logs enable row level security;
create unique index generation_active on public.generation_logs(day) where status='running';
create table public.content_revisions (
 id bigint generated always as identity primary key, lesson_date date not null,
 changed_at timestamptz not null default now(), previous_content jsonb not null
);
alter table public.content_revisions enable row level security;
create function public.archive_lesson() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.content_revisions(lesson_date,previous_content) values(old.lesson_date,old.content);
 if tg_op='DELETE' then return old; end if;
 return new;
end;$$;
create trigger archive_changes before update or delete on public.lessons for each row execute function public.archive_lesson();
