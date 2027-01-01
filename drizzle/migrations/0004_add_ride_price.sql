alter table public.rides add column price_cents integer;
comment on column public.rides.price_cents is 'Price offered by the passenger, in centavos (BRL). Null only on rides created before prices existed.';

create function public.request_ride(_origin text, _destination text, _price_cents integer)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  if _price_cents is null or _price_cents < 100 or _price_cents > 1000000 then
    raise exception 'Informe um valor entre R$ 1,00 e R$ 10.000,00';
  end if;
  if exists (select 1 from public.rides where passenger_id = _uid and status in ('solicitada', 'aceita', 'em_andamento')) then
    raise exception 'Você já tem uma corrida em andamento';
  end if;
  insert into public.rides (passenger_id, passenger_name, origin, destination, price_cents)
  values (_uid, coalesce((select full_name from public.profiles where id = _uid), ''), _o, _d, _price_cents)
  returning id into _id;
  return _id;
end;
$function$;

revoke execute on function public.request_ride(text, text, integer) from public, anon;
grant execute on function public.request_ride(text, text, integer) to authenticated;

comment on function public.request_ride(text, text) is 'DEPRECATED: replaced by request_ride(text, text, integer), which also saves the price.';