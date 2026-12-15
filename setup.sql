-- Class portal: full database setup (safe to run more than once)
-- Supabase dashboard > SQL Editor > New query > paste > Run

-- ───────── Tables ─────────
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create unique index if not exists one_admin_only on public.admins ((true));   -- at most ONE admin, ever

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  zoom_id text not null,
  topic text not null,
  start_time timestamptz,
  duration int not null default 60,
  passcode text,
  join_url text not null,
  start_url text,                      -- host link: teacher-only
  created_at timestamptz default now()
);

create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  live_title text default 'Live class',
  live_link text,
  live_schedule text,
  live_active boolean not null default false,
  announcement text,
  updated_at timestamptz default now(),
  live_meeting_id uuid references public.meetings(id) on delete set null
);
insert into public.site_settings (id) values (1) on conflict do nothing;

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  url text not null,
  position int not null default 0,
  published boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.students (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  login text not null unique,
  created_at timestamptz default now()
);

-- the edge function writes an email here for a moment so the sign-up gate lets that one student through
create table if not exists public.student_invites (email text primary key, created_at timestamptz default now());

-- ───────── Helper ─────────
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ───────── Sign-up gate: no random sign-ups, ever ─────────
-- Allowed: the teacher email (once), or a student invited by the teacher's edge function.
create or replace function public.gate_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'dr3amy@d4rkz.qzz.io' then
    if exists (select 1 from public.admins) then raise exception 'The admin account already exists.'; end if;
    return new;
  end if;
  if exists (select 1 from public.student_invites where email = lower(new.email)) then return new; end if;
  raise exception 'Sign-ups are closed.';
end $$;
drop trigger if exists gate_signup on auth.users;
create trigger gate_signup before insert on auth.users for each row execute function public.gate_signup();

create or replace function public.register_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) = 'dr3amy@d4rkz.qzz.io' then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists register_admin on auth.users;
create trigger register_admin after insert on auth.users for each row execute function public.register_admin();

-- ───────── Row level security: everything needs a login ─────────
alter table public.admins enable row level security;
alter table public.site_settings enable row level security;
alter table public.videos enable row level security;
alter table public.meetings enable row level security;
alter table public.students enable row level security;
alter table public.student_invites enable row level security;

drop policy if exists "admin reads self" on public.admins;
create policy "admin reads self" on public.admins for select using (user_id = auth.uid());

drop policy if exists "signed-in read settings" on public.site_settings;
create policy "signed-in read settings" on public.site_settings for select to authenticated using (true);
drop policy if exists "admin updates settings" on public.site_settings;
create policy "admin updates settings" on public.site_settings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "signed-in read videos" on public.videos;
create policy "signed-in read videos" on public.videos for select to authenticated using (published or public.is_admin());
drop policy if exists "admin inserts videos" on public.videos;
create policy "admin inserts videos" on public.videos for insert with check (public.is_admin());
drop policy if exists "admin updates videos" on public.videos;
create policy "admin updates videos" on public.videos for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes videos" on public.videos;
create policy "admin deletes videos" on public.videos for delete using (public.is_admin());

drop policy if exists "admin reads meetings" on public.meetings;
create policy "admin reads meetings" on public.meetings for select to authenticated using (public.is_admin());

drop policy if exists "admin reads students" on public.students;
create policy "admin reads students" on public.students for select using (public.is_admin());
drop policy if exists "student reads self" on public.students;
create policy "student reads self" on public.students for select using (user_id = auth.uid());
-- student_invites: RLS on, no policies = only the service role (edge function) can touch it

-- ───────── Grants ─────────
revoke all on public.admins, public.students, public.meetings, public.student_invites from anon;
revoke all on public.student_invites from authenticated;
revoke select on public.site_settings, public.videos from anon;
grant select on public.admins, public.students, public.meetings to authenticated;
grant select on public.site_settings, public.videos to authenticated;
grant update on public.site_settings to authenticated;
grant insert, update, delete on public.videos to authenticated;

revoke execute on function public.gate_signup() from public, anon, authenticated;
revoke execute on function public.register_admin() from public, anon, authenticated;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
