create table public.drivers (
  id uuid primary key references public.profiles(id) on delete cascade,
  full_name text not null,
  plate text not null,
  car_model text not null,
  car_color text not null,
  photo_path text not null,
  car_photo_path text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index drivers_plate_key on public.drivers (plate);
create index drivers_name_idx on public.drivers (full_name, id);
grant select on public.drivers to authenticated;
grant all on public.drivers to service_role;
alter table public.drivers enable row level security;
create policy "Signed-in people read drivers" on public.drivers for select to authenticated
  using (true);

create table public.driver_payment_info (
  driver_id uuid primary key references public.drivers(id) on delete cascade,
  pix_key text not null,
  updated_at timestamptz not null default now()
);
grant select on public.driver_payment_info to authenticated;
grant all on public.driver_payment_info to service_role;
alter table public.driver_payment_info enable row level security;
create policy "Drivers read own payment info" on public.driver_payment_info for select to authenticated
  using (driver_id = (select auth.uid()));

create or replace function public.register_driver(
  _full_name text,
  _phone text,
  _plate text,
  _car_model text,
  _car_color text,
  _pix_key text,
  _photo_path text,
  _car_photo_path text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _uid uuid := auth.uid();
  _name text := btrim(coalesce(_full_name, ''));
  _tel text := btrim(coalesce(_phone, ''));
  _pl text := upper(regexp_replace(coalesce(_plate, ''), '[^A-Za-z0-9]', '', 'g'));
  _model text := btrim(coalesce(_car_model, ''));
  _color text := btrim(coalesce(_car_color, ''));
  _pix text := btrim(coalesce(_pix_key, ''));
begin
  if _uid is null then raise exception 'Não autenticado'; end if;
  if public.has_role(_uid, 'passageiro') then
    raise exception 'Contas de passageiro não podem se cadastrar como motorista';
  end if;
  if char_length(_name) < 2 or char_length(_name) > 100 then raise exception 'Informe seu nome completo'; end if;
  if char_length(_tel) < 8 or char_length(_tel) > 20 then raise exception 'Informe um telefone válido'; end if;
  if _pl !~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$' then raise exception 'Informe uma placa válida, como ABC1D23'; end if;
  if char_length(_model) < 2 or char_length(_model) > 60 then raise exception 'Informe o modelo do carro'; end if;
  if char_length(_color) < 2 or char_length(_color) > 30 then raise exception 'Informe a cor do carro'; end if;
  if char_length(_pix) < 5 or char_length(_pix) > 140 then raise exception 'Informe sua chave Pix'; end if;
  if coalesce(_photo_path, '') not like _uid::text || '/%' or char_length(_photo_path) > 200 then
    raise exception 'Envie a foto do motorista';
  end if;
  if coalesce(_car_photo_path, '') not like _uid::text || '/%' or char_length(_car_photo_path) > 200 then
    raise exception 'Envie a foto do carro';
  end if;
  if exists (select 1 from public.drivers where plate = _pl and id <> _uid) then
    raise exception 'Esta placa já está cadastrada';
  end if;

  insert into public.profiles (id, full_name, phone) values (_uid, _name, _tel)
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone, updated_at = now();

  if not exists (select 1 from public.user_roles where user_id = _uid) then
    insert into public.user_roles (user_id, role) values (_uid, 'motorista');
  end if;

  insert into public.drivers (id, full_name, plate, car_model, car_color, photo_path, car_photo_path)
  values (_uid, _name, _pl, _model, _color, _photo_path, _car_photo_path)
  on conflict (id) do update set
    full_name = excluded.full_name,
    plate = excluded.plate,
    car_model = excluded.car_model,
    car_color = excluded.car_color,
    photo_path = excluded.photo_path,
    car_photo_path = excluded.car_photo_path,
    updated_at = now();

  insert into public.driver_payment_info (driver_id, pix_key) values (_uid, _pix)
  on conflict (driver_id) do update set pix_key = excluded.pix_key, updated_at = now();
end;
$$;
revoke execute on function public.register_driver(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.register_driver(text, text, text, text, text, text, text, text) to authenticated, service_role;

create policy "Signed-in people view driver photos" on storage.objects for select to authenticated
  using (bucket_id = 'driver-photos');
create policy "People upload driver photos to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'driver-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);