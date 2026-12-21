begin;
create schema tishtaj_private;
revoke all on schema tishtaj_private from public,anon,authenticated;
create table tishtaj_private.managers(uid uuid primary key references auth.users on delete cascade);
alter table tishtaj_private.managers enable row level security;
-- After verifying an Auth user, grant access from SQL Editor only:
-- insert into tishtaj_private.managers values ('VERIFIED-AUTH-UUID');
create function public.tj_manager() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from tishtaj_private.managers where uid=auth.uid())
$$;
revoke all on function public.tj_manager() from public,anon;
grant execute on function public.tj_manager() to authenticated;
create table public.tj_products(id int primary key, title text not null, price int not null check(price between 1 and 999999999), stock int not null check(stock between 0 and 100000));
insert into public.tj_products values
(1,'زعفران ۱ گرم',205000,12),(2,'زعفران ۵ گرم',1080000,12),
(3,'عناب ۲۵۰ گرم',135000,12),(4,'عناب ۵۰۰ گرم',255000,12),
(5,'پسته ۲۵۰ گرم',480000,12),(6,'پسته ۵۰۰ گرم',920000,12),
(7,'زرشک ۲۵۰ گرم',165000,12),(8,'زرشک ۵۰۰ گرم',315000,0);
create table public.tj_settings(id boolean primary key check(id), accepting boolean not null default false, shipping int not null check(shipping between 0 and 99999999));
insert into public.tj_settings values(true,false,65000);
create table public.tj_orders(code uuid primary key, created_at timestamptz not null default now(), customer text not null, phone text not null, address text not null, items jsonb not null, total bigint not null, shipping int not null, status text not null default 'جدید' check(status in ('جدید','تأیید شده','در حال آماده‌سازی','ارسال شده','تحویل شده','لغو شده')), postal text not null default '' check(length(postal)<=60));
alter table public.tj_orders enable row level security;
alter table public.tj_products enable row level security;
alter table public.tj_settings enable row level security;
revoke all on public.tj_orders,public.tj_products,public.tj_settings from anon,authenticated,public;
grant select on public.tj_products,public.tj_settings to anon,authenticated;
grant select,update(status,postal) on public.tj_orders to authenticated;
grant update(price,stock) on public.tj_products to authenticated;
grant update(accepting,shipping) on public.tj_settings to authenticated;
create policy catalog on public.tj_products for select using(true);
create policy settings on public.tj_settings for select using(true);
create policy edit on public.tj_products for update to authenticated using(public.tj_manager());
create policy edit on public.tj_settings for update to authenticated using(public.tj_manager());
create policy orders on public.tj_orders for all to authenticated using(public.tj_manager());
create function tishtaj_private.cancel_order() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.status='لغو شده' and new.status<>old.status then raise exception 'cancelled'; end if;
 if new.status='لغو شده' and old.status<>new.status then
 update public.tj_products p set stock=p.stock+j.qty from jsonb_to_recordset(old.items) as j(id int,qty int) where p.id=j.id;
 end if;
 return new;
end $$;
create trigger tj_cancel before update on public.tj_orders for each row execute function tishtaj_private.cancel_order();
create function public.tj_checkout(ticket uuid,buyer text,mobile text,destination text,basket jsonb,fee int) returns uuid language plpgsql security definer set search_path='' as $$
declare r record; p public.tj_products; lines jsonb:='[]'; amount bigint:=fee;
begin
 if ticket is null or buyer is null or mobile is null or destination is null or fee is null or length(trim(buyer)) not between 3 and 80 or mobile !~ '^09[0-9]{9}$' or length(trim(destination)) not between 10 and 500 or basket is null or jsonb_array_length(basket) not between 1 and 8 then raise exception 'invalid'; end if;
 perform pg_advisory_xact_lock(hashtext(ticket::text));
 if exists(select from public.tj_orders where code=ticket and phone=mobile) then return ticket; end if;
 perform 1 from public.tj_settings where accepting and shipping=fee for share;
 if not found then raise exception 'closed'; end if;
 for r in select * from jsonb_to_recordset(basket) as j(id int,qty int,price int) order by id loop
 if r.qty is null or r.qty not between 1 and 99 or lines @> jsonb_build_array(jsonb_build_object('id',r.id)) then raise exception 'bad quantity'; end if;
 update public.tj_products set stock=stock-r.qty where id=r.id and stock>=r.qty and price=r.price returning * into p;
 if not found then raise exception 'changed'; end if;
 amount:=amount+p.price::bigint*r.qty;
 lines:=lines||jsonb_build_object('id',p.id,'title',p.title,'qty',r.qty,'price',p.price);
 end loop;
 insert into public.tj_orders(code,customer,phone,address,items,total,shipping) values(ticket,trim(buyer),mobile,trim(destination),lines,amount,fee);
 return ticket;
end $$;
create function public.tj_track(ticket uuid,mobile text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('status',status,'postal',postal,'total',total) from public.tj_orders where code=ticket and phone=mobile
$$;
revoke all on function public.tj_checkout(uuid,text,text,text,jsonb,int),public.tj_track(uuid,text) from public;
grant execute on function public.tj_checkout(uuid,text,text,text,jsonb,int),public.tj_track(uuid,text) to anon,authenticated;
commit;
