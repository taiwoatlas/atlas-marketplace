create table public.product_categories(id uuid primary key default gen_random_uuid(), parent_id uuid references public.product_categories, slug text not null unique, name text not null, sort int not null default 0);
create table public.category_attributes(id uuid primary key default gen_random_uuid(), category_id uuid not null references public.product_categories on delete cascade, key text not null, label text not null,
  data_type text not null check (data_type in ('number','text','enum')), unit text, options text[], required boolean not null default false, searchable boolean not null default false, sort int not null default 0, unique (category_id, key));
create table public.manufacturers(id uuid primary key default gen_random_uuid(), name text not null unique check (length(name) between 2 and 120), country_code char(2));
create table public.products(id uuid primary key default gen_random_uuid(), category_id uuid not null references public.product_categories, manufacturer_id uuid not null references public.manufacturers,
  model text not null check (length(model) between 1 and 120), description text, specs jsonb not null default '{}', status text not null default 'active' check (status in ('active','archived')),
  created_by uuid references public.profiles default auth.uid(), created_at timestamptz not null default now());
create unique index on public.products (manufacturer_id, lower(model));
create index on public.products (category_id);
create table public.product_offers(id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products, company_id uuid not null references public.companies, branch_id uuid not null references public.seller_branches,
  condition text not null check (condition in ('new','used','refurbished','reconditioned','ex_demo','rental')), price numeric(14,2) not null check (price > 0), currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  quantity int not null default 0 check (quantity >= 0), reserved int not null default 0, year_made int check (year_made between 1950 and 2100), hours_used int check (hours_used >= 0), warranty text, notes text,
  status text not null default 'draft' check (status in ('draft','pending_review','active','paused','out_of_stock','sold','rejected','archived')), stock_verified_at timestamptz, created_at timestamptz not null default now(),
  check (reserved >= 0 and reserved <= quantity));
create index on public.product_offers (product_id, status);
create index on public.product_offers (company_id);

create function public.guard_offer() returns trigger language plpgsql as $$
begin
  if public.branch_company(new.branch_id) is distinct from new.company_id then raise exception 'That branch does not belong to your business'; end if;
  if tg_op = 'UPDATE' and (new.product_id <> old.product_id or new.company_id <> old.company_id) then raise exception 'Product and business cannot be changed'; end if;
  if (tg_op = 'INSERT' or new.status <> old.status) and not public.is_staff('catalogue') then
    if new.status not in ('draft','pending_review','paused','archived','sold') then raise exception 'Only catalogue staff can activate or reject listings'; end if;
    if new.status = 'pending_review' and not exists (select 1 from public.companies c where c.id = new.company_id and c.verification_state = 'verified') then raise exception 'Your business must be verified first'; end if;
  end if;
  if tg_op = 'INSERT' or new.quantity <> old.quantity then new.stock_verified_at := now(); end if;
  return new;
end $$;
create trigger offers_guard before insert or update on public.product_offers for each row execute function public.guard_offer();

create view public.public_offers as select o.id, o.product_id, o.condition, o.price, o.currency, o.quantity - o.reserved as available, o.year_made, o.hours_used, o.warranty, o.stock_verified_at
  from public.product_offers o where o.status = 'active' and o.quantity - o.reserved > 0;

alter table public.product_categories enable row level security; alter table public.category_attributes enable row level security;
alter table public.manufacturers enable row level security; alter table public.products enable row level security; alter table public.product_offers enable row level security;
create policy cat_read on public.product_categories for select to anon, authenticated using (true);
create policy attr_read on public.category_attributes for select to anon, authenticated using (true);
create policy mfr_read on public.manufacturers for select to anon, authenticated using (true);
create policy prod_read on public.products for select to anon, authenticated using (status = 'active' or public.is_staff());
create policy cat_write on public.product_categories for all to authenticated using (public.is_staff('catalogue')) with check (public.is_staff('catalogue'));
create policy attr_write on public.category_attributes for all to authenticated using (public.is_staff('catalogue')) with check (public.is_staff('catalogue'));
create policy mfr_write on public.manufacturers for all to authenticated using (public.is_staff('catalogue')) with check (public.is_staff('catalogue'));
create policy prod_write on public.products for all to authenticated using (public.is_staff('catalogue')) with check (public.is_staff('catalogue'));
create policy offer_read on public.product_offers for select to authenticated using (public.member_role(company_id) is not null or public.is_staff());
create policy offer_insert on public.product_offers for insert to authenticated with check (coalesce(public.member_role(company_id) in ('owner','admin','sales_rep','inventory_manager'), false));
create policy offer_update on public.product_offers for update to authenticated using (coalesce(public.member_role(company_id) in ('owner','admin','sales_rep','inventory_manager'), false) or public.is_staff('catalogue'))
  with check (coalesce(public.member_role(company_id) in ('owner','admin','sales_rep','inventory_manager'), false) or public.is_staff('catalogue'));
