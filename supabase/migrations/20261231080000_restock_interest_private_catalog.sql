create table tishtaj_private.restock_requests(
 id uuid primary key default gen_random_uuid(), product_id integer not null references public.tj_products(id) on delete cascade,
 visitor_id uuid not null, qty smallint not null check (qty between 1 and 20), created_at timestamptz not null default now(), status text not null default 'new' check(status in ('new','reviewed','fulfilled')),
 unique(product_id,visitor_id)
);
create index restock_requests_created on tishtaj_private.restock_requests(created_at);
alter table tishtaj_private.restock_requests enable row level security;
revoke all on tishtaj_private.restock_requests from public, anon, authenticated;
create or replace function public.tj_request_restock(p_product integer,p_visitor uuid,p_qty integer) returns text language plpgsql security definer set search_path='' as $$
begin
 if p_visitor is null or p_qty is null or p_qty not between 1 and 20 then raise exception 'invalid_request'; end if;
 if not exists(select 1 from public.tj_products p join public.tj_categories c on c.id=p.category_id where p.id=p_product and p.is_active and c.is_active and (not p.is_available or p.stock<=0 or p.price<=1)) then raise exception 'not_unavailable';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('tj_restock_submit'));
 if exists(select from tishtaj_private.restock_requests where visitor_id=p_visitor and product_id=p_product) then return 'duplicate';end if;
 if (select count(*) from tishtaj_private.restock_requests where visitor_id=p_visitor and created_at>now()-interval '1 day')>=10 or (select count(*) from tishtaj_private.restock_requests where created_at>now()-interval '1 minute')>=60 then raise exception 'slow_down';end if;
 insert into tishtaj_private.restock_requests(product_id,visitor_id,qty) values(p_product,p_visitor,p_qty);
 return 'received';
end $$;
create or replace function public.tj_restock_summary() returns table(product_id integer,title text,pack text,new_requests bigint,new_qty bigint,reviewed_requests bigint,fulfilled_requests bigint,last_requested timestamptz) language plpgsql security definer set search_path='' as $$
begin
 if not public.tj_manager() then raise exception 'forbidden'; end if;
 return query select p.id,p.title,p.pack,count(*) filter(where r.status='new'),coalesce(sum(r.qty) filter(where r.status='new'),0),count(*) filter(where r.status='reviewed'),count(*) filter(where r.status='fulfilled'),max(r.created_at)
 from tishtaj_private.restock_requests r join public.tj_products p on p.id=r.product_id group by p.id,p.title,p.pack order by count(*) filter(where r.status='new') desc,max(r.created_at) desc;
end $$;
create or replace function public.tj_restock_mark(p_product integer,p_status text) returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 if not public.tj_manager() then raise exception 'forbidden'; end if;
 if p_status is null or p_status not in ('reviewed','fulfilled') then raise exception 'invalid_status'; end if;
 update tishtaj_private.restock_requests set status=p_status where product_id=p_product and (status='new' or (p_status='fulfilled' and status='reviewed'));
 get diagnostics n=row_count;return n;
end $$;
revoke all on function public.tj_request_restock(integer,uuid,integer) from public;
grant execute on function public.tj_request_restock(integer,uuid,integer) to anon,authenticated;
revoke all on function public.tj_restock_summary() from public,anon;
revoke all on function public.tj_restock_mark(integer,text) from public,anon;
grant execute on function public.tj_restock_summary(),public.tj_restock_mark(integer,text) to authenticated;