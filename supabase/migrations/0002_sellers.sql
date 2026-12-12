alter table public.companies add column registration_number text, add column business_address text, add column phone text,
  add column website text, add column description text, add column rep_name text, add column years_operating int check (years_operating between 0 and 200);

create table public.seller_branches(
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies on delete cascade,
  name text not null check (length(name) between 2 and 120),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  state text, city text not null, address text not null,
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  phone text, opening_hours text, delivery_coverage text,
  created_at timestamptz not null default now(),
  unique (company_id, name));
create index on public.seller_branches (company_id);
create table public.branch_staff(
  branch_id uuid not null references public.seller_branches on delete cascade,
  profile_id uuid not null references public.profiles on delete cascade,
  primary key (branch_id, profile_id));
create table public.verification_events(
  id bigint generated always as identity primary key,
  company_id uuid not null references public.companies on delete cascade,
  from_state text, to_state text not null, actor uuid, at timestamptz not null default now());

create function public.branch_company(bid uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select company_id from public.seller_branches where id = bid $$;
create function public.can_manage_branch(bid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.member_role(public.branch_company(bid)) in ('owner','admin'), false)
      or exists (select 1 from public.branch_staff s where s.branch_id = bid and s.profile_id = auth.uid()) $$;
create function public.shares_company(pid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.company_members a join public.company_members b on a.company_id = b.company_id
                 where a.profile_id = auth.uid() and b.profile_id = pid) $$;

create or replace function public.lock_company_fields() returns trigger language plpgsql as $$
begin
  if new.created_by <> old.created_by then raise exception 'created_by is fixed'; end if;
  if new.verification_state <> old.verification_state and not public.is_staff('verification') then
    if not coalesce(public.member_role(old.id) in ('owner','admin'), false) or old.verification_state not in ('incomplete','rejected') or new.verification_state <> 'submitted' then
      raise exception 'You cannot change the verification status';
    end if;
    if coalesce(new.registration_number,'') = '' or coalesce(new.business_address,'') = '' or coalesce(new.phone,'') = ''
       or not exists (select 1 from public.seller_branches b where b.company_id = new.id) then
      raise exception 'Add the registration number, business address, phone and at least one branch first';
    end if;
  end if;
  return new;
end $$;
create function public.log_company_state() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.verification_events(company_id, from_state, to_state, actor) values (new.id, old.verification_state, new.verification_state, auth.uid());
  insert into public.audit_logs(actor, action, entity, entity_id, detail) values (auth.uid(), 'company.verification', 'companies', new.id::text, jsonb_build_object('from', old.verification_state, 'to', new.verification_state));
  return new;
end $$;
create trigger companies_log after update on public.companies for each row when (old.verification_state is distinct from new.verification_state) execute function public.log_company_state();

create function public.add_member_by_email(p_company uuid, p_email text, p_role public.company_role) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid;
begin
  if coalesce(public.member_role(p_company), 'sales_rep') <> 'owner' then raise exception 'Only the owner can add team members'; end if;
  if p_role = 'owner' then raise exception 'There can be only one owner for now'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'No registered user has that email. Ask them to register first.'; end if;
  insert into public.company_members(company_id, profile_id, role) values (p_company, uid, p_role) on conflict (company_id, profile_id) do update set role = excluded.role;
  insert into public.audit_logs(actor, action, entity, entity_id, detail) values (auth.uid(), 'member.add', 'companies', p_company::text, jsonb_build_object('member', uid, 'role', p_role));
end $$;
revoke execute on function public.add_member_by_email(uuid, text, public.company_role) from public, anon;
grant execute on function public.add_member_by_email(uuid, text, public.company_role) to authenticated;

alter table public.seller_branches enable row level security;
alter table public.branch_staff enable row level security;
alter table public.verification_events enable row level security;
create policy branches_read on public.seller_branches for select to authenticated using (public.can_manage_branch(id) or public.is_staff());
create policy branches_insert on public.seller_branches for insert to authenticated with check (coalesce(public.member_role(company_id) in ('owner','admin'), false));
create policy branches_update on public.seller_branches for update to authenticated using (public.can_manage_branch(id)) with check (public.can_manage_branch(id));
create policy branches_delete on public.seller_branches for delete to authenticated using (coalesce(public.member_role(company_id) in ('owner','admin'), false));
create policy bstaff_read on public.branch_staff for select to authenticated using (profile_id = auth.uid() or public.can_manage_branch(branch_id) or public.is_staff());
create policy bstaff_write on public.branch_staff for all to authenticated using (coalesce(public.member_role(public.branch_company(branch_id)) in ('owner','admin'), false)) with check (coalesce(public.member_role(public.branch_company(branch_id)) in ('owner','admin'), false));
create policy vevents_read on public.verification_events for select to authenticated using (public.member_role(company_id) is not null or public.is_staff());
create policy companies_staff_update on public.companies for update to authenticated using (public.is_staff('verification')) with check (public.is_staff('verification'));
create policy profiles_teammates on public.profiles for select to authenticated using (public.shares_company(id));
grant select, insert, update, delete on public.seller_branches, public.branch_staff to authenticated;
grant select on public.verification_events to authenticated;
