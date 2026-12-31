create type public.app_role as enum ('passageiro', 'motorista');
create type public.ride_status as enum ('solicitada', 'aceita', 'em_andamento', 'concluida', 'cancelada');

-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Users insert own profile" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

-- rides
create table public.rides (
  id uuid primary key default gen_random_uuid(),
  passenger_id uuid not null,
  passenger_name text not null default '',
  driver_id uuid,
  driver_name text,
  origin text not null,
  destination text not null,
  status public.ride_status not null default 'solicitada',
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  cancelled_at timestamptz
);
create index rides_passenger_idx on public.rides (passenger_id, created_at desc);
create index rides_driver_idx on public.rides (driver_id, created_at desc);
create index rides_open_idx on public.rides (created_at) where status = 'solicitada';
grant select on public.rides to authenticated;
grant all on public.rides to service_role;
alter table public.rides enable row level security;
create policy "Participants and drivers read rides" on public.rides for select to authenticated
  using (
    passenger_id = (select auth.uid())
    or driver_id = (select auth.uid())
    or (status = 'solicitada' and (select public.has_role((select auth.uid()), 'motorista')))
  );

-- profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    insert into public.profiles (id, full_name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''))
    on conflict (id) do nothing;
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- complete profile and choose account type (once)
create or replace function public.complete_profile(_full_name text, _phone text, _role public.app_role)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _name text := btrim(coalesce(_full_name, ''));
  _tel text := btrim(coalesce(_phone, ''));
begin
  if _uid is null then raise exception 'Não autenticado'; end if;
  if char_length(_name) < 2 or char_length(_name) > 100 then raise exception 'Informe seu nome'; end if;
  if char_length(_tel) < 8 or char_length(_tel) > 20 then raise exception 'Informe um telefone válido'; end if;
  insert into public.profiles (id, full_name, phone) values (_uid, _name, _tel)
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, updated_at = now();
  if not exists (select 1 from public.user_roles where user_id = _uid) then
    insert into public.user_roles (user_id, role) values (_uid, _role);
  end if;
end;
$$;

create or replace function public.request_ride(_origin text, _destination text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _o text := btrim(coalesce(_origin, ''));
  _d text := btrim(coalesce(_destination, ''));
  _id uuid;
begin
  if _uid is null then raise exception 'Não autenticado'; end if;
  if not public.has_role(_uid, 'passageiro') then raise exception 'Apenas passageiros podem pedir corridas'; end if;
  if char_length(_o) < 3 or char_length(_o) > 200 then raise exception 'Informe o local de partida'; end if;
  if char_length(_d) < 3 or char_length(_d) > 200 then raise exception 'Informe o destino'; end if;
  if exists (select 1 from public.rides where passenger_id = _uid and status in ('solicitada', 'aceita', 'em_andamento')) then
    raise exception 'Você já tem uma corrida em andamento';
  end if;
  insert into public.rides (passenger_id, passenger_name, origin, destination)
  values (_uid, coalesce((select full_name from public.profiles where id = _uid), ''), _o, _d)
  returning id into _id;
  return _id;
end;
$$;

create or replace function public.accept_ride(_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _n int;
begin
  if _uid is null then raise exception 'Não autenticado'; end if;
  if not public.has_role(_uid, 'motorista') then raise exception 'Apenas motoristas podem aceitar corridas'; end if;
  if exists (select 1 from public.rides where driver_id = _uid and status in ('aceita', 'em_andamento')) then
    raise exception 'Finalize sua corrida atual antes de aceitar outra';
  end if;
  update public.rides
     set driver_id = _uid,
         driver_name = coalesce((select full_name from public.profiles where id = _uid), ''),
         status = 'aceita',
         accepted_at = now()
   where id = _ride_id and status = 'solicitada' and driver_id is null;
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'Esta corrida não está mais disponível'; end if;
end;
$$;

create or replace function public.start_ride(_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare _n int;
begin
  update public.rides set status = 'em_andamento', started_at = now()
   where id = _ride_id and driver_id = auth.uid() and status = 'aceita';
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'Não foi possível iniciar esta corrida'; end if;
end;
$$;

create or replace function public.finish_ride(_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare _n int;
begin
  update public.rides set status = 'concluida', finished_at = now()
   where id = _ride_id and driver_id = auth.uid() and status = 'em_andamento';
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'Não foi possível finalizar esta corrida'; end if;
end;
$$;

create or replace function public.cancel_ride(_ride_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _n int;
begin
  if _uid is null then raise exception 'Não autenticado'; end if;
  -- passenger cancels before the ride starts
  update public.rides set status = 'cancelada', cancelled_at = now()
   where id = _ride_id and passenger_id = _uid and status in ('solicitada', 'aceita');
  get diagnostics _n = row_count;
  if _n > 0 then return; end if;
  -- driver gives up: ride goes back to the open list
  update public.rides set status = 'solicitada', driver_id = null, driver_name = null, accepted_at = null
   where id = _ride_id and driver_id = _uid and status = 'aceita';
  get diagnostics _n = row_count;
  if _n = 0 then raise exception 'Não foi possível cancelar esta corrida'; end if;
end;
$$;

revoke execute on function public.complete_profile(text, text, public.app_role) from public, anon;
revoke execute on function public.request_ride(text, text) from public, anon;
revoke execute on function public.accept_ride(uuid) from public, anon;
revoke execute on function public.start_ride(uuid) from public, anon;
revoke execute on function public.finish_ride(uuid) from public, anon;
revoke execute on function public.cancel_ride(uuid) from public, anon;
grant execute on function public.complete_profile(text, text, public.app_role) to authenticated;
grant execute on function public.request_ride(text, text) to authenticated;
grant execute on function public.accept_ride(uuid) to authenticated;
grant execute on function public.start_ride(uuid) to authenticated;
grant execute on function public.finish_ride(uuid) to authenticated;
grant execute on function public.cancel_ride(uuid) to authenticated;