-- Applied to existing Nova project; repeatable.
begin;
alter table public.orders add column if not exists photo_consent boolean not null default false;
grant select(photo_consent),insert(photo_consent) on public.orders to authenticated;
alter policy nova_photo_upload on storage.objects with check (bucket_id='nova-photos' and split_part(name,'/',2) in ('before','after') and split_part(name,'/',3) in ('photo.jpg','photo.png','photo.webp') and array_length(string_to_array(name,'/'),1)=3 and exists(select 1 from public.orders o where o.id::text=split_part(objects.name,'/',1) and o.cleaner_id=(select auth.uid()) and o.status='in_progress' and o.photo_consent and (select auth.jwt()->'app_metadata'->>'nova_role')='cleaner'));
create or replace function public.nova_customer_funnel() returns table(total bigint,confirmed bigint,completed bigint,cancelled bigint,customers bigint,repeat_customers bigint) language sql stable security invoker set search_path='' as $$ with recent as (select customer_id,status from public.orders where created_at>=now()-interval '90 days' and nova_private.current_role()='admin'), customers_by_order as (select customer_id,count(*) filter(where status='completed') as visits from recent group by customer_id) select count(*),count(*) filter(where status in ('confirmed','in_progress','completed')),count(*) filter(where status='completed'),count(*) filter(where status='cancelled'),(select count(*) from customers_by_order),(select count(*) from customers_by_order where visits>=2) from recent $$;
revoke all on function public.nova_customer_funnel() from public,anon;
grant execute on function public.nova_customer_funnel() to authenticated;
commit;
