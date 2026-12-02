create table private.signup_invites (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

alter table private.signup_invites enable row level security;
revoke all on private.signup_invites from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant select on private.signup_invites to supabase_auth_admin;

create policy "auth reads signup invitations" on private.signup_invites
for select to supabase_auth_admin using (true);

create function private.require_signup_invite(event jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  invite text := event #>> '{user,user_metadata,gasoline_invite}';
begin
  if invite ~ '^[0-9a-f]{64}$'
    and event #>> '{user,app_metadata,provider}' = 'email'
    and event #>> '{user,email}' <> ''
    and exists (
      select 1 from private.signup_invites
      where token_hash = encode(sha256(convert_to(invite, 'UTF8')), 'hex')
        and expires_at > now()
    )
  then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Convite inválido ou expirado.'
  ));
end;
$$;

revoke all on function private.require_signup_invite(jsonb) from public, anon, authenticated;
grant execute on function private.require_signup_invite(jsonb) to supabase_auth_admin;

-- Auth mirrors sign-up metadata from identity_data to raw_user_meta_data.
create function private.remove_signup_invite() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'users' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'gasoline_invite';
  else
    new.identity_data := new.identity_data - 'gasoline_invite';
  end if;
  return new;
end;
$$;

revoke all on function private.remove_signup_invite() from public, anon, authenticated;

create trigger remove_signup_invite_from_user
before insert or update of raw_user_meta_data on auth.users
for each row execute function private.remove_signup_invite();

create trigger remove_signup_invite_from_identity
before insert or update of identity_data on auth.identities
for each row execute function private.remove_signup_invite();
