begin;

create table public.tj_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 90),
  description text not null default '' check (char_length(description) <= 400),
  sort_order integer not null default 0 check (sort_order between 0 and 100000),
  is_active boolean not null default true,
  revision bigint not null default 0
);
create unique index tj_category_name on public.tj_categories (lower(trim(name)));
insert into public.tj_categories (id,name,sort_order) values
  ('11111111-0000-4000-8000-000000000001','زعفران',10),
  ('11111111-0000-4000-8000-000000000002','عناب',20),
  ('11111111-0000-4000-8000-000000000003','پسته',30),
  ('11111111-0000-4000-8000-000000000004','زرشک',40);

alter table public.tj_products
  add column editor_id uuid not null default gen_random_uuid() unique,
  add column category_id uuid references public.tj_categories(id) on delete restrict,
  add column description text not null default '' check (char_length(description) <= 800),
  add column pack text not null default '' check (char_length(pack) <= 50),
  add column discount_price integer check (discount_price > 0 and discount_price < price),
  add column image_path text check (image_path ~ '^(products/[0-9a-f-]{36}|sample/(saffron|jujube|pistachio|barberry))[.]webp$'),
  add column sort_order integer not null default 0 check (sort_order between 0 and 100000),
  add column is_active boolean not null default true,
  add column is_available boolean not null default true,
  add column is_featured boolean not null default false,
  add column revision bigint not null default 0;

update public.tj_products p set
  title=seed.title, category_id=('11111111-0000-4000-8000-'||lpad(seed.category::text,12,'0'))::uuid,
  description=seed.description, pack=seed.pack, image_path='sample/'||seed.photo||'.webp',
  sort_order=(p.id-1)*10, is_featured=p.id=1
from (values
  (1,1,'زعفران دستهٔ سرایان','saffron','۱ گرم','رشته‌های سرخ زعفران در کنار بخش روشن خامه، به شکل دسته‌های کوچک. برای دم‌کردن، رشته‌ها را اندکی بسایید و در ظرف دربسته نگه دارید.'),
  (2,1,'زعفران دستهٔ سرایان','saffron','۵ گرم','رشته‌های سرخ زعفران در کنار بخش روشن خامه، به شکل دسته‌های کوچک. برای دم‌کردن، رشته‌ها را اندکی بسایید و در ظرف دربسته نگه دارید.'),
  (3,2,'عناب خراسان جنوبی','jujube','۲۵۰ گرم','عناب خشک برای میان‌وعده یا دم‌نوش. پیش از مصرف بشویید و هسته را جدا کنید.'),
  (4,2,'عناب خراسان جنوبی','jujube','۵۰۰ گرم','عناب خشک برای میان‌وعده یا دم‌نوش. پیش از مصرف بشویید و هسته را جدا کنید.'),
  (5,3,'پستهٔ اکبری','pistachio','۲۵۰ گرم','پستهٔ پوست‌دار برای پذیرایی و آجیل. برای حفظ طعم، بسته را در جای خشک و خنک نگه دارید.'),
  (6,3,'پستهٔ اکبری','pistachio','۵۰۰ گرم','پستهٔ پوست‌دار برای پذیرایی و آجیل. برای حفظ طعم، بسته را در جای خشک و خنک نگه دارید.'),
  (7,4,'زرشک پفکی','barberry','۲۵۰ گرم','زرشک خشک برای زرشک‌پلو و ته‌چین. هنگام تفت دادن، حرارت را کم نگه دارید.'),
  (8,4,'زرشک پفکی','barberry','۵۰۰ گرم','زرشک خشک برای زرشک‌پلو و ته‌چین. هنگام تفت دادن، حرارت را کم نگه دارید.')
) as seed(id,category,title,photo,pack,description) where p.id=seed.id;

alter table public.tj_products alter column category_id set not null,
  alter column id add generated always as identity,
  add constraint tj_product_title check (char_length(trim(title)) between 1 and 120),
  add constraint tj_product_pack check (char_length(trim(pack)) between 1 and 50);