grant select on public.product_categories, public.category_attributes, public.manufacturers, public.products, public.public_offers to anon, authenticated;
grant insert, update, delete on public.product_categories, public.category_attributes, public.manufacturers, public.products to authenticated;
grant select, insert, update on public.product_offers to authenticated;

insert into public.product_categories(slug, name, sort) values ('agricultural','Agricultural machinery',1), ('industrial','Industrial machinery',2), ('construction','Construction machinery',3);
insert into public.product_categories(parent_id, slug, name, sort)
select p.id, v.slug, v.name, v.sort from (values
 ('agricultural','power-tillers','Walk-behind power tillers',1), ('agricultural','two-wheel-tractors','Two-wheel tractors',2), ('agricultural','four-wheel-tractors','Four-wheel tractors',3), ('agricultural','combine-harvesters','Combine harvesters',4),
 ('agricultural','rice-harvesters','Rice harvesters',5), ('agricultural','threshers','Threshers',6), ('agricultural','seeders','Seeders',7), ('agricultural','planters','Planters',8), ('agricultural','cultivators','Cultivators',9),
 ('agricultural','ploughs','Ploughs',10), ('agricultural','sprayers','Sprayers',11), ('agricultural','irrigation','Irrigation equipment',12), ('agricultural','pumps','Pumps',13), ('agricultural','trailers','Agricultural trailers',14), ('agricultural','processing','Processing machinery',15),
 ('industrial','generators','Generators',1), ('industrial','compressors','Compressors',2), ('industrial','welding','Welding equipment',3), ('industrial','cnc','CNC machines',4), ('industrial','fabrication','Fabrication machinery',5),
 ('industrial','food-processing','Food processing machinery',6), ('industrial','packaging','Packaging equipment',7), ('industrial','industrial-pumps','Industrial pumps',8), ('industrial','hydraulics','Hydraulic systems',9), ('industrial','manufacturing','Manufacturing equipment',10),
 ('construction','excavators','Excavators',1), ('construction','bulldozers','Bulldozers',2), ('construction','wheel-loaders','Wheel loaders',3), ('construction','forklifts','Forklifts',4), ('construction','cranes','Cranes',5),
 ('construction','concrete-mixers','Concrete mixers',6), ('construction','road-rollers','Road rollers',7), ('construction','backhoe-loaders','Backhoe loaders',8)) v(parent, slug, name, sort)
join public.product_categories p on p.slug = v.parent;

insert into public.category_attributes(category_id, key, label, data_type, unit, options, required, searchable, sort)
select c.id, v.* from public.product_categories c cross join (values
 ('horsepower','Horsepower','number','hp',null::text[],true,true,1), ('fuel_type','Fuel type','enum',null,array['diesel','petrol','kerosene','electric'],true,true,2),
 ('transmission','Transmission','enum',null,array['gear','belt','hydrostatic'],false,false,3), ('working_width','Working width','number','cm',null,false,false,4), ('working_depth','Working depth','number','cm',null,false,false,5),
 ('gears','Number of gears','number',null,null,false,false,6), ('starting','Starting mechanism','enum',null,array['recoil','electric','both'],false,false,7), ('weight','Weight','number','kg',null,false,false,8),
 ('displacement','Engine displacement','number','cc',null,false,false,9), ('attachments','Attachments','text',null,null,false,false,10)) v(key,label,data_type,unit,options,required,searchable,sort)
where c.slug = 'power-tillers';
insert into public.category_attributes(category_id, key, label, data_type, unit, options, required, searchable, sort)
select c.id, v.* from public.product_categories c cross join (values
 ('horsepower','Horsepower','number','hp',null::text[],true,true,1), ('drive','Drive configuration','enum',null,array['2wd','4wd'],false,true,2),
 ('transmission','Transmission','enum',null,array['manual','synchro','hydrostatic','powershift'],false,false,3), ('fuel_type','Fuel type','enum',null,array['diesel','petrol'],true,true,4),
 ('fuel_capacity','Fuel capacity','number','L',null,false,false,5), ('lift_capacity','Lift capacity','number','kg',null,false,false,6), ('pto','PTO specification','text',null,null,false,false,7), ('weight','Operating weight','number','kg',null,false,false,8)) v(key,label,data_type,unit,options,required,searchable,sort)
where c.slug in ('two-wheel-tractors','four-wheel-tractors');
insert into public.category_attributes(category_id, key, label, data_type, unit, options, required, searchable, sort)
select c.id, v.* from public.product_categories c cross join (values
 ('rated_output','Rated output','number','kW',null::text[],true,true,1), ('max_output','Maximum output','number','kW',null,false,false,2), ('voltage','Voltage','number','V',null,false,false,3), ('frequency','Frequency','number','Hz',null,false,false,4),
 ('fuel_type','Fuel type','enum',null,array['diesel','petrol','gas'],true,true,5), ('cooling','Cooling','enum',null,array['air','liquid'],false,false,6), ('starting','Starting mechanism','enum',null,array['recoil','electric','both'],false,false,7),
 ('phase','Phase','enum',null,array['single','three'],false,true,8)) v(key,label,data_type,unit,options,required,searchable,sort)
where c.slug = 'generators';
