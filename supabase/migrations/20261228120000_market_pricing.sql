create table tj_market.rules(
product bigint primary key references public.tj_products(id) on delete cascade,
src int not null check(src between 0 and 4), grade text not null check(length(grade)<=90),
grams numeric not null check(grams between 0.001 and 100000),
cost numeric not null check(cost between 0 and 999999999),
packaging numeric not null check(packaging between 0 and 999999999),
markup numeric not null check(markup between 0 and 1000),
pack text,target_title text, ver bigint default 1, applied int, note text);
alter table tj_market.rules enable row level security;
revoke all on tj_market.rules from public,anon,authenticated;
create function tj_market.price(pid bigint) returns int language plpgsql set search_path='' as $$
declare r tj_market.rules; p public.tj_products; a tj_market.runs; v jsonb; base numeric; amount numeric; problem text;
begin
select * into strict r from tj_market.rules where product=pid for update;
select * into strict p from public.tj_products where id=pid for update;
base:=r.cost;
if r.src>0 then
select * into a from tj_market.runs where src=r.src and status<>'pending' order by fetched desc,id desc limit 1;
v:=a.prices->r.grade;
if a.fetched is null or a.fetched<now()-interval '36 hours' or v is null then problem:='نرخ تازه پیدا نشد';
elsif r.src=4 and a.status='farm_bid' and a.published::timestamptz between now()-interval '48 hours' and now() then base:=(v->>1)::numeric*r.grams/4.608;
elsif r.src<=3 and a.status='wholesale_offer' and jsonb_typeof(v)='number' then base:=v::text::numeric*r.grams/1000;
else problem:='نرخ معتبر نیست';end if;
end if;
amount:=round((base+r.packaging)*(100+r.markup)/100);
if p.pack is distinct from r.pack or p.title is distinct from r.target_title then problem:='نام یا وزن تغییر کرده است';
elsif p.discount_price is not null then problem:='ابتدا قیمت ویژه را در ویرایش محصول بردارید';
elsif problem is null and (base is null or base<=0 or amount not between 1 and 999999999) then problem:='قیمت خارج از محدوده است';end if;
update tj_market.rules set note=problem where product=pid;
if problem is not null then return null;end if;
update public.tj_products set price=amount::int where id=pid and price<>amount;
update tj_market.rules set applied=amount::int where product=pid;
return amount::int;
end$$;
create function tj_market.auto_price() returns trigger language plpgsql set search_path='' as $$
declare k bigint;
begin
for k in select product from tj_market.rules where src=new.src order by product loop
begin perform tj_market.price(k);
exception when others then update tj_market.rules set note='خطا در اعمال نرخ' where product=k;end;
end loop;return new;end$$;
create trigger apply_rates after update of status on tj_market.runs for each row when(old.status='pending' and new.status<>'pending') execute function tj_market.auto_price();
revoke all on function tj_market.price(bigint),tj_market.auto_price() from public,anon,authenticated;
create function public.tj_market_panel() returns jsonb language plpgsql security definer set search_path='' as $$
begin
if public.tj_manager() is not true then raise insufficient_privilege;end if;
return jsonb_build_object('history',coalesce((select jsonb_agg(h order by fetched) from tj_market.history h where fetched>now()-interval '90 days' and status<>'pending'),'[]'),'rules',coalesce((select jsonb_agg(r) from tj_market.rules r),'[]'));
end$$;
create function public.tj_market_save(pid bigint,rev bigint,version bigint,settings jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.tj_products; oldver bigint; amt int; reason text;
begin
if public.tj_manager() is not true then raise insufficient_privilege;end if;
perform pg_advisory_xact_lock(pid);
select ver into oldver from tj_market.rules where product=pid for update;
select * into strict p from public.tj_products where id=pid for update;
if coalesce(oldver,0) is distinct from version or p.revision is distinct from rev then return jsonb_build_object('error','اطلاعات تغییر کرده است. تازه‌سازی کنید.');end if;
delete from tj_market.rules where product=pid;
if settings is null then return '{"stopped":true}';end if;
insert into tj_market.rules(product,src,grade,grams,cost,packaging,markup,pack,target_title,ver)
values(pid,(settings->>'src')::int,settings->>'grade',(settings->>'grams')::numeric,(settings->>'cost')::numeric,(settings->>'packaging')::numeric,(settings->>'markup')::numeric,p.pack,p.title,version+1);
amt:=tj_market.price(pid);
if amt is null then select note into reason from tj_market.rules where product=pid; raise exception 'rate: %',reason;end if;
return jsonb_build_object('price',amt);
end$$;
revoke all on function public.tj_market_panel(),public.tj_market_save(bigint,bigint,bigint,jsonb) from public,anon;
grant execute on function public.tj_market_panel(),public.tj_market_save(bigint,bigint,bigint,jsonb) to authenticated;
