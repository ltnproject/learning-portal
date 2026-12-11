-- Run once in Supabase: SQL Editor > New query > paste > Run

-- ───────── Tables ─────────
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
-- guarantees at most ONE admin row, ever
create unique index if not exists one_admin_only on public.admins ((true));

create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  live_title text default 'Live class',
  live_link text,
  live_schedule text,
  live_active boolean not null default false,
  announcement text,
  updated_at timestamptz default now()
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

-- ───────── Admin helper ─────────
create or replace function public.is_admin()
returns boolean language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ───────── Sign-up gate: only the teacher email, only once ─────────
create or replace function public.gate_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if lower(new.email) <> 'dr3amy@d4rkz.qzz.io' then
    raise exception 'Sign-ups are closed.';
  end if;
  if exists (select 1 from public.admins) then
    raise exception 'The admin account already exists.';
  end if;
  return new;
end $$;

drop trigger if exists gate_signup on auth.users;
create trigger gate_signup before insert on auth.users
  for each row execute function public.gate_signup();

create or replace function public.register_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.admins (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists register_admin on auth.users;
create trigger register_admin after insert on auth.users
  for each row execute function public.register_admin();

-- ───────── Row level security ─────────
alter table public.admins enable row level security;
alter table public.site_settings enable row level security;
alter table public.videos enable row level security;

drop policy if exists "admin reads self" on public.admins;
create policy "admin reads self" on public.admins for select using (user_id = auth.uid());

drop policy if exists "anyone reads settings" on public.site_settings;
create policy "anyone reads settings" on public.site_settings for select using (true);
drop policy if exists "admin updates settings" on public.site_settings;
create policy "admin updates settings" on public.site_settings for update
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "anyone reads published videos" on public.videos;
create policy "anyone reads published videos" on public.videos for select
  using (published or public.is_admin());
drop policy if exists "admin inserts videos" on public.videos;
create policy "admin inserts videos" on public.videos for insert with check (public.is_admin());
drop policy if exists "admin updates videos" on public.videos;
create policy "admin updates videos" on public.videos for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin deletes videos" on public.videos;
create policy "admin deletes videos" on public.videos for delete using (public.is_admin());

-- ───────── Grants ─────────
revoke all on public.admins from anon;
grant select on public.admins to authenticated;
grant select on public.site_settings, public.videos to anon, authenticated;
grant update on public.site_settings to authenticated;
grant insert, update, delete on public.videos to authenticated;

-- Lock down helper functions (is_admin must stay callable by anon: the videos read policy calls it)
revoke execute on function public.gate_signup() from public, anon, authenticated;
revoke execute on function public.register_admin() from public, anon, authenticated;
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
