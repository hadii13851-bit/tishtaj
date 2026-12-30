-- Retail same-pack price benchmarks are separate from wholesale-cost rules.
create table tj_market.retail_batches (
  id bigint generated always as identity primary key,
  product integer not null references public.tj_products(id) on delete cascade,
  published_at timestamptz not null default now(),
  target_title text not null,
  target_pack text not null,
  target_weight_g numeric not null check(target_weight_g between 0.001 and 100000),
  grade text not null,
  quote_count integer not null check(quote_count between 2 and 20),
  quotes jsonb not null check(jsonb_typeof(quotes)='array'),
  benchmark_toman integer not null check(benchmark_toman between 1 and 999999999),
  adjustment_pct numeric not null check(adjustment_pct between -50 and 100),
  previous_price integer not null,
  price_toman integer not null check(price_toman between 1 and 999999999)
);
create index retail_batches_latest on tj_market.retail_batches(product,published_at desc,id desc);
alter table tj_market.retail_batches enable row level security;
revoke all on table tj_market.retail_batches from public,anon,authenticated,service_role;
revoke all on sequence tj_market.retail_batches_id_seq from public,anon,authenticated,service_role;

create function tj_market.retail_publish(pid bigint, expected_title text, expected_pack text, target_weight_g numeric, quotes jsonb, adjustment_pct numeric default 0)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare p public.tj_products; q jsonb; w numeric; a numeric; ts timestamptz; benchmark int; result int; brand_count int; url_count int; grade_count int; g text; batch bigint;
begin
 if pid is null or expected_title is null or expected_pack is null or target_weight_g is null or target_weight_g not between 0.001 and 100000 or adjustment_pct is null or adjustment_pct not between -50 and 100 then
   raise exception 'Invalid product, target pack, or adjustment';
 end if;
 if quotes is null or jsonb_typeof(quotes) <> 'array' or jsonb_array_length(quotes) not between 2 and 20 then
   raise exception 'At least two comparable in-stock brands are required';
 end if;
 for q in select value from jsonb_array_elements(quotes) loop
   if jsonb_typeof(q) <> 'object' or coalesce(btrim(q->>'brand'),'')='' or coalesce(btrim(q->>'grade'),'')='' or coalesce(q->>'url','') !~ '^https://[^[:space:]]+$' or (q->'in_stock') is distinct from 'true'::jsonb then
     raise exception 'Missing brand, comparable grade, HTTPS product link or in-stock confirmation';
   end if;
   w:=(q->>'weight_g')::numeric; a:=(q->>'price_toman')::numeric; ts:=(q->>'observed_at')::timestamptz;
   if w is null or (w<>target_weight_g and not (target_weight_g between 4.6 and 4.61 and w between 4.6 and 4.61)) then
     raise exception 'Quoted pack weight does not match exact target';
   end if;
   if a is null or a not between 1 and 999999999 or a<>trunc(a) or ts is null or ts not between now()-interval '48 hours' and now()+interval '5 minutes' then
     raise exception 'Invalid, stale, or non-integer retail price observation';
   end if;
 end loop;
 select count(distinct lower(btrim(v->>'brand'))),count(distinct btrim(v->>'url')),count(distinct btrim(v->>'grade')),min(btrim(v->>'grade')),
   round((percentile_cont(0.5) within group(order by (v->>'price_toman')::numeric))::numeric)::int
 into brand_count,url_count,grade_count,g,benchmark
 from jsonb_array_elements(quotes) x(v);
 if brand_count<>jsonb_array_length(quotes) or url_count<>jsonb_array_length(quotes) or grade_count<>1 then
   raise exception 'Each quote must be from a distinct brand and listing of the same grade';
 end if;
 perform pg_advisory_xact_lock(pid);
 select * into strict p from public.tj_products where id=pid for update;
 if p.title is distinct from expected_title or p.pack is distinct from expected_pack then raise exception 'Product title or pack changed';end if;
 if p.discount_price is not null then raise exception 'Product has a special discount';end if;
 if exists(select from tj_market.rules where product=pid) then raise exception 'Product has a wholesale/manual cost rule; disable it explicitly before switching modes';end if;
 result:=round(benchmark*(1+adjustment_pct/100))::int;
 if result not between 1 and 999999999 then raise exception 'Retail selling price outside range';end if;
 insert into tj_market.retail_batches(product,target_title,target_pack,target_weight_g,grade,quote_count,quotes,benchmark_toman,adjustment_pct,previous_price,price_toman)
 values(pid,expected_title,expected_pack,target_weight_g,g,brand_count,quotes,benchmark,adjustment_pct,p.price,result) returning id into batch;
 update public.tj_products set price=result where id=pid and price<>result;
 return jsonb_build_object('batch',batch,'benchmark',benchmark,'price',result,'quotes',brand_count);
end $$;
revoke all on function tj_market.retail_publish(bigint,text,text,numeric,jsonb,numeric) from public,anon,authenticated,service_role;

create function public.tj_retail_panel() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.tj_manager() is not true then raise insufficient_privilege; end if;
 return coalesce((
 select jsonb_agg(to_jsonb(r)||jsonb_build_object('current_price',p.price,'matches_current',p.price=r.price_toman and p.title=r.target_title and p.pack=r.target_pack and not exists(select from tj_market.rules where product=p.id)) order by r.product)
 from (select distinct on (product) * from tj_market.retail_batches order by product,published_at desc,id desc) r join public.tj_products p on p.id=r.product
 ),'[]'::jsonb);
end $$;
revoke all on function public.tj_retail_panel() from public,anon,authenticated,service_role;
grant execute on function public.tj_retail_panel() to authenticated;