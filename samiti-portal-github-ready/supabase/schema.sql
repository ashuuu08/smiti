-- Run once in Supabase > SQL Editor.
create sequence if not exists public.member_number_seq start 1001;

create table if not exists public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  member_no text unique not null,
  full_name text not null,
  email text not null,
  phone text not null,
  village text not null,
  address text default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- Create a member record automatically after Supabase Auth signup.
create or replace function public.handle_new_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.members (id, member_no, full_name, email, phone, village, address)
  values (
    new.id,
    'SM-' || lpad(nextval('public.member_number_seq'::regclass)::text, 5, '0'),
    coalesce(new.raw_user_meta_data->>'full_name', 'Member'),
    new.email,
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'village', ''),
    coalesce(new.raw_user_meta_data->>'address', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_samiti on auth.users;
create trigger on_auth_user_created_samiti
after insert on auth.users
for each row execute procedure public.handle_new_member();

-- SECURITY DEFINER helper avoids recursive RLS checks on members.
create or replace function public.is_samiti_admin()
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.members
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.members enable row level security;
alter table public.announcements enable row level security;

drop policy if exists "member can read own profile" on public.members;
create policy "member can read own profile"
on public.members for select to authenticated
using (id = (select auth.uid()));

drop policy if exists "admin can read all members" on public.members;
create policy "admin can read all members"
on public.members for select to authenticated
using (public.is_samiti_admin());

drop policy if exists "admin can update members" on public.members;
create policy "admin can update members"
on public.members for update to authenticated
using (public.is_samiti_admin())
with check (public.is_samiti_admin());

drop policy if exists "authenticated can read notices" on public.announcements;
create policy "authenticated can read notices"
on public.announcements for select to authenticated
using (true);

drop policy if exists "admin can publish notices" on public.announcements;
create policy "admin can publish notices"
on public.announcements for insert to authenticated
with check (public.is_samiti_admin());

-- After registering your own account, run this query once to make yourself admin.
-- Replace the email with the email you used to register:
-- update public.members set role = 'admin', status = 'approved' where email = 'your-email@example.com';
