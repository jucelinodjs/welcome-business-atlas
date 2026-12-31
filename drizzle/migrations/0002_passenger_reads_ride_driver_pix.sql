alter policy "Drivers read own payment info" on public.driver_payment_info
  rename to "Driver and their ride passengers read payment info";
alter policy "Driver and their ride passengers read payment info" on public.driver_payment_info
  using (
    driver_id = (select auth.uid())
    or driver_id in (
      select r.driver_id from public.rides r
      where r.passenger_id = (select auth.uid())
        and r.status in ('aceita', 'em_andamento', 'concluida')
    )
  );