select setval(pg_get_serial_sequence('public.tj_products','id'), coalesce(max(id)+1,1), false)
from public.tj_products;
create unique index tj_product_package on public.tj_products (category_id,lower(trim(title)),lower(trim(pack)));

alter table public.tj_settings
  add column if not exists name text not null default 'تیشتاج',
  add column if not exists description text not null default 'زعفران اصل سرایان و محصولات خراسان جنوبی، بی‌واسطه از مزرعه تا سفرهٔ شما.',
  add column if not exists opening_hours text not null default '',
  add column if not exists phone text not null default '',
  add column if not exists address text not null default 'سرایان، میدان قدس، خیابان امام خمینی',
  add column if not exists instagram_url text,
  add column if not exists map_url text,
  add column if not exists public_menu_url text,
  add column if not exists revision bigint not null default 0,
  add column if not exists logo_path text,
  add column if not exists cover_path text,
  alter column shipping drop not null;
alter table public.tj_settings
  drop constraint if exists tj_settings_logo_path_check,
  drop constraint if exists tj_settings_cover_path_check,
  add constraint tj_logo_path check (logo_path ~ '^cafe/[0-9a-f-]{36}[.]webp$' or
    (length(logo_path)<=150000 and logo_path ~ '^data:image/webp;base64,[A-Za-z0-9+/]+={0,2}$')),
  add constraint tj_cover_path check (cover_path ~ '^cafe/[0-9a-f-]{36}[.]webp$' or
    (length(cover_path)<=300000 and cover_path ~ '^data:image/webp;base64,[A-Za-z0-9+/]+={0,2}$'));

create or replace function tishtaj_private.settings_revision() returns trigger
language plpgsql set search_path='' as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke execute on function tishtaj_private.settings_revision() from public,anon,authenticated;
create or replace trigger tj_settings_revision before update on public.tj_settings
  for each row execute function tishtaj_private.settings_revision();
create trigger tj_product_edit_revision before update on public.tj_products
  for each row execute function tishtaj_private.settings_revision();
create trigger tj_category_edit_revision before update on public.tj_categories
  for each row execute function tishtaj_private.settings_revision();

alter table public.tj_categories enable row level security;
revoke all on public.tj_categories from public,anon,authenticated;
grant select on public.tj_categories to anon,authenticated;
grant insert (id,name,description,sort_order,is_active), update (name,description,sort_order,is_active), delete
  on public.tj_categories to authenticated;
create policy tj_visible_categories on public.tj_categories for select to anon,authenticated using (is_active);
create policy tj_manage_categories on public.tj_categories for all to authenticated
  using ((select public.tj_manager())) with check ((select public.tj_manager()));
drop policy catalog on public.tj_products;
create policy catalog on public.tj_products for select to anon,authenticated using (
  is_active and exists(select 1 from public.tj_categories c where c.id=category_id and c.is_active)
);
create policy tj_manage_products on public.tj_products for all to authenticated
  using ((select public.tj_manager())) with check ((select public.tj_manager()));
grant insert (editor_id,category_id,title,description,pack,price,discount_price,stock,image_path,sort_order,is_active,is_available,is_featured),
  update (category_id,title,description,pack,price,discount_price,stock,image_path,sort_order,is_active,is_available,is_featured), delete
  on public.tj_products to authenticated;
grant update (accepting,shipping,name,description,opening_hours,phone,address,instagram_url,map_url,public_menu_url,logo_path,cover_path)
  on public.tj_settings to authenticated;

create function tishtaj_private.protect_order_products() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (select public.tj_manager()) is not true then
    raise exception 'not a manager' using errcode='42501';
  end if;
  if exists(select 1 from public.tj_orders
    where status not in ('تحویل شده','لغو شده')
      and items @> jsonb_build_array(jsonb_build_object('id',old.id))) then
    raise exception 'product belongs to an open order' using errcode='23503';
  end if;
  return old;
