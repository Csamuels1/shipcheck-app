-- Google (and other OAuth) sign-ups send `full_name` instead of our `name` field.
-- Same as 001's handle_new_user, with full_name as a fallback.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_workspace_id uuid;
  display_name text := nullif(coalesce(new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'full_name', ''), '');
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(display_name, ''), new.email);

  insert into public.organizations (owner_id, name)
  values (new.id, coalesce(display_name, 'My Workspace'))
  returning id into new_org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_org_id, new.id, 'owner');

  insert into public.workspaces (organization_id, name)
  values (new_org_id, 'Default workspace')
  returning id into new_workspace_id;

  insert into public.billing_subscriptions (organization_id)
  values (new_org_id);

  return new;
end;
$$;
