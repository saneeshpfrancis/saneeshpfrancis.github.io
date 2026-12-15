begin;

-- Only the Edge Function's server role can call this RPC. Keep RLS and
-- all visitor privileges on contact_queries unchanged.
grant insert (name, email, subject, message), select (email, created_at)
  on public.contact_queries to service_role;

create or replace function public.submit_contact_enquiry(
  p_name text, p_email text, p_subject text, p_message text
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  recent integer;
  sender_count integer;
begin
  -- Serialize the short count + insert transaction across all workers.
  perform pg_advisory_xact_lock(761249031);
  select count(*) filter (where created_at >= now() - interval '1 minute'),
         count(*) filter (where lower(email) = lower(p_email))
    into recent, sender_count
    from public.contact_queries
   where created_at >= now() - interval '15 minutes';

  if recent >= 30 or sender_count >= 3 then
    return false;
  end if;

  insert into public.contact_queries (name, email, subject, message)
    values (p_name, p_email, p_subject, p_message);
  return true;
end;
$$;

revoke all on function public.submit_contact_enquiry(text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.submit_contact_enquiry(text,text,text,text)
  to service_role;
commit;