end;
$$;
revoke execute on function tishtaj_private.protect_order_products() from public,anon,authenticated;
create trigger tj_protect_order_products before delete on public.tj_products
  for each row execute function tishtaj_private.protect_order_products();

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('tishtaj-images','tishtaj-images',true,2097152,array['image/webp']);
create policy tj_image_select on storage.objects for select to authenticated
  using (bucket_id='tishtaj-images' and (select public.tj_manager()));
create policy tj_image_insert on storage.objects for insert to authenticated
  with check (bucket_id='tishtaj-images' and (select public.tj_manager()) and name ~ '^(products|cafe)/[0-9a-f-]{36}[.]webp$');
create policy tj_image_delete on storage.objects for delete to authenticated using (
  bucket_id='tishtaj-images' and (select public.tj_manager())
  and not exists(select 1 from public.tj_products p where p.image_path=storage.objects.name)
  and not exists(select 1 from public.tj_settings s where storage.objects.name in (s.logo_path,s.cover_path))
);

alter table public.tj_orders alter column shipping drop not null;
grant update (shipping) on public.tj_orders to authenticated;
create function tishtaj_private.order_shipping() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.shipping is distinct from old.shipping then
    if old.shipping is not null or old.status in ('ارسال شده','تحویل شده','لغو شده')
      or new.shipping is null or new.shipping not between 0 and 99999999 then
      raise exception 'invalid shipping' using errcode='23514';
    end if;
    new.total := old.total + new.shipping;
  end if;
  if new.shipping is null and new.status not in ('جدید','لغو شده') then
    raise exception 'shipping required' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke execute on function tishtaj_private.order_shipping() from public,anon,authenticated;
create trigger tj_order_shipping before update on public.tj_orders
  for each row execute function tishtaj_private.order_shipping();

create or replace function public.tj_checkout(ticket uuid,buyer text,mobile text,destination text,basket jsonb,fee int)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  item record;
  product public.tj_products;
  lines jsonb := '[]';
  amount bigint := coalesce(fee,0);
begin
  if ticket is null or buyer is null or mobile is null or destination is null
    or length(trim(buyer)) not between 3 and 80 or mobile !~ '^09[0-9]{9}$'
    or length(trim(destination)) not between 10 and 500
    or jsonb_typeof(basket) is distinct from 'array' then raise exception 'invalid'; end if;
  if jsonb_array_length(basket) not between 1 and 40 then raise exception 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtext(ticket::text));
  if exists(select 1 from public.tj_orders where code=ticket and phone=mobile) then return ticket; end if;
  perform 1 from public.tj_settings where accepting and shipping is not distinct from fee for share;
  if not found then raise exception 'closed'; end if;
  for item in select * from jsonb_to_recordset(basket) as j(id int,qty int,price int) order by id loop
    if item.qty is null or item.qty not between 1 and 99
      or lines @> jsonb_build_array(jsonb_build_object('id',item.id)) then raise exception 'bad quantity'; end if;
    update public.tj_products p set stock=p.stock-item.qty
    where p.id=item.id and p.stock>=item.qty and coalesce(p.discount_price,p.price)=item.price
      and p.is_active and p.is_available
      and exists(select 1 from public.tj_categories c where c.id=p.category_id and c.is_active)
    returning p.* into product;
    if not found then raise exception 'changed'; end if;
    amount := amount + item.price::bigint*item.qty;
    lines := lines||jsonb_build_object('id',product.id,'title',product.title||'، '||product.pack,'qty',item.qty,'price',item.price);
  end loop;
  insert into public.tj_orders(code,customer,phone,address,items,total,shipping)
  values(ticket,trim(buyer),mobile,trim(destination),lines,amount,fee);
  return ticket;
end;
$$;
create or replace function public.tj_track(ticket uuid,mobile text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('status',status,'postal',postal,'total',total,'shipping',shipping)
  from public.tj_orders where code=ticket and phone=mobile
$$;
notify pgrst, 'reload schema';
commit;
