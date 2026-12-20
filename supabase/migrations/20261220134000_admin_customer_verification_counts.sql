create or replace function public.admin_get_customer_verification_counts()
returns table (
  total_users bigint,
  verified_users bigint,
  unverified_users bigint
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    count(*)::bigint as total_users,
    count(*) filter (where u.email_confirmed_at is not null or u.confirmed_at is not null)::bigint as verified_users,
    count(*) filter (where u.email_confirmed_at is null and u.confirmed_at is null)::bigint as unverified_users
  from public.profiles p
  join auth.users u on u.id = p.id
  where exists (
    select 1
    from public.admin_users a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.admin_get_customer_verification_counts() from public;
revoke all on function public.admin_get_customer_verification_counts() from anon;
grant execute on function public.admin_get_customer_verification_counts() to authenticated;
