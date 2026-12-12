-- ATLAS Phase 1: identity, companies, staff roles, audit log, row level security.
create extension if not exists postgis;
create type public.account_type as enum ('buyer','seller');
create type public.company_role as enum ('owner','admin','branch_manager','sales_rep','inventory_manager','finance_officer');
create type public.staff_role as enum ('super_admin','operations','verification','catalogue','finance','support','moderator');

create table public.profiles(
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '' check (length(full_name) <= 120),
  account_type public.account_type not null default 'buyer',
  created_at timestamptz not null default now());
create table public.staff_roles(
  profile_id uuid not null references public.profiles on delete cascade,
  role public.staff_role not null,
  granted_by uuid references public.profiles,
  created_at timestamptz not null default now(),
  primary key (profile_id, role));
create table public.companies(
  id uuid primary key default gen_random_uuid(),
  legal_name text not null check (length(legal_name) between 2 and 200),
  trading_name text check (length(trading_name) <= 200),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  verification_state text not null default 'incomplete' check (verification_state in ('incomplete','submitted','under_review','verified','rejected','suspended')),
  created_by uuid not null references public.profiles,
  created_at timestamptz not null default now());
create table public.company_members(
  company_id uuid not null references public.companies on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  role public.company_role not null,
  created_at timestamptz not null default now(),
  primary key (company_id, profile_id));
create index on public.company_members (profile_id);
create table public.audit_logs(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid, action text not null, entity text not null, entity_id text, detail jsonb);

-- Helpers. security definer with an empty search_path so policies cannot recurse or be hijacked.
create function public.is_staff(r public.staff_role default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_roles s where s.profile_id = auth.uid() and (r is null or s.role = r or s.role = 'super_admin')) $$;
create function public.member_role(cid uuid) returns public.company_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.company_members m where m.company_id = cid and m.profile_id = auth.uid() $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, account_type)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'full_name',''),120),
          case when new.raw_user_meta_data->>'account_type' = 'seller' then 'seller'::public.account_type else 'buyer'::public.account_type end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.lock_profile_fields() returns trigger language plpgsql as $$
begin
  if new.account_type <> old.account_type or new.id <> old.id then raise exception 'account_type cannot be changed'; end if;
  return new;
end $$;
create trigger profiles_lock before update on public.profiles for each row execute function public.lock_profile_fields();

create function public.lock_company_fields() returns trigger language plpgsql as $$
begin
  if new.verification_state <> old.verification_state and not public.is_staff('verification') then raise exception 'only verification staff can change verification_state'; end if;
  if new.created_by <> old.created_by then raise exception 'created_by is fixed'; end if;
  return new;
end $$;
create trigger companies_lock before update on public.companies for each row execute function public.lock_company_fields();

create function public.create_company(p_legal text, p_trading text, p_country text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and account_type = 'seller') then raise exception 'seller account required'; end if;
  insert into public.companies (legal_name, trading_name, country_code, created_by)
    values (trim(p_legal), nullif(trim(p_trading),''), upper(p_country), auth.uid()) returning id into cid;
  insert into public.company_members (company_id, profile_id, role) values (cid, auth.uid(), 'owner');
  insert into public.audit_logs (actor, action, entity, entity_id) values (auth.uid(), 'company.create', 'companies', cid::text);
  return cid;
end $$;
revoke execute on function public.create_company(text,text,text) from public, anon;
grant execute on function public.create_company(text,text,text) to authenticated;

alter table public.profiles enable row level security;
alter table public.staff_roles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy staff_read on public.staff_roles for select to authenticated using (profile_id = auth.uid() or public.is_staff('super_admin'));
create policy staff_write on public.staff_roles for all to authenticated using (public.is_staff('super_admin')) with check (public.is_staff('super_admin'));
create policy companies_read on public.companies for select to authenticated using (public.member_role(id) is not null or public.is_staff());
create policy companies_update on public.companies for update to authenticated using (public.member_role(id) in ('owner','admin')) with check (public.member_role(id) in ('owner','admin'));
create policy members_read on public.company_members for select to authenticated using (profile_id = auth.uid() or public.member_role(company_id) is not null or public.is_staff());
create policy members_write on public.company_members for all to authenticated using (public.member_role(company_id) = 'owner') with check (public.member_role(company_id) = 'owner');
create policy audit_read on public.audit_logs for select to authenticated using (public.is_staff('super_admin'));

-- Explicit API permissions (needed when "Grant API access to new tables automatically" is off). RLS above still decides which rows.
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.staff_roles to authenticated;
grant select, update on public.companies to authenticated;
grant select, insert, update, delete on public.company_members to authenticated;
grant select on public.audit_logs to authenticated;
